"""Run offline RAG retrieval & citation accuracy checks against eval_dataset.json."""
import json
import os
import sys
from pathlib import Path

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "ai-service"))
from app.main import app  # noqa: E402


def main() -> int:
    dataset = json.loads((Path(__file__).parent / "eval_dataset.json").read_text(encoding="utf-8"))
    client = TestClient(app)
    headers = {"X-Internal-Service-Token": os.getenv("AI_SERVICE_SECRET", "dev-ai-internal-secret")}

    passed = 0
    for case in dataset:
        res = client.post(
            "/assistant/query",
            headers=headers,
            json={
                "question": case["question"],
                "organizationId": "eval-org",
                "contextChunks": case["contextChunks"],
            },
        )
        res.raise_for_status()
        body = res.json()
        cit = body["citations"][0]
        ok = (
            cit["source"] == case["expected_source"]
            and cit["page"] == case["expected_page"]
            and case["must_contain"] in body["answer"]
        )
        if ok:
            passed += 1
        print(f"[{ 'PASS' if ok else 'FAIL' }] {case['id']} -> {cit['source']} p.{cit['page']}")

    print(f"Summary: {passed}/{len(dataset)} cases passed.")
    return 0 if passed == len(dataset) else 1


if __name__ == "__main__":
    raise SystemExit(main())
