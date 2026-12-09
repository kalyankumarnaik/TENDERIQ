import base64
import io
import os
import sys

import docx
import openpyxl
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app  # noqa: E402

client = TestClient(app)
HEADERS = {"X-Internal-Service-Token": os.getenv("AI_SERVICE_SECRET", "dev-ai-internal-secret")}


def test_extract_plain_text_chunks():
    raw = ("Section 1: Scope of Work.\n" * 60).encode("utf-8")
    res = client.post(
        "/documents/extract",
        headers=HEADERS,
        json={
            "filename": "nit.txt",
            "mimeType": "text/plain",
            "contentBase64": base64.b64encode(raw).decode("ascii"),
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["pageCount"] == 1
    assert len(data["chunks"]) >= 2
    assert data["promptInjectionDetected"] is False


def test_extract_docx_with_tables():
    doc = docx.Document()
    doc.add_paragraph("Tender Notice for Solar Microgrid")
    tbl = doc.add_table(rows=1, cols=2)
    tbl.rows[0].cells[0].text = "EMD"
    tbl.rows[0].cells[1].text = "INR 5,00,000"
    buf = io.BytesIO()
    doc.save(buf)

    res = client.post(
        "/documents/extract",
        headers=HEADERS,
        json={
            "filename": "rfp.docx",
            "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "contentBase64": base64.b64encode(buf.getvalue()).decode("ascii"),
        },
    )
    assert res.status_code == 200
    assert "INR 5,00,000" in res.json()["fullText"]


def test_extract_xlsx_boq():
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "BOQ"
    ws.append(["Item", "Qty", "Unit"])
    ws.append(["Solar Inverter 50kW", 4, "Nos"])
    buf = io.BytesIO()
    wb.save(buf)

    res = client.post(
        "/documents/extract",
        headers=HEADERS,
        json={
            "filename": "boq.xlsx",
            "mimeType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "contentBase64": base64.b64encode(buf.getvalue()).decode("ascii"),
        },
    )
    assert res.status_code == 200
    assert "Solar Inverter 50kW" in res.json()["fullText"]


def test_rejects_invalid_base64():
    res = client.post(
        "/documents/extract",
        headers=HEADERS,
        json={"filename": "bad.txt", "mimeType": "text/plain", "contentBase64": "!!!invalid!!!"},
    )
    assert res.status_code == 400
