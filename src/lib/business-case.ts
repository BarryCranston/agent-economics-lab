import {
  type AgentConfig,
  DEFAULT_AGENT,
  computeCost,
  type CostBreakdown,
} from "./agent-types";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type UseCaseKind = "Voice" | "Chat" | "Backoffice" | "Email" | "Other";
export type UseCaseStatus = "draft" | "modelled" | "approved";

export interface Baseline {
  casesPerDay: number;
  workingDaysPerYear: number;
  minutesPerCase: number;
  fteHourlyCost: number; // EUR / hr
}

export interface ReuseAsset {
  id: string;
  name: string;
  builtCost: number;          // EUR — informational
  reuseValuePerAgent: number; // EUR — discount when enabled
  enabled: boolean;
}

export interface BuildCost {
  assessment: number;       // EUR
  development: number;
  integration: number;
  testing: number;
  platformSetup: number;
  changeManagement: number;
  annualMaintenance: number; // EUR / yr
  reuseAssets: ReuseAsset[];
}

export interface AgentEntry extends AgentConfig {
  id: string;
  enabled: boolean;
}

export interface UseCase {
  id: string;
  name: string;
  kind: UseCaseKind;
  description: string;
  status: UseCaseStatus;
  baseline: Baseline;
  agents: AgentEntry[];
  build: BuildCost;
  amortizationYears: number;
}

export interface BusinessCase {
  scenarioName: string;
  fxUsdToEur: number;
  cases: UseCase[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Defaults
// ─────────────────────────────────────────────────────────────────────────────

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2, 10)}`;

export const DEFAULT_REUSE_ASSETS: Omit<ReuseAsset, "id">[] = [
  { name: "Claims core integration",   builtCost: 65000, reuseValuePerAgent: 18000, enabled: false },
  { name: "Policy KB / RAG pipeline",  builtCost: 42000, reuseValuePerAgent: 12000, enabled: false },
  { name: "Telephony & speech bridge", builtCost: 58000, reuseValuePerAgent: 22000, enabled: false },
];

export function makeReuseAssets(): ReuseAsset[] {
  return DEFAULT_REUSE_ASSETS.map(a => ({ ...a, id: uid() }));
}

export function makeAgent(overrides: Partial<AgentEntry> = {}): AgentEntry {
  return { ...DEFAULT_AGENT, ...overrides, id: uid(), enabled: true };
}

export function makeUseCase(overrides: Partial<UseCase> = {}): UseCase {
  return {
    id: uid(),
    name: "New Use Case",
    kind: "Voice",
    description: "Describe the business process this agent automates.",
    status: "draft",
    baseline: {
      casesPerDay: 200,
      workingDaysPerYear: 250,
      minutesPerCase: 8,
      fteHourlyCost: 38,
    },
    agents: [makeAgent({ name: "Primary agent" })],
    build: {
      assessment: 30000,
      development: 120000,
      integration: 60000,
      testing: 35000,
      platformSetup: 75000,
      changeManagement: 25000,
      annualMaintenance: 50000,
      reuseAssets: makeReuseAssets(),
    },
    amortizationYears: 3,
    ...overrides,
  };
}

export const DEFAULT_BUSINESS_CASE: BusinessCase = {
  scenarioName: "Base",
  fxUsdToEur: 0.93,
  cases: [
    makeUseCase({
      name: "FNOL Voice Intake",
      kind: "Voice",
      status: "modelled",
      description:
        "First-notice-of-loss voice agent. Greets policyholders calling to report a loss, captures structured incident data, classifies severity and routes complex cases to a human adjuster.",
      baseline: {
        casesPerDay: 420,
        workingDaysPerYear: 365,
        minutesPerCase: 11,
        fteHourlyCost: 38,
      },
      agents: [
        makeAgent({
          name: "Voice intake",
          model: "gpt-realtime-1.5",
          systemPromptTokens: 1200,
          userInputTokens: 600,
          outputTokens: 700,
          reasoningSteps: 1,
          reflectionLoops: 0,
          toolCallsPerTask: 4,
          avgToolResponseTokens: 350,
          tasksPerDay: 420,
          daysPerMonth: 30,
        }),
      ],
      build: {
        assessment: 38000,
        development: 145000,
        integration: 72000,
        testing: 48000,
        platformSetup: 95000,
        changeManagement: 36000,
        annualMaintenance: 62000,
        reuseAssets: makeReuseAssets(),
      },
      amortizationYears: 3,
    }),
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Computations
// ─────────────────────────────────────────────────────────────────────────────

export interface BaselineResult {
  annualCases: number;
  costPerCase: number;     // EUR
  annualCost: number;      // EUR
}

export function computeBaseline(b: Baseline): BaselineResult {
  const annualCases = b.casesPerDay * b.workingDaysPerYear;
  const costPerCase = (b.minutesPerCase / 60) * b.fteHourlyCost;
  return { annualCases, costPerCase, annualCost: annualCases * costPerCase };
}

export interface BuildResult {
  gross: number;
  reuseSavings: number;
  net: number;
}

export function computeBuild(b: BuildCost): BuildResult {
  const gross =
    b.assessment + b.development + b.integration + b.testing +
    b.platformSetup + b.changeManagement;
  const reuseSavings = b.reuseAssets
    .filter(a => a.enabled)
    .reduce((s, a) => s + a.reuseValuePerAgent, 0);
  return { gross, reuseSavings, net: Math.max(0, gross - reuseSavings) };
}

export interface AgentResult {
  id: string;
  name: string;
  cost: CostBreakdown;
  perTaskUsd: number;
  perTaskEur: number;
}

export interface UseCaseResult {
  baseline: BaselineResult;
  build: BuildResult;
  agents: AgentResult[];
  agentPerCaseEur: number;        // sum of enabled agents per task (EUR)
  annualAgentVariableEur: number; // agentPerCaseEur × annualCases
  annualMaintenanceEur: number;
  amortizedBuildEur: number;
  annualAiTotalEur: number;       // variable + maintenance + amortized build
  annualSavingsEur: number;       // baseline − annualAiTotal
  savingsPct: number;
  paybackMonths: number | null;   // null if no positive savings
  costPerCaseAi: number;          // AI total per case (EUR), incl amortized build
}

export function computeUseCase(uc: UseCase, fx: number): UseCaseResult {
  const baseline = computeBaseline(uc.baseline);
  const build = computeBuild(uc.build);

  const agents: AgentResult[] = uc.agents.map(a => {
    const cost = computeCost(a);
    return {
      id: a.id,
      name: a.name,
      cost,
      perTaskUsd: cost.perTask,
      perTaskEur: cost.perTask * fx,
    };
  });

  const enabledAgents = uc.agents
    .map((a, i) => ({ a, r: agents[i] }))
    .filter(x => x.a.enabled);

  const agentPerCaseEur = enabledAgents.reduce((s, x) => s + x.r.perTaskEur, 0);
  const annualAgentVariableEur = agentPerCaseEur * baseline.annualCases;
  const annualMaintenanceEur = uc.build.annualMaintenance;
  const amortizedBuildEur =
    uc.amortizationYears > 0 ? build.net / uc.amortizationYears : build.net;

  const annualAiTotalEur =
    annualAgentVariableEur + annualMaintenanceEur + amortizedBuildEur;
  const annualSavingsEur = baseline.annualCost - annualAiTotalEur;
  const savingsPct =
    baseline.annualCost > 0 ? annualSavingsEur / baseline.annualCost : 0;

  // Payback: years until cumulative savings (vs. running variable+maintenance) repay net build
  const annualVariableSavings =
    baseline.annualCost - annualAgentVariableEur - annualMaintenanceEur;
  const paybackMonths =
    annualVariableSavings > 0 ? (build.net / annualVariableSavings) * 12 : null;

  const costPerCaseAi =
    baseline.annualCases > 0 ? annualAiTotalEur / baseline.annualCases : 0;

  return {
    baseline, build, agents,
    agentPerCaseEur, annualAgentVariableEur,
    annualMaintenanceEur, amortizedBuildEur,
    annualAiTotalEur, annualSavingsEur, savingsPct,
    paybackMonths, costPerCaseAi,
  };
}

export interface PortfolioResult {
  totalAnnualBaseline: number;
  totalAnnualAi: number;
  totalAnnualSavings: number;
  weightedSavingsPct: number;
  totalNetBuild: number;
  weightedPaybackMonths: number | null;
  byCase: { id: string; name: string; result: UseCaseResult }[];
}

export function computePortfolio(bc: BusinessCase): PortfolioResult {
  const byCase = bc.cases.map(c => ({
    id: c.id,
    name: c.name,
    result: computeUseCase(c, bc.fxUsdToEur),
  }));
  const totalAnnualBaseline = byCase.reduce((s, x) => s + x.result.baseline.annualCost, 0);
  const totalAnnualAi = byCase.reduce((s, x) => s + x.result.annualAiTotalEur, 0);
  const totalAnnualSavings = totalAnnualBaseline - totalAnnualAi;
  const weightedSavingsPct =
    totalAnnualBaseline > 0 ? totalAnnualSavings / totalAnnualBaseline : 0;
  const totalNetBuild = byCase.reduce((s, x) => s + x.result.build.net, 0);
  const annualVarSavings = byCase.reduce(
    (s, x) =>
      s +
      (x.result.baseline.annualCost -
        x.result.annualAgentVariableEur -
        x.result.annualMaintenanceEur),
    0,
  );
  const weightedPaybackMonths =
    annualVarSavings > 0 ? (totalNetBuild / annualVarSavings) * 12 : null;
  return {
    totalAnnualBaseline, totalAnnualAi, totalAnnualSavings,
    weightedSavingsPct, totalNetBuild, weightedPaybackMonths, byCase,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Formatters
// ─────────────────────────────────────────────────────────────────────────────

export function fmtEUR(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs === 0) return "€0";
  if (abs < 1) return `${sign}€${abs.toFixed(4)}`;
  if (abs < 1000) return `${sign}€${abs.toFixed(2)}`;
  return `${sign}€${Math.round(abs).toLocaleString("en-US")}`;
}

export function fmtEURCompact(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs < 1000) return `${sign}€${abs.toFixed(0)}`;
  if (abs < 1_000_000) return `${sign}€${(abs / 1000).toFixed(1)}K`;
  return `${sign}€${(abs / 1_000_000).toFixed(2)}M`;
}

export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

export function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}
