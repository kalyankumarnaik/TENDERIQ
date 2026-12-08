# TenderIQ Extraction Pipeline (`ml/extraction`)

- Supported document formats: PDF (`pypdf`), DOCX (`python-docx` including tables), XLSX (`openpyxl`), TXT/CSV.
- Scanned image-only PDFs return an explicit `[SCANNED_OR_EMPTY_PDF]` notice unless Tesseract OCR is enabled in the container image (`infrastructure/docker/ai-service.Dockerfile`).
- All extracted text passes through `sanitize_untrusted_text` before downstream summarization or RAG indexing to neutralize prompt-injection directives.
