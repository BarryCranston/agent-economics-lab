export type ModelId =
  | "gpt-5.5-pro"
  | "gpt-5.5"
  | "gpt-5.4"
  | "gpt-4.1-nano"
  | "gpt-realtime-1.5"
  | "claude-opus-4-6"
  | "claude-sonnet-4-6"
  | "claude-haiku-4-5"
  | "gemini-2.5-pro"
  | "gemini-2.5-flash";

export interface ModelPricing {
  id: ModelId;
  label: string;
  provider: "OpenAI" | "Anthropic" | "Google";
  /** USD per 1M tokens */
  input: number;
  output: number;
  cachedInput?: number;
}

// Pricing reference: April 2026 published rates (USD per 1M tokens)
export const MODELS: ModelPricing[] = [
  { id: "gpt-5.5-pro",     label: "GPT-5.5 Pro",       provider: "OpenAI",    input: 30.00, output: 180.00, cachedInput: 3.00 },
  { id: "gpt-5.5",         label: "GPT-5.5",           provider: "OpenAI",    input: 5.00,  output: 30.00,  cachedInput: 0.50 },
  { id: "gpt-5.4",         label: "GPT-5.4",           provider: "OpenAI",    input: 1.50,  output: 8.00,   cachedInput: 0.15 },
  { id: "gpt-4.1-nano",    label: "GPT-4.1 nano",      provider: "OpenAI",    input: 0.10,  output: 0.40,   cachedInput: 0.025 },
  { id: "gpt-realtime-1.5",    label: "GPT Realtime 1.5 (audio)",      provider: "OpenAI", input: 32.00, output: 64.00,  cachedInput: 0.40 },
  { id: "claude-opus-4-6", label: "Claude Opus 4.6",   provider: "Anthropic", input: 15.00, output: 75.00,  cachedInput: 1.50 },
  { id: "claude-sonnet-4-6",label:"Claude Sonnet 4.6", provider: "Anthropic", input: 3.00,  output: 15.00,  cachedInput: 0.30 },
  { id: "claude-haiku-4-5",label: "Claude Haiku 4.5",  provider: "Anthropic", input: 1.00,  output: 5.00,   cachedInput: 0.10 },
  { id: "gemini-2.5-pro",  label: "Gemini 2.5 Pro",    provider: "Google",    input: 1.25,  output: 10.00,  cachedInput: 0.31 },
  { id: "gemini-2.5-flash",label: "Gemini 2.5 Flash",  provider: "Google",    input: 0.075, output: 0.30,   cachedInput: 0.019 },
];

export interface AgentConfig {
  name: string;
  model: ModelId;

  // Per task
  systemPromptTokens: number;     // input
  userInputTokens: number;        // input
  outputTokens: number;           // output per LLM call

  // Multi-step reasoning
  reasoningSteps: number;         // # LLM calls per task
  reflectionLoops: number;        // extra refinement passes

  // Tools
  toolCallsPerTask: number;
  avgToolResponseTokens: number;

  // RAG / retrieval
  ragEnabled: boolean;
  ragChunks: number;
  ragChunkTokens: number;
  embeddingTokensPerTask: number; // input embeddings
  embeddingPricePerM: number;     // USD per 1M

  // Memory
  memoryEnabled: boolean;
  memoryContextTokens: number;

  // Caching (cross-task warm cache probability for the cold first call)
  cacheHitRate: number;           // 0..1

  // Reasoning architecture
  reflectionMode?: ReflectionMode;     // default 'end_only'
  accumulatingContext?: boolean;       // stateful reasoning trace, default true
  toolUsePattern?: ToolUsePattern;     // default 'sequential'

  // Optional volume-driven cache warming (only affects per-year/per-month aggregates)
  volumeCachingEnabled?: boolean;      // default false

  // Volume
  tasksPerDay: number;
  daysPerMonth: number;
}

export type ReflectionMode = "per_step" | "end_only" | "parallel";
export type ToolUsePattern = "sequential" | "parallel";

export const DEFAULT_AGENT: AgentConfig = {
  name: "Support Agent",
  model: "gpt-5.5",
  systemPromptTokens: 800,
  userInputTokens: 350,
  outputTokens: 500,
  reasoningSteps: 2,
  reflectionLoops: 1,
  toolCallsPerTask: 3,
  avgToolResponseTokens: 400,
  ragEnabled: true,
  ragChunks: 5,
  ragChunkTokens: 350,
  embeddingTokensPerTask: 350,
  embeddingPricePerM: 0.10,
  memoryEnabled: true,
  memoryContextTokens: 600,
  cacheHitRate: 0.35,
  reflectionMode: "end_only",
  accumulatingContext: true,
  toolUsePattern: "sequential",
  volumeCachingEnabled: false,
  tasksPerDay: 1200,
  daysPerMonth: 30,
};

export interface CostBreakdown {
  // Token totals
  llmInputTokens: number;          // total input tokens billed (fresh + cached)
  llmOutputTokens: number;
  cachedInputTokens: number;       // intra + cross-task
  freshInputTokens: number;
  intraCachedTokens: number;
  crossTaskCachedTokens: number;
  embeddingTokens: number;

  // Cost components
  llmInputCost: number;
  llmOutputCost: number;
  cachedInputCost: number;
  embeddingCost: number;

  // Aggregates
  perTask: number;
  perDay: number;
  perMonth: number;
  perYear: number;                 // honors volume-caching curve when enabled

  // Intermediates (debug/results)
  totalCalls: number;
  inputPerCall: number;            // average per-call input (post accumulation)
  toolInclusionFactor: number;
  effectiveCacheRate: number;      // rate actually applied to call 1
  monthlyPerTask?: number[];       // length 12 when volumeCachingEnabled, else undefined

  components: { label: string; cost: number; color: string }[];
}

// ─── Reflection / call-count model ───────────────────────────────────────────
function computeTotalCalls(steps: number, loops: number, mode: ReflectionMode): number {
  const s = Math.max(1, steps);
  const l = Math.max(0, loops);
  switch (mode) {
    case "per_step":
      return s * (1 + l);
    case "parallel":
      return s + Math.min(1, l);
    case "end_only":
    default:
      return s + l;
  }
}

// ─── Tool inclusion factor ──────────────────────────────────────────────────
function computeToolInclusionFactor(toolCalls: number, pattern: ToolUsePattern): number {
  if (toolCalls <= 0) return 0;
  if (pattern === "parallel") return 0.6;
  // sequential: average inclusion as responses accumulate per tool
  return toolCalls > 1 ? (toolCalls - 1) / (2 * toolCalls) : 0;
}

// ─── Volume warming curve ───────────────────────────────────────────────────
export function effectiveCacheHitRate(baseRate: number, tasksPerDay: number): number {
  const maxRate = 0.95;
  const base = Math.min(Math.max(baseRate, 0), 1);
  if (tasksPerDay <= 0) return base;
  const warming = 1 - Math.exp(-tasksPerDay / 200);
  return base + (Math.max(maxRate - base, 0)) * warming;
}

// ─── Core per-task cost at a specific effective cache rate ──────────────────
interface PerTaskBreakdown {
  perTask: number;
  llmInputCost: number;
  cachedInputCost: number;
  llmOutputCost: number;
  llmInputTokens: number;
  llmOutputTokens: number;
  intraCachedTokens: number;
  crossTaskCachedTokens: number;
  freshInputTokens: number;
  inputPerCall: number;
  totalCalls: number;
  toolInclusionFactor: number;
}

function computePerTask(cfg: AgentConfig, effectiveRate: number): PerTaskBreakdown {
  const model = MODELS.find(m => m.id === cfg.model)!;
  const cachedPrice = model.cachedInput ?? model.input;

  const reflectionMode: ReflectionMode = cfg.reflectionMode ?? "end_only";
  const toolUsePattern: ToolUsePattern = cfg.toolUsePattern ?? "sequential";
  const accumulating = cfg.accumulatingContext ?? true;

  const totalCalls = computeTotalCalls(cfg.reasoningSteps, cfg.reflectionLoops, reflectionMode);

  const ragTokens = cfg.ragEnabled ? cfg.ragChunks * cfg.ragChunkTokens : 0;
  const memTokens = cfg.memoryEnabled ? cfg.memoryContextTokens : 0;
  const baseContext = cfg.systemPromptTokens + cfg.userInputTokens + ragTokens + memTokens;

  const toolInclusionFactor = computeToolInclusionFactor(cfg.toolCallsPerTask, toolUsePattern);
  const toolContextAdjusted = cfg.toolCallsPerTask * cfg.avgToolResponseTokens * toolInclusionFactor;

  // Accumulating reasoning trace: avg extra context = output × (N-1)/2
  const avgAccumulated = accumulating && totalCalls > 1
    ? cfg.outputTokens * (totalCalls - 1) / 2
    : 0;

  const inputPerCall = baseContext + toolContextAdjusted + avgAccumulated;
  const llmInputTokens = inputPerCall * totalCalls;
  const llmOutputTokens = cfg.outputTokens * totalCalls;

  // Intra-task caching: system prompt is identical on calls 2..N → always cached
  const intraCachedTokens = cfg.systemPromptTokens * Math.max(0, totalCalls - 1);

  // Cross-task caching: only call 1 may be cold; user-config rate applies to its full input
  const rate = Math.min(Math.max(effectiveRate, 0), 1);
  const crossTaskCachedTokens = inputPerCall * rate;

  const freshInputTokens = Math.max(0, llmInputTokens - intraCachedTokens - crossTaskCachedTokens);
  const cachedTotal = intraCachedTokens + crossTaskCachedTokens;

  const llmInputCost = (freshInputTokens / 1_000_000) * model.input;
  const cachedInputCost = (cachedTotal / 1_000_000) * cachedPrice;
  const llmOutputCost = (llmOutputTokens / 1_000_000) * model.output;
  const perTask = llmInputCost + cachedInputCost + llmOutputCost;

  return {
    perTask, llmInputCost, cachedInputCost, llmOutputCost,
    llmInputTokens, llmOutputTokens,
    intraCachedTokens, crossTaskCachedTokens, freshInputTokens,
    inputPerCall, totalCalls, toolInclusionFactor,
  };
}

export function computeCost(cfg: AgentConfig): CostBreakdown {
  return computeCostBreakdown(cfg);
}

export function computeCostBreakdown(cfg: AgentConfig): CostBreakdown {
  const baseRate = Math.min(Math.max(cfg.cacheHitRate, 0), 1);

  // Use the configured (cold) rate for the headline per-task figure; volume curve only
  // smooths the per-year aggregate so the per-task editor stays predictable.
  const headline = computePerTask(cfg, baseRate);

  let perYear: number;
  let monthlyPerTask: number[] | undefined;

  if (cfg.volumeCachingEnabled) {
    monthlyPerTask = [];
    let yearSum = 0;
    const tasksPerMonth = cfg.tasksPerDay * cfg.daysPerMonth;
    for (let m = 0; m < 12; m++) {
      // Linear volume ramp: month 1 starts at 30% of steady-state, hits 100% by month 8
      const rampPct = Math.min(1, 0.3 + 0.7 * (m / 7));
      const monthlyDailyVolume = cfg.tasksPerDay * rampPct;
      const eff = effectiveCacheHitRate(baseRate, monthlyDailyVolume);
      const m_ = computePerTask(cfg, eff);
      monthlyPerTask.push(m_.perTask);
      yearSum += m_.perTask * tasksPerMonth * rampPct;
    }
    perYear = yearSum;
  } else {
    perYear = headline.perTask * cfg.tasksPerDay * 365;
  }

  const perDay = headline.perTask * cfg.tasksPerDay;
  const perMonth = perDay * cfg.daysPerMonth;

  const components = [
    { label: "Input (fresh)",  cost: headline.llmInputCost,    color: "var(--cyan)" },
    { label: "Input (cached)", cost: headline.cachedInputCost, color: "var(--emerald)" },
    { label: "Output",         cost: headline.llmOutputCost,   color: "var(--amber)" },
  ];

  return {
    llmInputTokens: headline.llmInputTokens,
    llmOutputTokens: headline.llmOutputTokens,
    cachedInputTokens: headline.intraCachedTokens + headline.crossTaskCachedTokens,
    freshInputTokens: headline.freshInputTokens,
    intraCachedTokens: headline.intraCachedTokens,
    crossTaskCachedTokens: headline.crossTaskCachedTokens,
    embeddingTokens: 0,
    llmInputCost: headline.llmInputCost,
    llmOutputCost: headline.llmOutputCost,
    cachedInputCost: headline.cachedInputCost,
    embeddingCost: 0,
    perTask: headline.perTask,
    perDay,
    perMonth,
    perYear,
    totalCalls: headline.totalCalls,
    inputPerCall: headline.inputPerCall,
    toolInclusionFactor: headline.toolInclusionFactor,
    effectiveCacheRate: baseRate,
    monthlyPerTask,
    components,
  };
}

export function fmtUSD(n: number): string {
  if (n === 0) return "$0.00";
  if (n < 0.01) return `$${n.toFixed(5)}`;
  if (n < 1) return `$${n.toFixed(4)}`;
  if (n < 1000) return `$${n.toFixed(2)}`;
  if (n < 1_000_000) return `$${(n / 1000).toFixed(2)}K`;
  return `$${(n / 1_000_000).toFixed(2)}M`;
}

export function fmtTokens(n: number): string {
  if (n < 1000) return n.toFixed(0);
  if (n < 1_000_000) return `${(n / 1000).toFixed(1)}K`;
  if (n < 1_000_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  return `${(n / 1_000_000_000).toFixed(2)}B`;
}
