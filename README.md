# Footprint Mappa — OCF Report Builder

A web application that generates branded PDF reports for Organisational Carbon Footprint (OCF) assessments, built for the **Mappa – Programa Investigo** technical challenge.

## Stack

- **Framework:** Next.js 16.2.7 (App Router)
- **UI:** React 19 + Tailwind CSS v4 + shadcn/ui
- **Charts:** Recharts (preview) + inline SVG (PDF)
- **State:** Zustand
- **Validation:** Zod
- **CSV:** PapaParse
- **PDF:** Puppeteer-core + chrome-launcher

## Rationale

### Path chosen: A — Foundation

I chose **Path A** because the core value proposition of the product is "upload data → get a correct, well-formatted PDF report." Before adding customization (Path B) or AI features (Path C), that core loop must be solid.

The app supports the **OCF domain** (Organisational Carbon Footprint) following ISO 14064-1 / GHG Protocol. The sample CSV is parsed, validated with Zod, aggregated by entity and scope, and rendered into a multi-section PDF with inline charts, tables, and narrative text.

### What I would do with more time

- **PCF support** — Add a parallel flow for Product Carbon Footprint (ISO 14067)
- **Year-over-year comparison** — Let users upload a second CSV for the previous year to enable trend charts
- **Branding customisation** — Let users configure client logos, accent colours, and section visibility
- **Real AI integration** — Connect the insights generator to a real LLM (e.g. Claude API) instead of the template fallback
- **Persistent storage** — Save reports with a database so users can revisit past exports
- **Tests** — Add unit tests for the calculator and integration tests for the API routes

### Time invested

Approximately **12–14 hours** spread over a week:
- 4h initial scaffolding and CSV pipeline
- 3h dashboard preview with Recharts
- 3h print report layout and CSS
- 2h PDF export with Puppeteer + SVG charts
- 1h AI insights template + polish
- 1h bug fixing and README

### How I used AI

I built this project using **OpenCode** (an interactive CLI coding agent) paired with **DeepSeek V4 Flash Free** as the underlying model. The workflow was conversational:

- I described what I wanted to build (OCF report generator, Path A)
- The AI generated code, which I reviewed and iterated on
- I directed the AI to fix specific bugs, refactor, and improve the UI
- The AI helped with boilerplate (shadcn components, API routes, types)
- I made all architectural decisions (stack, libraries, data model, component structure)
- I reviewed every line of generated code before accepting it

The AI accelerated repetitive tasks like writing CSS, SVG chart generators, and API route boilerplate. The critical thinking — scoping, error handling, UX decisions — was mine.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Upload the sample OCF CSV from `Sharepoint/03 Carbon Footprint sample data/sample_ocf_iso_14064.csv` to generate a report.

## Project Structure

```
src/
  app/
    page.tsx              # Upload page
    report/page.tsx       # Dashboard preview with charts
    report/print/page.tsx # Printable report layout
    api/
      upload/route.ts     # CSV parse → validate → aggregate
      generate-ai/route.ts# Template-based AI insights (fallback)
      export-pdf/route.ts # Puppeteer HTML → PDF
  components/ui/          # shadcn components
  lib/
    ocf/calculator.ts     # OCF data aggregation logic
    store.ts              # Zustand state
  types/ocf.ts            # Zod schemas + TypeScript types
```

## Build / Reuse / Buy Decision — PDF Generation

| Approach | Options | Verdict |
|----------|---------|---------|
| Build | PDFKit, jsPDF | Rejected — too low-level, no CSS support |
| **Reuse** | **Puppeteer / Playwright** | **Chosen** — open-source, CSS-native, pixel-perfect |
| Buy | DocRocket, APITemplate.io | Rejected — ongoing cost, vendor lock-in |

**Why Puppeteer:** It reuses the same HTML+CSS from the print page, guarantees pixel fidelity, and requires zero external API keys. `chrome-launcher` handles Chrome discovery automatically.

## Build

```bash
npm run build
npm run lint
```

## Deliverables

- GitHub repository (this)
- README with rationale (this file)
- Build/Reuse/Buy research (included above)
- Live demo
