from fastapi.testclient import TestClient
from app import app


def test_health_and_metrics():
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "healthy"
        assert body["modelLoaded"] is True
        assert len(body["classes"]) >= 5

        m_res = client.get("/model-metrics")
        assert m_res.status_code == 200
        metrics = m_res.json()
        assert metrics["dataLeakageChecked"] is True
        assert 0.5 < metrics["testMetrics"]["accuracy"] <= 1.0
        assert 0.5 < metrics["testMetrics"]["f1Macro"] <= 1.0


def test_real_resume_predictions_and_skill_gaps():
    with TestClient(app) as client:
        java_resume = """
        Experienced Backend Engineer with 4 years of production Java 17 and Spring Boot development.
        Built REST APIs, PostgreSQL schemas, Hibernate JPA repositories, and Maven builds.
        Wrote unit and integration tests using JUnit and Mockito. Used Git for version control.
        """
        r_java = client.post("/predict-career", json={"resume_text": java_resume, "top_k": 3})
        assert r_java.status_code == 200
        j = r_java.json()
        assert j["predictedRole"] == "Java Backend Developer"
        assert j["isLowConfidence"] is False
        assert len(j["topPredictions"]) == 3
        probs = [p["probability"] for p in j["topPredictions"]]
        assert probs == sorted(probs, reverse=True)
        assert sum(probs) <= 1.0001
        assert "Spring Boot" in j["matchedSkills"]
        assert len(j["explanation"]) > 20

        data_resume = """
        Analytical graduate skilled in SQL, Microsoft Excel, Python, Pandas, Tableau, and Power BI.
        Created KPI dashboards, cleaned CRM datasets, and ran A/B testing statistical reports.
        """
        r_data = client.post("/predict-career", json={"resume_text": data_resume, "top_k": 3})
        assert r_data.status_code == 200
        d = r_data.json()
        assert d["predictedRole"] == "Data Analyst"
        assert "SQL" in d["matchedSkills"]

        qa_resume = """
        Quality Assurance specialist with 3 years in Manual Testing, Selenium WebDriver, Postman API Testing,
        JIRA defect tracking, writing test cases, and SQL validation queries.
        """
        r_qa = client.post("/predict-career", json={"resume_text": qa_resume, "top_k": 3})
        assert r_qa.status_code == 200
        assert r_qa.json()["predictedRole"] == "Software Tester"


def test_low_confidence_and_invalid_inputs():
    with TestClient(app) as client:
        empty_res = client.post("/predict-career", json={"resume_text": "   "})
        assert empty_res.status_code == 422

        gibberish_res = client.post(
            "/predict-career",
            json={"resume_text": "qwerty zxcvb asdfg lorem ipsum unknown banana pineapple"},
        )
        assert gibberish_res.status_code == 200
        g = gibberish_res.json()
        assert g["isLowConfidence"] is True
        assert g["confidenceStatus"] == "insufficient_signal"
