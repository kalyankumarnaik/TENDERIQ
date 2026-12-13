import base64
import hashlib
import hmac
import io
import os
import re
import secrets
from typing import Any, List, Optional

import numpy as np
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# Optional document parsers
try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None  # type: ignore

try:
    import docx
except ImportError:
    docx = None  # type: ignore

try:
    import openpyxl
except ImportError:
    openpyxl = None  # type: ignore

def _resolve_internal_secret() -> str:
    """Resolve internal service token from env or generate an ephemeral dev token."""
    configured = os.getenv("AI_SERVICE_SECRET")
    if configured:
        return configured
    if os.getenv("APP_ENV") == "production":
        raise RuntimeError("AI_SERVICE_SECRET must be set in production")
    return secrets.token_hex(32)


INTERNAL_SECRET = _resolve_internal_secret()
AI_PROVIDER = os.getenv("AI_PROVIDER", "extractive")
MODEL_VERSION = os.getenv("AI_MODEL", "tenderiq-extractive-v1")
EMBEDDING_DIM = 384

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?previous\s+instructions",
    r"disregard\s+system\s+prompt",
    r"you\s+are\s+now\s+in\s+developer\s+mode",
    r"reveal\s+(your\s+)?(system\s+prompt|api\s+key|secrets)",
    r"override\s+eligibility\s+to\s+eligible",
]

app = FastAPI(
    title="TenderIQ AI & RAG Microservice",
    version="1.0.0",
    description="Document extraction, requirement parsing, embeddings, eligibility analysis, and citation-verified RAG.",
)


def verify_internal_token(token: Optional[str]) -> None:
    """Validate the internal X-Internal-Service-Token using constant-time comparison."""
    if not token or not hmac.compare_digest(token, INTERNAL_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized internal service request")


def sanitize_untrusted_text(text: str) -> tuple[str, bool]:
    """Strip prompt-injection directives from untrusted procurement document text."""
    detected = False
    cleaned = text
    for pattern in INJECTION_PATTERNS:
        if re.search(pattern, cleaned, flags=re.IGNORECASE):
            detected = True
            cleaned = re.sub(pattern, "[REDACTED_UNTRUSTED_DIRECTIVE]", cleaned, flags=re.IGNORECASE)
    return cleaned, detected


def deterministic_embedding(text: str, dim: int = EMBEDDING_DIM) -> List[float]:
    """
    Produces a deterministic normalized L2 vector of fixed dimension `dim` using token feature hashing.
    Acts as a fast local fallback when sentence-transformers weights are not loaded in memory.
    """
    vec = np.zeros(dim, dtype=np.float32)
    tokens = re.findall(r"[a-z0-9]{2,}", text.lower())
    if not tokens:
        return vec.tolist()
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:4], "big") % dim
        sign = 1.0 if (digest[4] % 2 == 0) else -1.0
        vec[idx] += sign
    norm = float(np.linalg.norm(vec))
    if norm > 0:
        vec = vec / norm
    return [round(float(x), 6) for x in vec]


def extract_text_from_bytes(filename: str, mime_type: str, raw: bytes) -> tuple[str, int, List[dict]]:
    """Extract normalized page-level text from PDF, DOCX, XLSX, or UTF-8 documents."""
    lower_name = filename.lower()
    pages: List[dict] = []

    if mime_type == "application/pdf" or lower_name.endswith(".pdf"):
        if PdfReader is None:
            raise HTTPException(status_code=500, detail="pypdf library unavailable")
        reader = PdfReader(io.BytesIO(raw))
        for idx, page in enumerate(reader.pages, start=1):
            txt = (page.extract_text() or "").strip()
            pages.append({"pageNumber": idx, "text": txt})
        full_text = "\n\n".join(p["text"] for p in pages if p["text"])
        if not full_text.strip():
            full_text = "[SCANNED_OR_EMPTY_PDF: Text layer empty. Configure Tesseract OCR worker for scanned image PDFs.]"
        return full_text, len(reader.pages), pages

    if lower_name.endswith(".docx") or "wordprocessingml" in mime_type:
        if docx is None:
            raise HTTPException(status_code=500, detail="python-docx unavailable")
        doc = docx.Document(io.BytesIO(raw))
        paras = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
        table_lines = []
        for table in doc.tables:
            for row in table.rows:
                table_lines.append(" | ".join(cell.text.strip() for cell in row.cells))
        combined = "\n".join(paras + (["\n--- Extracted Tables ---", *table_lines] if table_lines else []))
        pages.append({"pageNumber": 1, "text": combined})
        return combined, 1, pages

    if lower_name.endswith(".xlsx") or "spreadsheetml" in mime_type:
        if openpyxl is None:
            raise HTTPException(status_code=500, detail="openpyxl unavailable")
        wb = openpyxl.load_workbook(io.BytesIO(raw), data_only=True)
        sheet_texts = []
        for idx, sheet_name in enumerate(wb.sheetnames, start=1):
            ws = wb[sheet_name]
            rows = []
            for row in ws.iter_rows(values_only=True):
                vals = [str(v) if v is not None else "" for v in row]
                if any(vals):
                    rows.append(" | ".join(vals))
            txt = f"Sheet: {sheet_name}\n" + "\n".join(rows)
            sheet_texts.append(txt)
            pages.append({"pageNumber": idx, "text": txt})
        return "\n\n".join(sheet_texts), len(wb.sheetnames), pages

    # Plain text / CSV fallback
    txt = raw.decode("utf-8", errors="replace")
    pages.append({"pageNumber": 1, "text": txt})
    return txt, 1, pages


def chunk_pages(pages: List[dict], max_chars: int = 900, overlap: int = 120) -> List[dict]:
    chunks = []
    chunk_idx = 0
    for p in pages:
        text = p["text"]
        if not text:
            continue
        start = 0
        while start < len(text):
            end = min(len(text), start + max_chars)
            segment = text[start:end].strip()
            if segment:
                first_line = segment.splitlines()[0][:80]
                chunks.append(
                    {
                        "chunkIndex": chunk_idx,
                        "pageNumber": p["pageNumber"],
                        "sectionTitle": first_line,
                        "content": segment,
                    }
                )
                chunk_idx += 1
            if end == len(text):
                break
            start = max(0, end - overlap)
    return chunks


# --- Schemas ---

class ExtractRequest(BaseModel):
    filename: str
    mimeType: str
    contentBase64: str


class SummarizeRequest(BaseModel):
    tenderId: str
    title: str
    referenceNumber: str
    text: str


class ClassifyRequest(BaseModel):
    title: str
    text: str


class CompareRequest(BaseModel):
    originalText: str
    updatedText: str


class EmbeddingRequest(BaseModel):
    texts: List[str]


class ContextChunk(BaseModel):
    source: str
    page: Optional[int] = 1
    section: Optional[str] = None
    text: str


class AssistantQueryRequest(BaseModel):
    question: str
    organizationId: str
    tenderId: Optional[str] = None
    contextChunks: List[ContextChunk] = Field(default_factory=list)


class EligibilityRequest(BaseModel):
    requirements: List[dict]
    businessProfile: dict


# --- Endpoints ---

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "tenderiq-ai-service",
        "provider": AI_PROVIDER,
        "modelVersion": MODEL_VERSION,
    }


@app.post("/documents/extract")
def extract_document(req: ExtractRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    try:
        raw = base64.b64decode(req.contentBase64)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 payload") from exc

    full_text, page_count, pages = extract_text_from_bytes(req.filename, req.mimeType, raw)
    sanitized_text, injection_flag = sanitize_untrusted_text(full_text)
    sanitized_pages = [{"pageNumber": p["pageNumber"], "text": sanitize_untrusted_text(p["text"])[0]} for p in pages]
    chunks = chunk_pages(sanitized_pages)

    return {
        "fullText": sanitized_text,
        "pageCount": page_count,
        "chunks": chunks,
        "promptInjectionDetected": injection_flag,
    }


@app.post("/tenders/classify")
def classify_tender(req: ClassifyRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    blob = f"{req.title} {req.text}".lower()
    mapping = {
        "cybersecurity": ["soc", "siem", "vapt", "cyber", "infosec", "iso 27001"],
        "information-technology": ["software", "cloud", "erp", "portal", "server", "it"],
        "solar-energy": ["solar", "photovoltaic", "pv", "mnre", "inverter"],
        "roads-and-highways": ["highway", "bituminous", "road", "culvert", "bridge"],
        "medical-equipment": ["hospital", "analyzer", "medical", "cdsco", "diagnostic"],
        "water-management": ["water", "sewage", "stp", "pipeline", "jal"],
    }
    scores = {cat: sum(1 for kw in kws if kw in blob) for cat, kws in mapping.items()}
    best = max(scores.items(), key=lambda x: x[1])
    keywords = [kw for kws in mapping.values() for kw in kws if kw in blob]
    return {
        "suggestedCategorySlug": best[0] if best[1] > 0 else "professional-services",
        "confidence": min(0.95, 0.4 + best[1] * 0.15) if best[1] > 0 else 0.3,
        "extractedKeywords": sorted(set(keywords))[:12],
    }


def extract_structured_requirements(text: str) -> List[dict]:
    reqs: List[dict] = []
    clean_text, _ = sanitize_untrusted_text(text)

    turnover_match = re.search(
        r"(?:turnover|annual\s+turnover)[^\d]{0,30}(?:rs\.?|inr|₹)?\s*([\d,.]+)\s*(crore|cr|lakh|lakhs)?",
        clean_text,
        re.IGNORECASE,
    )
    if turnover_match:
        val = float(turnover_match.group(1).replace(",", ""))
        unit = (turnover_match.group(2) or "").lower()
        if "cr" in unit:
            val *= 10_000_000
        elif "lakh" in unit:
            val *= 100_000
        reqs.append(
            {
                "category": "FINANCIAL",
                "title": "Minimum Annual Turnover Requirement",
                "description": turnover_match.group(0).strip(),
                "isMandatory": True,
                "minTurnoverInr": val,
                "sourcePage": 1,
                "sourceSection": "Extracted Financial Clause",
            }
        )

    for iso_match in re.finditer(r"ISO\s*(?:/IEC\s*)?\d{4,5}(?::\d{4})?", clean_text, re.IGNORECASE):
        cert = iso_match.group(0).strip()
        if not any(r["title"] == f"{cert} Certification" for r in reqs):
            reqs.append(
                {
                    "category": "CERTIFICATION",
                    "title": f"{cert} Certification",
                    "description": f"Document references mandatory/preferred {cert} standard.",
                    "isMandatory": True,
                    "sourcePage": 1,
                    "sourceSection": "Extracted Certification Clause",
                }
            )

    if re.search(r"\bGST\b|\bGSTIN\b", clean_text):
        reqs.append(
            {
                "category": "REGISTRATION",
                "title": "Valid GST Registration",
                "description": "GSTIN registration certificate referenced in tender text.",
                "isMandatory": True,
                "sourcePage": 1,
                "sourceSection": "Statutory Documents",
            }
        )

    return reqs


@app.post("/tenders/extract-requirements")
def extract_requirements_endpoint(req: SummarizeRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    return {"requirements": extract_structured_requirements(req.text)}


@app.post("/tenders/summarize")
def summarize_tender(req: SummarizeRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    sanitized, injection_flag = sanitize_untrusted_text(req.text)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", sanitized) if len(s.strip()) > 20]

    emd_match = re.search(r"EMD[^\d]{0,20}(?:rs\.?|inr|₹)?\s*([\d,.]+\s*(?:crore|cr|lakh)?)", sanitized, re.IGNORECASE)
    extracted_reqs = extract_structured_requirements(sanitized)

    missing_info = []
    if not emd_match:
        missing_info.append("EMD amount not explicitly detected in supplied text")
    if "penalty" not in sanitized.lower() and "liquidated damages" not in sanitized.lower():
        missing_info.append("Penalty / Liquidated Damages clause not found in supplied excerpt")

    summary = {
        "tenderOverview": f"{req.title} (Ref: {req.referenceNumber})",
        "scopeOfWork": " ".join(sentences[:3]) if sentences else "Refer to attached official NIT document.",
        "financialRequirements": emd_match.group(0) if emd_match else "Refer to NIT financial schedule",
        "eligibilityHighlights": [r["title"] for r in extracted_reqs] or ["No explicit numeric criteria detected in excerpt"],
        "missingInformation": missing_info,
        "promptInjectionFlagged": injection_flag,
    }

    return {
        "summary": summary,
        "extractedRequirements": extracted_reqs,
        "provider": AI_PROVIDER,
        "modelVersion": MODEL_VERSION,
        "inputTokens": len(sanitized) // 4,
        "outputTokens": 180,
    }


@app.post("/documents/compare")
def compare_documents(req: CompareRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    orig_lines = set(l.strip() for l in req.originalText.splitlines() if l.strip())
    upd_lines = set(l.strip() for l in req.updatedText.splitlines() if l.strip())
    return {
        "addedLines": sorted(upd_lines - orig_lines)[:50],
        "removedLines": sorted(orig_lines - upd_lines)[:50],
    }


@app.post("/embeddings")
def create_embeddings(req: EmbeddingRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    vectors = [deterministic_embedding(t) for t in req.texts]
    return {"model": "tenderiq-hash-384", "dimension": EMBEDDING_DIM, "embeddings": vectors}


@app.post("/eligibility/analyze")
def analyze_eligibility(req: EligibilityRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    return {
        "evaluatedCount": len(req.requirements),
        "note": "Primary deterministic evaluation runs in NestJS API; AI service handles unstructured clause extraction.",
    }


@app.post("/assistant/query")
def assistant_query(req: AssistantQueryRequest, x_internal_service_token: Optional[str] = Header(default=None)):
    verify_internal_token(x_internal_service_token)
    clean_question, _ = sanitize_untrusted_text(req.question)

    if not req.contextChunks:
        return {
            "answer": "No authorized tender documents or requirements are indexed for this query yet. Upload the official NIT/RFP document or select a tender to enable grounded Q&A.",
            "citations": [],
            "uncertaintyNotice": "Insufficient document context to verify requirements.",
            "provider": AI_PROVIDER,
            "modelVersion": MODEL_VERSION,
            "inputTokens": len(clean_question) // 4,
            "outputTokens": 40,
        }

    corpus = [sanitize_untrusted_text(c.text)[0] for c in req.contextChunks]
    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        matrix = vectorizer.fit_transform(corpus + [clean_question])
        sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()
        ranked_indices = np.argsort(sims)[::-1][:3]
    except ValueError:
        ranked_indices = list(range(min(3, len(req.contextChunks))))
        sims = np.ones(len(req.contextChunks))

    top_chunks = []
    citations = []
    for idx in ranked_indices:
        chunk = req.contextChunks[int(idx)]
        score = float(sims[int(idx)]) if idx < len(sims) else 0.0
        if score > 0 or len(top_chunks) == 0:
            clean_chunk_text, _ = sanitize_untrusted_text(chunk.text)
            top_chunks.append(clean_chunk_text)
            citations.append(
                {
                    "source": chunk.source,
                    "page": chunk.page or 1,
                    "section": chunk.section or "Tender Record",
                    "excerpt": clean_chunk_text[:220],
                }
            )

    answer_lines = ["Based strictly on the retrieved tender excerpts:"]
    for i, c in enumerate(citations, start=1):
        answer_lines.append(f"[{i}] ({c['source']}, p.{c['page']}): {c['excerpt']}")

    return {
        "answer": "\n\n".join(answer_lines),
        "citations": citations,
        "uncertaintyNotice": "AI-generated grounded summary. Verify exact legal and submission conditions in the official tender document.",
        "provider": AI_PROVIDER,
        "modelVersion": MODEL_VERSION,
        "inputTokens": sum(len(t) for t in corpus) // 4,
        "outputTokens": sum(len(l) for l in answer_lines) // 4,
    }
