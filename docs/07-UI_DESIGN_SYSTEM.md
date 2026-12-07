# TenderIQ — UI Design System

## 1. Brand & Visual Identity
- **Brand:** TenderIQ — *Discover Opportunities. Bid Smarter.*
- **Aesthetic:** Clean, authoritative, high-trust enterprise SaaS. Crisp borders, high-contrast tabular financial numbers, zero gratuitous gradients or decorative clutter.

---

## 2. Color Tokens

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--bg-canvas` | `#F8FAFC` | `#020617` | Page background |
| `--bg-surface` | `#FFFFFF` | `#0F172A` | Cards, panels, tables |
| `--bg-subtle` | `#F1F5F9` | `#1E293B` | Hover states, table headers |
| `--brand-navy` | `#0F172A` | `#F8FAFC` | Primary headings, top nav contrast |
| `--brand-blue` | `#2563EB` | `#3B82F6` | Primary CTAs, active nav, focus rings |
| `--brand-blue-hover` | `#1D4ED8` | `#2563EB` | Button hover / secondary accent |
| `--accent-teal` | `#14B8A6` | `#2DD4BF` | AI intelligence badges, highlights |
| `--status-success` | `#16A34A` | `#22C55E` | Eligible, awarded, verified |
| `--status-warning` | `#F59E0B` | `#FBBF24` | Closing soon, partial evidence, corrigendum |
| `--status-error` | `#DC2626` | `#EF4444` | Ineligible, failed check, expired |

---

## 3. Typography & Data Formatting
- **Font Family:** `Inter` (loaded via `next/font/google`) for UI & headings; `JetBrains Mono` / `tabular-nums` utility (`font-variant-numeric: tabular-nums`) for tender reference IDs, INR currency values, BOQ rates, and dates.
- **Indian Currency Formatting:** Explicit `₹` formatting with Indian numbering system (`en-IN`, Lakhs/Crores helpers) alongside exact full numeric figures on hover/detail.
- **Explicit Source vs AI Labeling:**
  - Official Data Badge: Slate/Navy outline (`Official Source` / `Self-Declared`)
  - AI Analysis Badge: Teal outline (`AI-Generated — Verify Against Official NIT`)
  - Demo Record Badge: Amber outline (`DEMONSTRATION DATA`)

---

## 4. Layout & Component Architecture (`packages/ui` & `apps/web`)
- **Public Shell:** Sticky responsive navbar, intelligent search bar, clean multi-column footer with legal & official disclaimer.
- **App Workspace Shell:** Collapsible left sidebar (grouped by Discover, Bid Execution, Intelligence, Network, Organization, Admin), top command bar (`Ctrl/Cmd + K` Command Palette, Global Search, Notification bell, Theme toggle, Organization switcher, Profile menu), breadcrumb trail.
- **Core Patterns:**
  - TanStack Table with sorting, column visibility, pagination, and CSV export.
  - Kanban Board with accessible keyboard + drag-and-drop stage transitions.
  - Skeleton loaders, explicit empty states with primary action, inline error states with retry, confirmation dialogs for destructive actions, toast feedback (`sonner`).
- **Accessibility (WCAG 2.2 AA):** Semantic landmarks (`main`, `nav`, `aside`), visible focus indicators (`2px` `#2563EB`), minimum `4.5:1` text contrast, `prefers-reduced-motion` support on Framer Motion transitions.
