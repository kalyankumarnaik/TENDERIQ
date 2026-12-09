import os
import sys
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app  # noqa: E402

client = TestClient(app)
HEADERS = {"X-Internal-Service-Token": os.getenv("AI_SERVICE_SECRET", "dev-ai-internal-secret")}


def test_classify_cybersecurity_tender():
    res = client.post(
        "/tenders/classify",
        headers=HEADERS,
        json={
            "title": "Implementation of 24x7 SOC and SIEM VAPT Services",
            "text": "Requires ISO 27001 certification and infosec monitoring.",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["suggestedCategorySlug"] == "cybersecurity"
    assert data["confidence"] >= 0.55
    assert "soc" in data["extractedKeywords"]


def test_compare_corrigendum_diff():
    res = client.post(
        "/documents/compare",
        headers=HEADERS,
        json={
            "originalText": "Closing Date: 10 Dec 2026\nMin Turnover: 2 Crore",
            "updatedText": "Closing Date: 20 Dec 2026\nMin Turnover: 2 Crore\nPre-bid: 12 Dec 2026",
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert "Closing Date: 20 Dec 2026" in body["addedLines"]
    assert "Closing Date: 10 Dec 2026" in body["removedLines"]
