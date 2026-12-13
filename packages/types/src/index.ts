export enum UserRole {
  GUEST = 'GUEST',
  REGISTERED_BUSINESS = 'REGISTERED_BUSINESS',
  PREMIUM_BUSINESS = 'PREMIUM_BUSINESS',
  ORG_MEMBER = 'ORG_MEMBER',
  BID_MANAGER = 'BID_MANAGER',
  FINANCE_MANAGER = 'FINANCE_MANAGER',
  COMPLIANCE_OFFICER = 'COMPLIANCE_OFFICER',
  ORG_ADMIN = 'ORG_ADMIN',
  TENDER_CONSULTANT = 'TENDER_CONSULTANT',
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum VerificationStatus {
  SELF_DECLARED = 'SELF_DECLARED',
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum TenderStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  CORRIGENDUM_ISSUED = 'CORRIGENDUM_ISSUED',
  CLOSED = 'CLOSED',
  EVALUATION = 'EVALUATION',
  AWARDED = 'AWARDED',
  CANCELLED = 'CANCELLED',
  ARCHIVED = 'ARCHIVED',
}

export enum IngestionMethod {
  AUTHORIZED_API = 'AUTHORIZED_API',
  OGD_FEED = 'OGD_FEED',
  CSV_IMPORT = 'CSV_IMPORT',
  MANUAL_UPLOAD = 'MANUAL_UPLOAD',
  DEMO_SEED = 'DEMO_SEED',
}

export enum EligibilityMatchStatus {
  MEETS = 'MEETS',
  DOES_NOT_MEET = 'DOES_NOT_MEET',
  EVIDENCE_MISSING = 'EVIDENCE_MISSING',
  REQUIRES_VERIFICATION = 'REQUIRES_VERIFICATION',
  NOT_APPLICABLE = 'NOT_APPLICABLE',
}

export enum BidStageCode {
  DISCOVERED = 'DISCOVERED',
  SAVED = 'SAVED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  ELIGIBILITY_ASSESSMENT = 'ELIGIBILITY_ASSESSMENT',
  BID_DECISION = 'BID_DECISION',
  DOCUMENT_PREPARATION = 'DOCUMENT_PREPARATION',
  TECHNICAL_PROPOSAL = 'TECHNICAL_PROPOSAL',
  FINANCIAL_PROPOSAL = 'FINANCIAL_PROPOSAL',
  INTERNAL_REVIEW = 'INTERNAL_REVIEW',
  READY_FOR_SUBMISSION = 'READY_FOR_SUBMISSION',
  SUBMITTED = 'SUBMITTED',
  TECHNICAL_EVALUATION = 'TECHNICAL_EVALUATION',
  FINANCIAL_EVALUATION = 'FINANCIAL_EVALUATION',
  AWARDED = 'AWARDED',
  NOT_AWARDED = 'NOT_AWARDED',
  CANCELLED = 'CANCELLED',
  WITHDRAWN = 'WITHDRAWN',
}

export enum SubscriptionTier {
  FREE = 'FREE',
  STARTER = 'STARTER',
  PROFESSIONAL = 'PROFESSIONAL',
  BUSINESS = 'BUSINESS',
  ENTERPRISE = 'ENTERPRISE',
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: {
    requestId?: string;
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    timestamp: string;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
    timestamp: string;
  };
}

export interface NormalizedTenderRecord {
  externalTenderId?: string;
  referenceNumber: string;
  title: string;
  description?: string;
  scopeOfWork?: string;
  authorityName?: string;
  departmentName?: string;
  tenderType?: string;
  procurementMethod?: string;
  categorySlug?: string;
  state?: string;
  district?: string;
  location?: string;
  estimatedValue?: number;
  emdAmount?: number;
  tenderFee?: number;
  performanceSecurityPct?: number;
  publicationDate?: string;
  documentDownloadDeadline?: string;
  preBidMeetingDate?: string;
  closingDate?: string;
  openingDate?: string;
  contractDurationDays?: number;
  officialSourceUrl?: string;
  contactInfo?: string;
  keywords?: string[];
  isDemo?: boolean;
  rawPayload?: Record<string, unknown>;
}

/**
 * Public and organization billing plan summary returned by `/api/v1/billing/plans`.
 */
export interface SubscriptionPlanSummary {
  id: string;
  tier: string;
  name: string;
  monthlyPriceInr: string | number;
  annualPriceInr?: string | number | null;
  description: string;
  isCustom: boolean;
  features: Record<string, string>;
}
