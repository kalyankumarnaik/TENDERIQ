import math
import os
import sys
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app  # noqa: E402

client = TestClient(app)
HEADERS = {"X-Internal-Service-Token": os.getenv("AI_SERVICE_SECRET", "dev-ai-internal-secret")}


def cosine(a, b):
    return sum(x * y for x, y in zip(a, b))


def test_embeddings_normalized_and_semantic_ordering():
    res = client.post(
        "/embeddings",
        headers=HEADERS,
        json={
            "texts": [
                "solar photovoltaic rooftop power plant",
                "rooftop solar pv installation",
                "hospital hematology analyzer diagnostic",
            ]
        },
    )
    assert res.status_code == 200
    vecs = res.json()["embeddings"]
    assert len(vecs) == 3
    assert len(vecs[0]) == 384

    norm = math.sqrt(sum(x * x for x in vecs[0]))
    assert abs(norm - 1.0) < 1e-4

    sim_solar = cosine(vecs[0], vecs[1])
    sim_unrelated = cosine(vecs[0], vecs[2])
    assert sim_solar > sim_unrelated
