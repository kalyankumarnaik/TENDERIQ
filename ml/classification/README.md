# TenderIQ Classification & Requirement Rules (`ml/classification`)

- Maps unstructured NIT/RFP excerpts into the 27-sector TenderIQ category taxonomy (`packages/config`).
- Extracts structured requirements (`FINANCIAL`, `CERTIFICATION`, `REGISTRATION`) with explicit source page and section metadata.
- Never fabricates missing turnover thresholds or exemption rules; unparseable clauses remain flagged for manual review.
