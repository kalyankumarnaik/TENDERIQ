/** Safely parses nullable currency strings or numbers into a finite number, or null when undisclosed. */
export function parseFiniteNumber(amount: number | string | null | undefined): number | null {
  if (amount === null || amount === undefined || amount === '') {
    return null;
  }
  const num = typeof amount === 'string' ? Number(amount) : amount;
  return Number.isFinite(num) ? num : null;
}

/** Formats monetary values in standard Indian Rupee (`en-IN`) notation. */
export function formatINR(amount: number | string | null | undefined): string {
  const num = parseFiniteNumber(amount);
  if (num === null) {
    return 'Not Disclosed';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

/** Formats monetary values compactly using Indian Lakhs (`L`) and Crores (`Cr`). */
export function formatIndianCompact(amount: number | string | null | undefined): string {
  const num = parseFiniteNumber(amount);
  if (num === null) {
    return 'Not Disclosed';
  }
  if (num >= 10000000) {
    return `₹${(num / 10000000).toFixed(2)} Cr`;
  }
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(2)} L`;
  }
  return formatINR(num);
}

/** Formats timestamps explicitly in India Standard Time (`Asia/Kolkata`). */
export function formatISTDateTime(dateInput: Date | string | null | undefined): string {
  if (!dateInput) {
    return 'Not Disclosed';
  }
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return 'Not Disclosed';
  }
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date)} IST`;
}

/** Normalizes arbitrary strings into lowercase hyphenated URL slugs. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Escapes angle brackets to neutralize raw HTML tags in plain-text fields. */
export function sanitizePlainText(input: string): string {
  return input.replace(/[<>]/g, (char) => (char === '<' ? '&lt;' : '&gt;'));
}

export interface BidCalculationInput {
  materialCost: number;
  labourCost: number;
  equipmentCost: number;
  transportationCost: number;
  subcontractorCost: number;
  adminExpenses: number;
  insuranceCost: number;
  financingCost: number;
  overheadPct: number;
  contingencyPct: number;
  taxPct: number;
  profitPct: number;
  pricingMode: 'MARGIN' | 'MARKUP';
}

export interface BidCalculationResult {
  directCost: number;
  indirectCost: number;
  baseCost: number;
  overheadAmount: number;
  contingencyAmount: number;
  totalEstimatedCost: number;
  estimatedProfit: number;
  suggestedInternalQuotation: number;
  applicableTaxAmount: number;
  finalEstimatedBidAmount: number;
}

/**
 * Deterministic smart bid cost calculation supporting both markup-based and margin-based pricing.
 */
export function calculateSmartBid(input: BidCalculationInput): BidCalculationResult {
  const directCost =
    input.materialCost +
    input.labourCost +
    input.equipmentCost +
    input.transportationCost +
    input.subcontractorCost;

  const indirectCost = input.adminExpenses + input.insuranceCost + input.financingCost;
  const baseCost = directCost + indirectCost;
  const overheadAmount = round2(baseCost * (input.overheadPct / 100));
  const contingencyAmount = round2((baseCost + overheadAmount) * (input.contingencyPct / 100));
  const totalEstimatedCost = round2(baseCost + overheadAmount + contingencyAmount);

  let suggestedInternalQuotation = totalEstimatedCost;
  let estimatedProfit = 0;

  if (input.pricingMode === 'MARKUP') {
    estimatedProfit = round2(totalEstimatedCost * (input.profitPct / 100));
    suggestedInternalQuotation = round2(totalEstimatedCost + estimatedProfit);
  } else {
    const marginRatio = Math.min(Math.max(input.profitPct / 100, 0), 0.95);
    suggestedInternalQuotation =
      marginRatio === 0 ? totalEstimatedCost : round2(totalEstimatedCost / (1 - marginRatio));
    estimatedProfit = round2(suggestedInternalQuotation - totalEstimatedCost);
  }

  const applicableTaxAmount = round2(suggestedInternalQuotation * (input.taxPct / 100));
  const finalEstimatedBidAmount = round2(suggestedInternalQuotation + applicableTaxAmount);

  return {
    directCost: round2(directCost),
    indirectCost: round2(indirectCost),
    baseCost: round2(baseCost),
    overheadAmount,
    contingencyAmount,
    totalEstimatedCost,
    estimatedProfit,
    suggestedInternalQuotation,
    applicableTaxAmount,
    finalEstimatedBidAmount,
  };
}

/** Rounds floating-point currency values half-away-from-zero to 2 decimal places. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
