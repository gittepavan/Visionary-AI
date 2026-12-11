"""
NLP preprocessing, deterministic skill extraction, skill-gap analysis,
and Logistic Regression explanation utilities.
"""

import json
import re
from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np

BASE_DIR = Path(__file__).resolve().parent
REQUIREMENTS_PATH = BASE_DIR / "data" / "role_skill_requirements.json"

MIN_RESUME_CHARS = 30
MIN_RESUME_WORDS = 5
LOW_CONFIDENCE_THRESHOLD = 0.35


def load_role_requirements() -> Dict[str, Any]:
    with open(REQUIREMENTS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def preprocess_resume_text(text: str) -> str:
    """
    Normalize resume text while preserving important technical symbols
    (e.g., c++, c#, .net, node.js, ci/cd, t-sql).
    """
    if not text:
        return ""

    cleaned = text.lower()
    # Redact email addresses & phone numbers before vectorization
    cleaned = re.sub(r"\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b", " ", cleaned)
    cleaned = re.sub(r"\+?\d[\d\s\-()]{7,}\d", " ", cleaned)

    # Normalize common tech symbols so TF-IDF preserves them cleanly
    cleaned = cleaned.replace("c++", " cpp ").replace("c#", " csharp ")
    cleaned = cleaned.replace("ci/cd", " cicd ").replace("node.js", " nodejs ")
    cleaned = cleaned.replace("next.js", " nextjs ").replace("react.js", " reactjs ")
    cleaned = cleaned.replace("express.js", " expressjs ").replace("scikit-learn", " scikitlearn ")
    cleaned = cleaned.replace("power bi", " powerbi ").replace("spring boot", " springboot ")

    # Keep alphanumeric, spaces, and hyphens/slashes converted to spaces
    cleaned = re.sub(r"[^a-z0-9\s]", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def extract_skills_from_text(text: str, requirements: Dict[str, Any] | None = None) -> List[str]:
    """
    Extract canonical technical & domain skills from raw resume text using
    boundary-aware alias matching.
    """
    if not text or not text.strip():
        return []

    cfg = requirements or load_role_requirements()
    aliases: Dict[str, List[str]] = cfg.get("skill_aliases", {})
    lower_text = f" {text.lower()} "

    found: List[str] = []
    for canonical, terms in aliases.items():
        for term in terms:
            escaped = re.escape(term.lower())
            # Boundary-aware match handling symbols like C++, C#, Node.js, CI/CD
            pattern = rf"(?<![a-z0-9]){escaped}(?![a-z0-9])"
            if re.search(pattern, lower_text):
                found.append(canonical)
                break

    return sorted(set(found))


def analyze_skill_gaps(
    extracted_skills: List[str],
    role_name: str,
    requirements: Dict[str, Any] | None = None
) -> Dict[str, Any]:
    cfg = requirements or load_role_requirements()
    role_cfg = cfg.get("roles", {}).get(role_name, {})
    required = role_cfg.get("required_skills", [])
    preferred = role_cfg.get("preferred_skills", [])

    extracted_set = {s.lower(): s for s in extracted_skills}
    matched_required = [s for s in required if s.lower() in extracted_set]
    missing_required = [s for s in required if s.lower() not in extracted_set]
    matched_preferred = [s for s in preferred if s.lower() in extracted_set]
    missing_preferred = [s for s in preferred if s.lower() not in extracted_set]

    matched_all = matched_required + [s for s in matched_preferred if s not in matched_required]
    missing_all = missing_required + [s for s in missing_preferred if s not in missing_required]

    coverage_pct = round((len(matched_required) / len(required)) * 100, 1) if required else 0.0

    return {
        "role": role_name,
        "matchedSkills": matched_all,
        "missingRequiredSkills": missing_required,
        "missingPreferredSkills": missing_preferred,
        "missingSkills": missing_all,
        "requiredCoveragePct": coverage_pct,
    }


def extract_top_contributing_features(
    pipeline: Any,
    preprocessed_text: str,
    target_class: str,
    top_n: int = 6
) -> List[Tuple[str, float]]:
    """
    Compute top positive TF-IDF * LogisticRegression coefficient contributions
    for the predicted class to provide genuine model interpretability.
    """
    tfidf = pipeline.named_steps.get("tfidf")
    clf = pipeline.named_steps.get("clf")
    if tfidf is None or clf is None:
        return []

    classes = list(clf.classes_)
    if target_class not in classes:
        return []

    class_idx = classes.index(target_class)
    vec = tfidf.transform([preprocessed_text])
    feature_names = tfidf.get_feature_names_out()
    coefs = clf.coef_[class_idx]

    nonzero_indices = vec.nonzero()[1]
    contributions: List[Tuple[str, float]] = []
    for idx in nonzero_indices:
        score = float(vec[0, idx] * coefs[idx])
        if score > 0:
            contributions.append((str(feature_names[idx]), round(score, 4)))

    contributions.sort(key=lambda x: x[1], reverse=True)
    return contributions[:top_n]


def build_prediction_explanation(
    top_role: str,
    top_prob: float,
    is_low_confidence: bool,
    confidence_status: str,
    extracted_skills: List[str],
    gap_analysis: Dict[str, Any],
    top_features: List[Tuple[str, float]],
    top_predictions: List[Dict[str, Any]]
) -> str:
    pct = round(top_prob * 100, 1)
    matched = gap_analysis.get("matchedSkills", [])
    missing_req = gap_analysis.get("missingRequiredSkills", [])
    coverage = gap_analysis.get("requiredCoveragePct", 0.0)
    feature_terms = [f"'{term}'" for term, _ in top_features[:5]]

    if confidence_status == "insufficient_signal":
        return (
            "The uploaded text contains too little recognizable technical or role-specific "
            "content to make a reliable career prediction. Please upload a full resume "
            "including your skills, projects, and work experience."
        )

    parts = []
    if is_low_confidence:
        runner_up = top_predictions[1]["role"] if len(top_predictions) > 1 else None
        parts.append(
            f"Low-confidence prediction: the model leaned toward {top_role} ({pct}% probability)"
            + (f", closely followed by {runner_up}" if runner_up else "")
            + ", which suggests overlapping or general experience across multiple disciplines."
        )
    else:
        parts.append(
            f"The Logistic Regression classifier predicted {top_role} with {pct}% probability "
            f"based on TF-IDF n-gram signals in your resume."
        )

    if feature_terms:
        parts.append(
            f"Strongest predictive text signals identified by the model: {', '.join(feature_terms)}."
        )

    if matched:
        parts.append(
            f"Your resume matched {len(matched)} core/preferred skills for {top_role} "
            f"({coverage}% core requirement coverage): {', '.join(matched[:6])}."
        )
    elif extracted_skills:
        parts.append(
            f"Detected skills ({', '.join(extracted_skills[:5])}) show partial overlap with {top_role}."
        )

    if missing_req:
        parts.append(
            f"To strengthen readiness for {top_role}, prioritize acquiring: {', '.join(missing_req[:5])}."
        )
    else:
        parts.append(f"You cover all core required skills tracked for {top_role}.")

    return " ".join(parts)
