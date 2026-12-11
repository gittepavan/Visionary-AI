"""
Reproducible training and evaluation script for the Visionary.ai
TF-IDF + Logistic Regression Career Prediction Model.

Prevents data leakage by:
1. Deduplicating raw records before splitting.
2. Performing a stratified 80/20 train/test split prior to any vectorization.
3. Fitting TfidfVectorizer strictly inside scikit-learn Pipeline on training folds.
"""

from datetime import datetime, timezone
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline

from nlp_utils import preprocess_resume_text

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "data" / "career_resumes_dataset.csv"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "career_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "evaluation_metrics.json"


def train_and_evaluate(random_state: int = 42) -> dict:
    if not DATASET_PATH.exists():
        raise FileNotFoundError(f"Dataset not found at {DATASET_PATH}")

    df = pd.read_csv(DATASET_PATH)
    df = df.dropna(subset=["resume_text", "category"]).copy()
    df["clean_text"] = df["resume_text"].astype(str).map(preprocess_resume_text)
    df = df[df["clean_text"].str.len() > 0].drop_duplicates(subset=["clean_text"]).reset_index(drop=True)

    X = df["clean_text"]
    y = df["category"]

    # Stratified 80/20 split BEFORE any TF-IDF fitting (zero data leakage)
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        stratify=y,
        random_state=random_state,
    )

    # Assert zero overlap between train and test preprocessed texts
    overlap = set(X_train).intersection(set(X_test))
    assert len(overlap) == 0, f"Data leakage detected: {len(overlap)} overlapping texts"

    pipeline = Pipeline(
        steps=[
            (
                "tfidf",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=6000,
                    sublinear_tf=True,
                    stop_words="english",
                ),
            ),
            (
                "clf",
                LogisticRegression(
                    max_iter=1000,
                    C=2.0,
                    class_weight="balanced",
                    random_state=random_state,
                ),
            ),
        ]
    )

    # 5-fold Stratified Cross-Validation strictly on training split
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=random_state)
    cv_results = cross_validate(
        pipeline,
        X_train,
        y_train,
        cv=cv,
        scoring=["accuracy", "f1_macro", "precision_macro", "recall_macro"],
        n_jobs=1,
    )

    # Fit final model on training split and evaluate on unseen held-out test split
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    classes = list(pipeline.named_steps["clf"].classes_)
    test_acc = float(accuracy_score(y_test, y_pred))
    p_macro, r_macro, f1_macro, _ = precision_recall_fscore_support(
        y_test, y_pred, average="macro", zero_division=0
    )
    p_weighted, r_weighted, f1_weighted, _ = precision_recall_fscore_support(
        y_test, y_pred, average="weighted", zero_division=0
    )

    cls_report = classification_report(y_test, y_pred, output_dict=True, zero_division=0)
    per_class = {
        label: {
            "precision": round(float(cls_report[label]["precision"]), 4),
            "recall": round(float(cls_report[label]["recall"]), 4),
            "f1Score": round(float(cls_report[label]["f1-score"]), 4),
            "support": int(cls_report[label]["support"]),
        }
        for label in classes
        if label in cls_report
    }

    cm = confusion_matrix(y_test, y_pred, labels=classes).tolist()

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)

    vocab_size = len(pipeline.named_steps["tfidf"].vocabulary_)
    metrics = {
        "modelType": "TF-IDF Vectorizer + Logistic Regression",
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "datasetSize": int(len(df)),
        "trainSize": int(len(X_train)),
        "testSize": int(len(X_test)),
        "numClasses": int(len(classes)),
        "classes": classes,
        "vocabularySize": int(vocab_size),
        "splitStrategy": "Stratified 80/20 Train/Test + 5-Fold Stratified CV",
        "dataLeakageChecked": True,
        "cvMetrics": {
            "folds": 5,
            "accuracyMean": round(float(np.mean(cv_results["test_accuracy"])), 4),
            "accuracyStd": round(float(np.std(cv_results["test_accuracy"])), 4),
            "f1MacroMean": round(float(np.mean(cv_results["test_f1_macro"])), 4),
            "precisionMacroMean": round(float(np.mean(cv_results["test_precision_macro"])), 4),
            "recallMacroMean": round(float(np.mean(cv_results["test_recall_macro"])), 4),
        },
        "testMetrics": {
            "accuracy": round(test_acc, 4),
            "precisionMacro": round(float(p_macro), 4),
            "recallMacro": round(float(r_macro), 4),
            "f1Macro": round(float(f1_macro), 4),
            "precisionWeighted": round(float(p_weighted), 4),
            "recallWeighted": round(float(r_weighted), 4),
            "f1Weighted": round(float(f1_weighted), 4),
        },
        "perClassMetrics": per_class,
        "confusionMatrix": {
            "labels": classes,
            "matrix": cm,
        },
    }

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    return metrics


if __name__ == "__main__":
    metrics = train_and_evaluate()
    print("=== Visionary.ai ML Career Model Training Complete ===")
    print(f"Dataset: {metrics['datasetSize']} samples ({metrics['trainSize']} train / {metrics['testSize']} test)")
    print(f"Vocabulary Size: {metrics['vocabularySize']} n-grams")
    print(f"5-Fold CV Accuracy: {metrics['cvMetrics']['accuracyMean']:.4f} (+/- {metrics['cvMetrics']['accuracyStd']:.4f})")
    print(f"Held-out Test Accuracy:  {metrics['testMetrics']['accuracy']:.4f}")
    print(f"Held-out Test Macro F1:  {metrics['testMetrics']['f1Macro']:.4f}")
    print(f"Held-out Test Precision: {metrics['testMetrics']['precisionMacro']:.4f}")
    print(f"Held-out Test Recall:    {metrics['testMetrics']['recallMacro']:.4f}")
