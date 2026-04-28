
# Business Case View

Introduce a new top-level concept: **Business Case = portfolio of Use Cases**. Each Use Case bundles four perspectives — Baseline (no-AI cost), Agents (one or more agents using the existing Token Economics Studio), Build (one-off + maintenance), and Results (ROI). The current studio remains intact and becomes the editor for an individual agent inside a Use Case.

## Information architecture

```text
Business Case (single workspace, persisted to localStorage)
└── Use Cases[]                      <- sidebar list, add / duplicate / delete
    ├── meta: name, kind (Voice/Chat/Backoffice/…), description, status
    ├── baseline { casesPerDay, workingDays, minutesPerCase, fteHourlyCost €}
    ├── agents[] { ...AgentConfig (existing) }      <- multi-agent
    ├── build    { assessment, development, integration, testing,
    │              platformSetup, changeMgmt, annualMaintenance €,
    │              reuseAssets[] (toggleable, each with builtCost & reuseValue) }
    └── results  { amortizationYears, fxUsdToEur }
```

Single source of truth: a `BusinessCase` object in React state, persisted to `localStorage`. No backend.

## Routes

```text
src/routes/
  __root.tsx            (adds SidebarProvider + AppSidebar shell)
  index.tsx             -> /            Portfolio overview (rollup table + KPIs)
  case.$caseId.tsx      -> /case/:id    Use Case detail with 4 tabs (default Baseline)
  studio.tsx            -> /studio      Standalone Token Economics Studio (current page, kept for power users)
```

The current `/` becomes the **Portfolio** page. The existing single-agent studio UI moves to `/studio` and is also reused inside the Agents tab of each Use Case.

## Sidebar

Left rail (`shadcn/ui` `Sidebar`, `collapsible="icon"`):
- Header: "Business Case" + scenario name (editable inline) + Scenario chip
- Group "Use Cases": one `SidebarMenuItem` per case, with kind icon + name; active state from `useRouterState`
- Footer actions: `+ New Use Case`, `Duplicate`, `Delete`, `Export JSON`, `Import JSON`
- Bottom links: `Portfolio` (/), `Studio` (/studio)

Top header keeps the existing `SidebarTrigger`, scenario name, and a global EUR/USD FX rate input.

## Use Case detail — four tabs

Implemented with `shadcn/ui` `Tabs`. Header shows name, kind badge, description, and an "AI: suggest token profile" stub button (no-op for now, just the chip).

### 1. Baseline (matches uploaded image #1)
Inputs: `casesPerDay`, `workingDaysPerYear`, `minutesPerCase`, `fteHourlyCost €/hr`.
Computed: `annualCases = casesPerDay × workingDays`, `baselineCostPerCase = (minutes/60) × fteHourly`, `annualBaselineCost = annualCases × baselineCostPerCase`.
Footer rows mirror the screenshot exactly.

### 2. Agents (Token Economics)
- Sub-list of agents inside the case. Each row: name, model, per-task cost, per-year cost. Buttons: add / duplicate / delete.
- Selecting an agent opens the existing `AgentCanvas` + `NodeEditor` + `CostDashboard` against that agent's config.
- "Agent cost per case" = sum of selected agents' per-task cost (in USD), converted to EUR via the global FX rate; shown alongside per-year volume (uses Baseline `annualCases`, NOT the agent's own `tasksPerDay × daysPerMonth`, which becomes view-only inside the studio when embedded).

### 3. Build cost (matches uploaded image #2)
Inputs (all €): Assessment & design, Development, Integration, Testing & calibration, Platform setup, Change management, Annual maintenance.
"Reuse from platform assets": list of toggleable assets `{ name, builtCost, reuseValuePerAgent }`. Default seed list: Claims core integration, Policy KB / RAG pipeline, Telephony & speech bridge (matching the screenshot).
Computed: `grossBuildCost = sum(one-offs)`, `platformReuseSavings = sum(reuseValuePerAgent for enabled assets)`, `netBuildCost = gross − savings`.

### 4. Results (Financial)
Inputs: `amortizationYears` (slider 1–7, default 3), global `fxUsdToEur` (in header).
Computed per year:
- `annualBaselineCost` (no-AI)
- `annualAgentCost = sum(agentPerTaskUSD × fx) × annualCases` + `annualMaintenance €`
- `amortizedBuild = netBuildCost / amortizationYears`
- `annualAiTotal = annualAgentCost + amortizedBuild`
- `annualSavings = annualBaselineCost − annualAiTotal`
- `savingsPct = annualSavings / annualBaselineCost`
- `paybackMonths = netBuildCost / max(0, (annualBaselineCost − annualAgentCost)) × 12`
View:
- KPI strip: Annual baseline · Annual AI total · Annual savings · Savings % · Payback (months)
- Per-case comparison bar: € baseline vs € AI (agent + amortized build per case)
- Multi-year cumulative cashflow line chart (years 0…amortization+2) using `recharts` (already in `ui/chart`)
- Sensitivity row: ±20% FX, ±20% volume → savings range

## Portfolio (`/`)

Rollup across all Use Cases:
- KPI cards: total annual baseline €, total annual AI €, total annual savings €, weighted payback months
- Table: name, kind, status, annual cases, baseline €, AI €, savings €, savings %, payback — each row links to `/case/$id`
- "Add Use Case" CTA

## Data & utilities

New file `src/lib/business-case.ts`:
- Types: `Baseline`, `BuildCost`, `ReuseAsset`, `UseCase`, `BusinessCase`
- `DEFAULT_USE_CASE` seeded with the screenshot values (FNOL Voice Intake)
- `computeBaseline(b)`, `computeBuild(b)`, `computeUseCase(uc, fx)`, `computePortfolio(bc)`
- `fmtEUR(n)` and `convertUsdToEur(usd, fx)` helpers (kept separate from existing `fmtUSD`)

State management: a single React context `BusinessCaseProvider` in `__root.tsx` that holds the `BusinessCase`, exposes `patch`, `addCase`, `removeCase`, `duplicateCase`, `updateCase(id, patch)`, `updateAgent(caseId, agentId, patch)`. Persists to `localStorage` under key `business-case:v1` with debounce.

## File plan

New:
- `src/lib/business-case.ts` — types, defaults, computations, formatting
- `src/state/business-case-context.tsx` — provider + hooks (`useBusinessCase`, `useUseCase(id)`)
- `src/components/app-sidebar.tsx` — sidebar with Use Case list + actions
- `src/components/use-case-header.tsx` — name, kind badge, description card
- `src/components/baseline-tab.tsx` — Baseline form + summary (image #1)
- `src/components/agents-tab.tsx` — agent list + embedded studio for selected agent
- `src/components/build-tab.tsx` — Build cost form + reuse assets (image #2)
- `src/components/results-tab.tsx` — KPI strip, comparison bars, cashflow chart
- `src/components/portfolio-overview.tsx` — rollup KPIs + table
- `src/routes/case.$caseId.tsx` — Use Case detail with tabs
- `src/routes/studio.tsx` — relocated standalone studio page

Modified:
- `src/routes/__root.tsx` — wrap in `SidebarProvider` + `BusinessCaseProvider`, render `AppSidebar`, add header with FX rate + scenario name
- `src/routes/index.tsx` — replaced with Portfolio overview (current studio code moves to `studio.tsx`)
- `src/components/cost-dashboard.tsx` — add optional prop `eurFx?: number` so it can also display EUR equivalents when embedded in a Use Case (USD remains primary in the studio itself)
- `src/lib/agent-types.ts` — add `id: string` and `name: string` are already present; add helper `convertUsdToEur`

Untouched: `agent-canvas.tsx`, `node-editor.tsx`, color tokens, existing pricing math.

## Visual / styling notes

- Reuse existing dark theme tokens; baseline/build/results inputs adopt the same `Card`/`Input`/`Label` patterns as the node editor for consistency.
- Currency inputs: € prefix on the left, unit suffix on the right, monospace numerals (matching screenshots).
- Tabs styled as the screenshots: underline active tab, muted inactive.
- Reuse-asset rows = checkbox + title + monospace meta line "Built €X · reuse value €Y/agent".

## Out of scope (explicit)

- No backend / Lovable Cloud — all state is local + JSON export/import.
- No automation-rate slider, no per-case handle-time reduction (per chosen Results model).
- "AI: suggest token profile" button is visual only; wiring an AI gateway call is a follow-up.
