# TenderIQ — AI & RAG Architecture

## 1. Design Goals & Safety Mandates
- **Document Grounding:** Every extracted requirement, summary claim, or assistant answer must reference a specific document ID, page number, and section header where available. Never fabricate citations.
- **Prompt Injection Defense:** Uploaded tender documents and external text are strictly wrapped in untrusted data delimiters (`<UNTRUSTED_DOCUMENT_CONTENT>`) with system instructions explicitly forbidding instruction overrides.
- **Deterministic + AI Hybrid:** Financial calculations, turnover comparisons, and deadline checks use deterministic logic first; LLM/NLP handles unstructured clause extraction, normalization, and Q&A.
- **Graceful Degradation:** If an external LLM provider key is absent or rate-limited, extraction (PDF/DOCX/XLSX/OCR), keyword/local embedding search, and deterministic analysis still operate; AI generation returns an explicit `AI_PROVIDER_UNAVAILABLE` status rather than fake outputs.

---

## 2. FastAPI AI Microservice (`apps/ai-service`)

### Endpoints (Internal, authenticated via `X-Internal-Service-Token`)
- `POST /documents/extract` — Parse PDF/DOCX/XLSX/TXT/scanned images (PyPDF/pdfplumber + python-docx + openpyxl + Tesseract/OCR fallback), extract tables, preserve page & section metadata.
- `POST /tenders/classify` — Classify into TenderIQ taxonomy + extract keywords & named entities (spaCy / heuristic + transformer fallback).
- `POST /tenders/summarize` — Produce JSON-schema-validated tender summary (overview, scope, dates, financials, eligibility, specs, certificates, submission, payment terms, penalties, obligations, missing info).
- `POST /tenders/extract-requirements` — Extract structured `TenderRequirement` rows with `pageNumber`, `sectionRef`, `isMandatory`, `category`.
- `POST /documents/compare` — Diff two document versions / corrigendum vs. original NIT to highlight changed clauses.
- `POST /eligibility/analyze` — Cross-reference `TenderRequirement[]` against `BusinessProfile` and return per-requirement statuses (`MEETS`, `DOES_NOT_MEET`, `EVIDENCE_MISSING`, `REQUIRES_VERIFICATION`, `NOT_APPLICABLE`), missing evidence, and separate suitability score.
- `POST /embeddings` — Generate dense vector embeddings (`sentence-transformers/all-MiniLM-L6-v2`, 384-dim, or configured provider) for semantic search and RAG.
- `POST /assistant/query` — RAG Q&A (supports SSE streaming) over authorized `tenderDocumentIds` and `organizationDocumentIds`.
- `GET /health` — Readiness & model/provider status check.

---

## 3. RAG Pipeline (14 Stages)

```mermaid
flowchart LR
    A["1. Authorized Doc Upload"] --> B["2. File/MIME/Size Validation"]
    B --> C["3. Text, Table & OCR Extraction"]
    C --> D["4. Page & Section Metadata Tagging"]
    D --> E["5. Semantic Chunking (Overlap)"]
    E --> F["6. Embedding Generation"]
    F --> G["7. Store in pgvector (Tenant/Tender Scoped)"]
    G --> H["8. Vector + Lexical Hybrid Retrieval"]
    H --> I["9. Mandatory Tenant & Access Filter"]
    I --> J["10. Cross-Encoder / Score Reranking"]
    J --> K["11. Untrusted-Data Prompt Construction"]
    K --> L["12. Pydantic Schema Validation"]
    L --> M["13. Citation Verification against Chunks"]
    M --> N["14. Response + Uncertainty Indicators"]
```

### Tenant Isolation in Retrieval
Every chunk stored in `DocumentChunk` carries:
- `tenderDocumentId` (public/shared tender documents: `organizationId = NULL`)
- `vaultDocumentId` + `organizationId` (private organization vault documents)
SQL queries enforce: `(organization_id IS NULL AND tender_id = :tenderId) OR (organization_id = :callerOrgId)`. Cross-tenant leakage is impossible at the query layer.

---

## 4. Provider Abstraction & Reliability
- `LLMProvider` interface supports `openai`, `gemini`, `anthropic`, `ollama` (local), or `extractive_fallback` (non-generative deterministic extractive mode when no external API key is configured).
- Configurable timeouts, exponential retries, token budget enforcement per subscription plan, and `AIUsageLog` recording model version, input/output tokens, latency, and estimated cost.
