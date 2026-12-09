# TenderIQ — Database Schema & Architecture

## 1. Design Principles
- **Engine:** PostgreSQL 18+ with `pgcrypto` and `pgvector` extensions.
- **ORM:** Prisma ORM (`database/prisma/schema.prisma`).
- **Identifiers:** UUID (`@id @default(uuid())`) across all domain tables.
- **Monetary Precision:** `Decimal(18, 2)` for all INR/currency values, rates, EMDs, and budgets.
- **Multi-Tenancy:** Every private organizational entity carries `organizationId` indexed and enforced in backend services.
- **Provenance & Versioning:** Tenders maintain `TenderVersion` and `TenderCorrigendum` snapshots; documents maintain `DocumentVersion`; proposals maintain `ProposalVersion`.
- **Auditability:** Immutable `AuditLog` and `ActivityLog` tables with actor, IP, user agent, action, entity type/id, and metadata diff.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    User ||--o{ Session : has
    User ||--o{ OrganizationMember : belongs
    Organization ||--o{ OrganizationMember : has
    Organization ||--|| BusinessProfile : owns
    BusinessProfile ||--o{ BusinessRegistration : has
    BusinessProfile ||--o{ BusinessCertification : has
    BusinessProfile ||--o{ FinancialProfile : has
    BusinessProfile ||--o{ ProjectExperience : has

    ProcurementSource ||--o{ SourceSyncLog : logs
    ProcurementSource ||--o{ Tender : provides
    TenderCategory ||--o{ Tender : classifies
    Tender ||--o{ TenderVersion : snapshots
    Tender ||--o{ TenderDocument : attaches
    Tender ||--o{ TenderRequirement : defines
    Tender ||--o{ TenderCorrigendum : amends
    Tender ||--o{ TenderAward : awards

    Organization ||--o{ BidWorkspace : manages
    Tender ||--o{ BidWorkspace : linked_to
    BidWorkspace ||--o{ BidCalculation : estimates
    BidWorkspace ||--o{ BOQItem : prices
    BidWorkspace ||--o{ Proposal : drafts
    BidWorkspace ||--o{ ComplianceChecklist : verifies
    Organization ||--o{ Document : stores_in_vault
    Organization ||--o{ Contract : executes
    Organization ||--o{ Subscription : subscribes
```

---

## 3. Domain Table Groups (All Required Entities)

1. **Identity & Access:** `User`, `UserProfile`, `Role`, `Permission`, `Session`
2. **Organizations & Business Profiles:** `Organization`, `OrganizationMember`, `BusinessProfile`, `BusinessRegistration`, `BusinessCertification`, `FinancialProfile`, `ProjectExperience`
3. **Procurement Sources & Tenders:** `ProcurementSource`, `SourceSyncLog`, `GovernmentDepartment`, `ProcurementAuthority`, `TenderCategory`, `Tender`, `TenderVersion`, `TenderDocument`, `TenderRequirement`, `TenderCorrigendum`, `TenderAward`
4. **Discovery & AI Matching:** `SavedTender`, `SavedSearch`, `TenderRecommendation`, `EligibilityAssessment`, `EligibilityResult`, `DocumentChunk` (pgvector `vector(384)` / configurable dimension)
5. **Bid Management & Costing:** `BidWorkspace`, `BidStage`, `BidCalculation`, `BidScenario`, `BOQItem`, `Proposal`, `ProposalVersion`, `ComplianceChecklist`, `ComplianceItem`
6. **Document Vault & Collaboration:** `Document`, `DocumentVersion`, `DocumentPermission`, `Task`, `TaskAssignment`, `Comment`, `Approval`, `ActivityLog`
7. **Marketplace, Suppliers & RFQs:** `Supplier`, `SupplierProduct`, `PartnershipRequest`, `RFQ`, `RFQItem`, `SupplierQuotation`
8. **Contracts & Financials:** `Contract`, `ContractMilestone`, `ContractPayment`, `Invoice`, `FinancialTransaction`
9. **Calendar & Notifications:** `CalendarEvent`, `Reminder`, `Notification`, `NotificationPreference`
10. **Consultants & Learning Academy:** `Consultant`, `ConsultantBooking`, `Review`, `LearningCourse`, `LearningLesson`, `QuizAttempt`
11. **AI Conversations & Metering:** `AIConversation`, `AIMessage`, `AIUsageLog`
12. **Billing, Developer Platform & Admin:** `SubscriptionPlan`, `Subscription`, `Payment`, `APIKey`, `APIUsageLog`, `WebhookSubscription`, `SupportTicket`, `AuditLog`, `FeatureFlag`

---

## 4. Key Indexes & Constraints
- `Tender`: unique `(sourceId, externalTenderId)` where `externalTenderId` is present; B-tree indexes on `referenceNumber`, `status`, `state`, `categoryId`, `closingDate`, `estimatedValue`, `isDemo`; GIN index on `keywords` / full-text `tsvector`.
- `DocumentChunk`: HNSW/IVFFlat index on `embedding` (`vector_cosine_ops`) paired with `organizationId` and `tenderId` filters for tenant-safe semantic retrieval.
- `Subscription` & `Payment`: unique `razorpayOrderId`, `razorpayPaymentId`, and `idempotencyKey` for idempotent webhook handling.
- `Session`: indexed on `userId`, `refreshTokenHash`, `expiresAt`.
