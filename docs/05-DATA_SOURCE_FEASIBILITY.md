# TenderIQ — Data Source Feasibility Assessment

## 1. Objective
Evaluate official Indian procurement portals and authorized data channels for technical integration availability, licensing, terms of use, and compliance constraints before writing any ingestion code.

---

## 2. Official Source Assessment Matrix

| Portal / Source | Official URL | Public Open API? | Access & Anti-Bot Controls | Terms & Legal Constraints | TenderIQ Integration Strategy |
|---|---|---|---|---|---|
| **Central Public Procurement Portal (CPPP)** | `https://eprocure.gov.in/` | **No** open self-service REST/XML API for live bulk tenders | WAF, session tokens, CAPTCHAs on downloads/searches | Automated scraping & bulk harvesting prohibited under NIC portal terms | Link to official URL; allow **manual NIT upload**, **authorized CSV/JSON import**, and **official OGD (`data.gov.in`) dataset sync** where licensed |
| **Government e-Marketplace (GeM)** | `https://gem.gov.in/` | **Restricted** (B2B/ERP/Bank APIs only for onboarded institutional partners) | Rate limiting, WAF, role-based portal auth | GeM GTC prohibits unauthorized bots/crawling and commercial resale of scraped data | Partner API adapter (disabled until official credentials configured) + manual Bid/ATC PDF upload + direct official GeM link |
| **Indian Railways E-Procurement (IREPS)** | `https://www.ireps.gov.in/` | **No** public REST feed | Session cookies, CAPTCHA, Class-3 DSC for bidding | Scraping/automated submission prohibited; DSC hardware token required | Manual tender document upload + CSV import + official portal redirect |
| **AP eProcurement (State Portal)** | `https://tender.apeprocurement.gov.in/` | **No** public REST feed | WAF, CAPTCHA, DSC gates | State procurement portal terms prohibit automated scraping | Manual NIT/BOQ upload + CSV import + official portal link |
| **Open Government Data (data.gov.in)** | `https://data.gov.in/` | **Yes** (API key required; covers historical/statistical datasets) | API key rate limits | Open Government Data License - India (attribution required) | Supported via `OgdDatasetAdapter` when `OGD_API_KEY` is provided |
| **Licensed Commercial Aggregators** | Configurable partner endpoint | **Yes** (licensed B2B JSON/Webhook feeds) | API Key / mTLS | Commercial redistribution governed by partner license | Supported via `AuthorizedPartnerApiAdapter` (`PROCUREMENT_SOURCE_API_KEY`) |
| **Manual & Organization Imports** | User / Admin Upload | **N/A** (User-supplied authorized documents) | File validation, malware/MIME checks | User attests authorization to upload document | **Primary default ingestion path** (PDF/DOCX/XLSX/CSV/JSON) |

---

## 3. Architectural Conclusions
1. **No Unlawful Scraping:** TenderIQ will **never** implement CAPTCHA solvers, WAF bypasses, headless browser scrapers against restricted portals, or automated DSC submission.
2. **Modular `ProcurementSourceAdapter` Interface:** All adapters emit normalized `NormalizedTenderRecord` DTOs into the 13-stage ingestion pipeline (validation, deduplication, categorization, embeddings, version diffing, corrigenda detection).
3. **Provenance Transparency:** Every tender record stores `sourceId`, `sourceName`, `officialSourceUrl`, `ingestionMethod` (`AUTHORIZED_API`, `OGD_FEED`, `CSV_IMPORT`, `MANUAL_UPLOAD`, `DEMO_SEED`), `lastSyncedAt`, and `isDemo`.
4. **Demonstration Data Labeling:** Sample records seeded for local evaluation carry `isDemo = true` and a prominent UI badge (`DEMONSTRATION DATA — NOT A LIVE GOVERNMENT TENDER`).
