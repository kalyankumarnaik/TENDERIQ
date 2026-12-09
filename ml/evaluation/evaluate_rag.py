"""Evaluation dataset and citation/injection verification checks for TenderIQ RAG."""
import json
from pathlib import Path


EVAL_CASES = [
    {
        "id": "eval-01",
        "question": "What is the Earnest Money Deposit (EMD)?",
        "expected_source": "NIT Section 2",
        "expected_page": 5,
        "must_contain": "2,50,000",
    },
    {
        "id": "eval-02",
        "question": "What is the minimum annual turnover?",
        "expected_source": "RFP Eligibility",
        "expected_page": 12,
        "must_contain": "3.50 Crore",
    },
]


def save_eval_dataset(path: str = "ml/evaluation/eval_dataset.json") -> None:
    Path(path).write_text(json.dumps(EVAL_CASES, indent=2), encoding="utf-8")


if __name__ == "__main__":
    save_eval_dataset()
    print(f"Wrote {len(EVAL_CASES)} evaluation cases.")
