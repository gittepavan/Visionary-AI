"""
FastAPI Microservice for Visionary.ai Career Role Prediction
using a trained TF-IDF + Logistic Regression Scikit-learn pipeline.
"""

from contextlib import asynccontextmanager
import json
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from nlp_utils import (
    LOW_CONFIDENCE_THRESHOLD,
    MIN_RESUME_CHARS,
    MIN_RESUME_WORDS,
    analyze_skill_gaps,
    build_prediction_explanation,
    extract_skills_from_text,
    extract_top_contributing_features,
    load_role_requirements,
    preprocess_resume_text,
)

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "artifacts" / "career_model.joblib"
METRICS_PATH = BASE_DIR / "artifacts" / "evaluation_metrics.json"

STATE: Dict[str, Any] = {
    "pipeline": None,
    "metrics": None,
    "requirements": None,
}


def load_artifacts() -> None:
    if not MODEL_PATH.exists():
        raise RuntimeError(
            f"Trained model artifact not found at {MODEL_PATH}. Run train_model.py first."
        )
    STATE["pipeline"] = joblib.load(MODEL_PATH)
    STATE["requirements"] = load_role_requirements()
    if METRICS_PATH.exists():
        with open(METRICS_PATH, "r", encoding="utf-8") as f:
            STATE["metrics"] = json.load(f)
    else:
        STATE["metrics"] = {}


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_artifacts()
    yield


app = FastAPI(
    title="Visionary.ai Career Prediction ML Service",
    version="1.0.0",
    description="TF-IDF + Logistic Regression resume classification and skill-gap microservice.",
    lifespan=lifespan,
)


class PredictCareerRequest(BaseModel):
    resume_text: str = Field(..., min_length=1, max_length=60000)
    top_k: int = Field(default=3, ge=1, le=8)


def run_prediction(resume_text: str, top_k: int = 3) -> Dict[str, Any]:
    if STATE["pipeline"] is None:
        load_artifacts()

    pipeline = STATE["pipeline"]
    requirements = STATE["requirements"]
    metrics = STATE["metrics"] or {}

    raw_text = (resume_text or "").strip()
    if not raw_text:
        raise HTTPException(status_code=422, detail="Resume text cannot be empty.")

    cleaned = preprocess_resume_text(raw_text)
    word_count = len(cleaned.split()) if cleaned else 0
    extracted_skills = extract_skills_from_text(raw_text, requirements)

    # Check TF-IDF vocabulary hits on preprocessed input
    tfidf = pipeline.named_steps["tfidf"]
    vec = tfidf.transform([cleaned])
    vocab_hits = int(vec.nnz)

    # Insufficient signal check (e.g. gibberish, tiny snippet, non-resume text)
    if len(raw_text) < MIN_RESUME_CHARS or word_count < MIN_RESUME_WORDS or vocab_hits == 0:
        return {
            "predictedRole": "Unknown / Insufficient Signal",
            "confidenceScore": 0.0,
            "confidenceStatus": "insufficient_signal",
            "isLowConfidence": True,
            "topPredictions": [],
            "extractedSkills": extracted_skills,
            "matchedSkills": [],
            "missingSkills": [],
            "missingRequiredSkills": [],
            "missingPreferredSkills": [],
            "requiredCoveragePct": 0.0,
            "topFeatures": [],
            "explanation": (
                "Insufficient recognizable resume text or domain vocabulary to generate a reliable "
                "career prediction. Please upload a complete resume containing skills, projects, or work history."
            ),
            "modelEvaluationSummary": {
                "modelType": metrics.get("modelType", "TF-IDF + Logistic Regression"),
                "testAccuracy": metrics.get("testMetrics", {}).get("accuracy"),
                "f1Macro": metrics.get("testMetrics", {}).get("f1Macro"),
                "datasetSize": metrics.get("datasetSize"),
            },
        }

    probs = pipeline.predict_proba([cleaned])[0]
    classes = list(pipeline.named_steps["clf"].classes_)
    ranked_indices = np.argsort(probs)[::-1][:top_k]

    top_predictions: List[Dict[str, Any]] = []
    for idx in ranked_indices:
        role_name = str(classes[idx])
        prob = round(float(probs[idx]), 4)
        role_gap = analyze_skill_gaps(extracted_skills, role_name, requirements)
        top_predictions.append(
            {
                "role": role_name,
                "probability": prob,
                "confidencePct": round(prob * 100, 2),
                "matchedSkills": role_gap["matchedSkills"],
                "missingSkills": role_gap["missingSkills"],
                "missingRequiredSkills": role_gap["missingRequiredSkills"],
                "missingPreferredSkills": role_gap["missingPreferredSkills"],
                "requiredCoveragePct": role_gap["requiredCoveragePct"],
            }
        )

    top_role = top_predictions[0]["role"]
    top_prob = top_predictions[0]["probability"]
    top_gap = top_predictions[0]

    # Responsible low-confidence handling when probability is low or zero domain skills matched
    is_low_confidence = top_prob < LOW_CONFIDENCE_THRESHOLD or (
        len(extracted_skills) == 0 and top_prob < 0.50
    )
    confidence_status = "low_confidence" if is_low_confidence else "confident"

    top_features = extract_top_contributing_features(pipeline, cleaned, top_role, top_n=6)
    explanation = build_prediction_explanation(
        top_role=top_role,
        top_prob=top_prob,
        is_low_confidence=is_low_confidence,
        confidence_status=confidence_status,
        extracted_skills=extracted_skills,
        gap_analysis=top_gap,
        top_features=top_features,
        top_predictions=top_predictions,
    )

    return {
        "predictedRole": top_role,
        "confidenceScore": top_prob,
        "confidenceStatus": confidence_status,
        "isLowConfidence": is_low_confidence,
        "topPredictions": top_predictions,
        "extractedSkills": extracted_skills,
        "matchedSkills": top_gap["matchedSkills"],
        "missingSkills": top_gap["missingSkills"],
        "missingRequiredSkills": top_gap["missingRequiredSkills"],
        "missingPreferredSkills": top_gap["missingPreferredSkills"],
        "requiredCoveragePct": top_gap["requiredCoveragePct"],
        "topFeatures": [{"term": t, "contribution": c} for t, c in top_features],
        "explanation": explanation,
        "modelEvaluationSummary": {
            "modelType": metrics.get("modelType", "TF-IDF + Logistic Regression"),
            "testAccuracy": metrics.get("testMetrics", {}).get("accuracy"),
            "f1Macro": metrics.get("testMetrics", {}).get("f1Macro"),
            "precisionMacro": metrics.get("testMetrics", {}).get("precisionMacro"),
            "recallMacro": metrics.get("testMetrics", {}).get("recallMacro"),
            "cvAccuracyMean": metrics.get("cvMetrics", {}).get("accuracyMean"),
            "datasetSize": metrics.get("datasetSize"),
            "trainedAt": metrics.get("trainedAt"),
        },
    }


@app.get("/health")
def health() -> Dict[str, Any]:
    if STATE["pipeline"] is None:
        load_artifacts()
    metrics = STATE["metrics"] or {}
    return {
        "status": "healthy",
        "modelLoaded": STATE["pipeline"] is not None,
        "classes": metrics.get("classes", []),
        "testAccuracy": metrics.get("testMetrics", {}).get("accuracy"),
    }


@app.get("/model-metrics")
def model_metrics() -> Dict[str, Any]:
    if STATE["pipeline"] is None:
        load_artifacts()
    return STATE["metrics"] or {}


@app.post("/predict-career")
def predict_career(payload: PredictCareerRequest) -> Dict[str, Any]:
    return run_prediction(payload.resume_text, top_k=payload.top_k)
