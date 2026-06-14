# Build / Reuse / Buy — Technology Decisions

This document analyses the key technology choices made in the Footprint Mappa OCF Report Builder, following the **build / reuse / buy** framework. Each decision is evaluated on cost, control, maintenance effort, and fit for purpose.

---

## 1. PDF Generation

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | PDFKit, jsPDF, react-pdf | Puppeteer, Playwright | DocRocket, APITemplate.io, PDF.co |
| **Cost** | Free (open-source) | Free (open-source) | €50–500/mo |
| **CSS Support** | None / manual layout | Full (HTML→PDF) | Full (HTML→PDF) |
| **Setup Effort** | High (recreate every layout) | Medium (browser dependency) | Low (API key) |
| **Vendor Lock-in** | None | None (Chromium) | High |
| **PDF Quality** | Manual, error-prone | Pixel-perfect (same as browser) | Good |

### Decision: **Reuse — Puppeteer + chrome-launcher**

**Why:** The app already has a print-ready HTML report (`/report/print`). Puppeteer converts that exact HTML+CSS into a PDF with zero additional layout work. `chrome-launcher` auto-discovers Chrome, so it works out of the box on any machine without manual browser setup.

**Trade-off acknowledged:** Requires Chromium to be present (downloaded on first run by `chrome-launcher`). Adds ~200–300ms cold start time. For a report builder where users expect to wait a few seconds for PDF generation, this is acceptable.

**Alternatives considered:**
- *PDFKit/jsPDF* (Build) — Would require re-implementing every table, chart, and text block programmatically. No CSS, no responsive layout. Rejected.
- *react-pdf* (Reuse) — React-native style PDF components. Promising but still limited for complex tables and charts. Would duplicate layout logic.
- *DocRocket* (Buy) — Excellent API, but introduces recurring cost and dependency on a third party whose pricing may change.

---

## 2. UI Component Library

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | Custom components | shadcn/ui, Radix, Headless UI | MUI Pro, Chakra Pro, Ant Design Pro |
| **Cost** | Free | Free (MIT) | $100–500/yr |
| **Customisation** | Total | Full (copy-paste, own CSS) | Themed but limited |
| **Accessibility** | Manual effort | Built-in (Radix primitives) | Built-in |
| **Bundle Size** | Minimal | Only used components | Full library |

### Decision: **Reuse — shadcn/ui (Radix primitives + Tailwind)**

**Why:** shadcn/ui is not a traditional library — it copies component source code into the project. This means:
- **Full control**: every component is a local file you can modify
- **No lock-in**: no npm dependency at runtime
- **Accessibility**: built on Radix UI primitives (keyboard navigation, screen readers, focus management)
- **Consistent design**: follows shadcn design system with Tailwind CSS variables

For a Path A project where UI polish matters but customisation isn't the goal, this is the optimal balance.

---

## 3. State Management

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | useReducer + Context | Zustand, Jotai, Valtio, Redux | Xano, Firebase, Supabase (real-time) |
| **Cost** | Free | Free | Free tier → paid |
| **Boilerplate** | Medium | Minimal (no providers, no actions) | N/A |
| **Persistence** | Manual | Optional middleware | Built-in |
| **Bundle Size** | Minimal | ~1 KB (Zustand) | Heavy |

### Decision: **Reuse — Zustand**

**Why:** Zustand is the lightest, simplest state manager for this use case:
- No providers, no context wrappers — just a hook
- ~1 KB gzipped
- Works perfectly for a single-page report flow (upload → preview → print)
- TypeScript-first
- Easy to add persistence middleware later if needed

---

## 4. Charting

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | Custom SVG/Canvas | Recharts, Chart.js, D3.js, Nivo | Highcharts, amCharts, FusionCharts |
| **Cost** | Free | Free | $100–500/yr (commercial license) |
| **Interactivity** | Manual | Built-in (tooltips, legends) | Built-in |
| **PDF Support** | Full control | SVG-based (exportable) | Limited |
| **Learning Curve** | High (D3) | Low (React declarative) | Medium |

### Decision: **Reuse + Build hybrid — Recharts (preview) + custom SVG (PDF)**

**Why two approaches?**
- **Recharts for the browser preview** — declarative, interactive (tooltips, legends), reactive (ResponsiveContainer), minimal code
- **Custom SVG for the PDF** — Puppeteer renders the PDF from HTML. Recharts components don't survive the static HTML→PDF pipeline (they need React runtime). Instead, the PDF route generates raw SVG strings (donut, bar, year-over-year charts) directly in the HTML template.

This hybrid approach gives the best of both: rich interactivity in the browser, pixel-perfect charts in the PDF.

---

## 5. CSV Parsing

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | Manual string split | PapaParse, csv-parse | CSVBox, Flatfile |
| **Cost** | Free | Free | Paid tiers |
| **Edge Cases** | High (quotes, escaping, encoding) | Handled | Handled |
| **Bundle Size** | Minimal | ~15 KB | Heavy |

### Decision: **Reuse — PapaParse**

**Why:** CSV parsing looks simple but is notoriously full of edge cases (quoted fields, escaped commas, BOM headers, encoding detection, empty lines). PapaParse handles all of this and is the de facto standard in the JavaScript ecosystem.

---

## 6. Data Validation

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | Manual if/else checks | Zod, Yup, Joi | N/A |
| **Cost** | Free | Free | N/A |
| **TypeScript Integration** | Manual | Automatic type inference | N/A |
| **Error Messages** | Custom | Built-in, readable | N/A |

### Decision: **Reuse — Zod**

**Why:** Zod validates the CSV structure at runtime while inferring TypeScript types automatically — no duplicated type definitions. The `passthrough()` option allows dynamic scope columns while still enforcing required fields (`entity`, `total_emissions`, etc.).

---

## 7. AI Insights

| Dimension | Build | Reuse | Buy |
|-----------|-------|-------|-----|
| **Options** | Template-based | Open-source LLM (self-hosted) | Claude API, OpenAI API |
| **Cost** | Free | Server cost | ~€20/mo API credits |
| **Control** | Total | Good | Limited to prompt |
| **Quality** | Basic, deterministic | Good | Excellent, varied |
| **Setup** | None | Requires infrastructure | API key only |

### Decision: **Build (template-based fallback)**

**Why:** For Path A, the generated insights are informative but don't require the nuance of a real LLM. The template engine reads the calculated data (percentages, top entities, categories) and produces grammatically correct paragraphs.

**If I had more time / Path C:** Replace the template with a real LLM call (Claude API preferred per the FAQ). The architecture supports this — `generate-ai/route.ts` is already a separate endpoint. Swapping `buildFallback()` for `fetch('https://api.anthropic.com/v1/...')` would take ~30 minutes.

---

## Summary

| Layer | Decision | Category |
|-------|----------|----------|
| PDF Generation | Puppeteer + chrome-launcher | **Reuse** |
| UI Components | shadcn/ui (Radix + Tailwind) | **Reuse** |
| State Management | Zustand | **Reuse** |
| Charts (preview) | Recharts | **Reuse** |
| Charts (PDF) | Custom SVG | **Build** |
| CSV Parsing | PapaParse | **Reuse** |
| Validation | Zod | **Reuse** |
| AI Insights | Template-based | **Build** |
| Hosting | Vercel (free plan) | **Reuse** |
| Backend Logic | Next.js API Routes | **Build** |

**No "Buy" decisions were made** — every dependency is open-source (MIT license) with zero recurring cost. This is intentional for a prototype / technical challenge where proving the concept matters more than production SLAs.
