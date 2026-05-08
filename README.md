# Business Case Studio - an AI Agent Economics Lab

A business case studio for AI agents. Model the end-to-end economics of replacing or augmenting a process with LLM-powered agents — baseline cost, token economics, build cost, and ROI — across one or many use cases in a single scenario.

## What it does

- **Portfolio view** (`/`) — cross-use-case rollup of annual baseline cost, AI cost, savings, and weighted payback.
- **Use case workspace** (`/case/:caseId`) — tabbed editor for a single use case with **Baseline**, **Agents**, **Build**, and **Results** tabs.
  - **Baseline**: cases/day, working days, minutes/case, FTE hourly cost.
  - **Agents**: stack one or more agents per use case with full token-economics config (prompts, RAG, tools, memory, caching, modalities for realtime voice, native-reasoning effort budgets).
  - **Build**: assessment, development, integration, testing, platform setup, change management, annual maintenance, plus reusable assets that discount the build cost when shared across cases.
  - **Results**: per-case savings %, payback in months, amortized build over a configurable horizon.
- **Token Economics Studio** (`/studio`) — a single-agent sandbox to explore token cost drivers in isolation.

## Tech stack

- [TanStack Start](https://tanstack.com/start) on Vite 7, React 19, TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/) (Radix primitives, Lucide icons)
- [Recharts](https://recharts.org/) for visualizations
- [Zod](https://zod.dev/) + [react-hook-form](https://react-hook-form.com/) for forms
- Cloudflare Workers deployment via [`@cloudflare/vite-plugin`](https://github.com/cloudflare/workers-sdk) and [Wrangler](https://developers.cloudflare.com/workers/wrangler/)
- [Bun](https://bun.sh/) as the package manager (a `package-lock.json` is also kept in tree)

## Getting started

```bash
bun install
bun run dev
```

The dev server runs at [http://localhost:3000](http://localhost:3000) by default.

### Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start the Vite dev server. |
| `bun run build` | Production build. |
| `bun run build:dev` | Development-mode build (sourcemaps, no minify). |
| `bun run preview` | Preview the production build locally. |
| `bun run lint` | Run ESLint over the workspace. |
| `bun run format` | Format with Prettier. |

## Project layout

```
src/
  routes/                     TanStack Router file routes
    __root.tsx                Shell, sidebar, FX control, providers
    index.tsx                 Portfolio rollup
    case.$caseId.tsx          Use-case editor (Baseline / Agents / Build / Results)
    studio.tsx                Standalone token-economics studio
  components/
    agent-studio.tsx          Single-agent token-cost playground
    agent-canvas.tsx          Canvas-based agent visualization
    node-editor.tsx           Node editor for agent graphs
    cost-dashboard.tsx        Cost breakdown charts
    baseline-tab.tsx
    agents-tab.tsx
    build-tab.tsx
    results-tab.tsx
    app-sidebar.tsx
    ui/                       shadcn/ui primitives
  lib/
    agent-types.ts            Model catalog + per-agent cost compute
    business-case.ts          Use case + portfolio model and rollups
    utils.ts
  state/
    business-case-context.tsx React context with the full scenario state
  hooks/
  styles.css
```

## Pricing and model catalog

Model pricing lives in [src/lib/agent-types.ts](src/lib/agent-types.ts) under the `MODELS` constant — USD per 1M tokens, with separate cached-input rates, optional thinking-token rates and reasoning-effort budgets for native-reasoning models, and modality rates for realtime voice. Update this table when provider pricing changes; the FX rate (USD → EUR) is a runtime control in the app header.

## Deployment

The repo is wired for Cloudflare Workers via [wrangler.jsonc](wrangler.jsonc):

```bash
bun run build
bunx wrangler deploy
```
