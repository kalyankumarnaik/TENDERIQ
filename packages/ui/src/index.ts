export const DESIGN_TOKENS = {
  colors: {
    primaryNavy: '#0F172A',
    primaryBlue: '#2563EB',
    secondaryBlue: '#1D4ED8',
    accentTeal: '#14B8A6',
    backgroundLight: '#F8FAFC',
    backgroundDark: '#020617',
    success: '#16A34A',
    warning: '#F59E0B',
    error: '#DC2626',
  },
} as const;

export const PROVENANCE_LABELS = {
  OFFICIAL_SOURCE: 'Official Source',
  AI_GENERATED: 'AI-Generated Analysis (Verify Against Official NIT)',
  SELF_DECLARED: 'Self-Declared Business Data',
  VERIFIED: 'Independently Verified',
  DEMO_DATA: 'DEMONSTRATION DATA — NOT A LIVE GOVERNMENT TENDER',
} as const;
