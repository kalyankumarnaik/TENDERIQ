import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  fullName: z.string().min(2).max(120).trim(),
  phone: z.string().max(20).optional(),
  organizationName: z.string().min(2).max(160).trim().optional(),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
  totpCode: z.string().length(6).optional(),
});

export const businessOnboardingSchema = z.object({
  businessName: z.string().min(2).max(180).trim(),
  businessType: z.string().min(2).max(80),
  industry: z.string().min(2).max(120),
  registeredLocation: z.string().min(2).max(160),
  operatingLocations: z.array(z.string()).default([]),
  yearEstablished: z.number().int().min(1900).max(2030).optional(),
  annualTurnoverInr: z.number().nonnegative().optional(),
  employeeCount: z.number().int().nonnegative().optional(),
  yearsOfExperience: z.number().int().min(0).max(150).optional(),
  servicesOffered: z.array(z.string()).default([]),
  productCategories: z.array(z.string()).default([]),
  preferredCategories: z.array(z.string()).default([]),
  preferredMinValue: z.number().nonnegative().optional(),
  preferredMaxValue: z.number().nonnegative().optional(),
  gstNumber: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format')
    .optional()
    .or(z.literal('')),
  panNumber: z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, 'Invalid PAN format')
    .optional()
    .or(z.literal('')),
  udyamNumber: z.string().max(30).optional().or(z.literal('')),
});

export const tenderSearchQuerySchema = z.object({
  q: z.string().max(200).optional(),
  semantic: z.coerce.boolean().optional(),
  state: z.string().max(80).optional(),
  district: z.string().max(80).optional(),
  category: z.string().max(80).optional(),
  department: z.string().max(160).optional(),
  status: z.string().max(40).optional(),
  minValue: z.coerce.number().nonnegative().optional(),
  maxValue: z.coerce.number().nonnegative().optional(),
  maxEmd: z.coerce.number().nonnegative().optional(),
  hasCorrigendum: z.coerce.boolean().optional(),
  closingBefore: z.string().optional(),
  closingAfter: z.string().optional(),
  sortBy: z.enum(['closingDate', 'publicationDate', 'estimatedValue', 'relevance']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const bidCalculationSchema = z.object({
  name: z.string().min(1).max(120).default('Base Estimate'),
  scenarioType: z.enum(['CONSERVATIVE', 'EXPECTED', 'OPTIMISTIC', 'CUSTOM']).default('EXPECTED'),
  materialCost: z.number().nonnegative().default(0),
  labourCost: z.number().nonnegative().default(0),
  equipmentCost: z.number().nonnegative().default(0),
  transportationCost: z.number().nonnegative().default(0),
  subcontractorCost: z.number().nonnegative().default(0),
  adminExpenses: z.number().nonnegative().default(0),
  insuranceCost: z.number().nonnegative().default(0),
  financingCost: z.number().nonnegative().default(0),
  overheadPct: z.number().min(0).max(100).default(10),
  contingencyPct: z.number().min(0).max(100).default(5),
  taxPct: z.number().min(0).max(100).default(18),
  profitPct: z.number().min(0).max(95).default(12),
  pricingMode: z.enum(['MARGIN', 'MARKUP']).default('MARGIN'),
});
