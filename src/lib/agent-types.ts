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
  | "gemini-2.5-flash"
  // Native reasoning models
  | "o3"
  | "o4-mini"
  | "claude-opus-4-6-thinking"
  | "gemini-2.5-flash-thinking";

export type ModelType = "orchestrated" | "native_reasoning";

export interface ReasoningEffortBudgets {
  low: number;
  medium: number;
  high: number;
}

export interface ModalityPricing {
  /** USD per 1M audio input tokens (e.g. user voice). */
  audioInput: number;
  /** USD per 1M audio output tokens (e.g. assistant speech). */
  audioOutput: number;
  /** USD per 1M cached audio input tokens. */
  cachedAudioInput?: number;
}

export interface ModelPricing {
  id: ModelId;
  label: string;
  provider: "OpenAI" | "Anthropic" | "Google";
  modelType: ModelType;
  /** USD per 1M tokens — for multi-modal models this is the TEXT input rate. */
  input: number;
  /** USD per 1M tokens — for multi-modal models this is the TEXT output rate. */
  output: number;
  /** USD per 1M cached input tokens (text rate for multi-modal). */
  cachedInput?: number;
  /** Native reasoning only — USD per 1M thinking tokens */
  thinkingTokenPrice?: number;
  /** Native reasoning only — token budgets per effort level */
  reasoningEffortBudgets?: ReasoningEffortBudgets;
  /** Multi-modal models (e.g. realtime voice): per-modality rates layered on top of text. */
  modalities?: ModalityPricing;
}

// Pricing reference: April 2026 published rates (USD per 1M tokens)
export const MODELS: ModelPricing[] = [
  // ─── Orchestrated ────────────────────────────────────────────────────────
  { id: "gpt-5.5-pro",     label: "GPT-5.5 Pro",       provider: "OpenAI",    modelType: "orchestrated", input: 30.00, output: 180.00, cachedInput: 3.00 },
  { id: "gpt-5.5",         label: "GPT-5.5",           provider: "OpenAI",    modelType: "orchestrated", input: 5.00,  output: 30.00,  cachedInput: 0.50 },
  { id: "gpt-5.4",         label: "GPT-5.4",           provider: "OpenAI",    modelType: "orchestrated", input: 1.50,  output: 8.00,   cachedInput: 0.15 },
  { id: "gpt-4.1-nano",    label: "GPT-4.1 nano",      provider: "OpenAI",    modelType: "orchestrated", input: 0.10,  output: 0.40,   cachedInput: 0.025 },
  {
    id: "gpt-realtime-1.5", label: "GPT Realtime 1.5 (audio)", provider: "OpenAI", modelType: "orchestrated",
    // Text rates (system prompt, RAG, memory, tools, tool-call JSON output)
    input: 4.00, output: 16.00, cachedInput: 0.40,
    // Audio rates (user voice in, assistant voice out)
    modalities: { audioInput: 32.00, audioOutput: 64.00, cachedAudioInput: 0.40 },
  },
  { id: "claude-opus-4-6", label: "Claude Opus 4.6",   provider: "Anthropic", modelType: "orchestrated", input: 15.00, output: 75.00,  cachedInput: 1.50 },
  { id: "claude-sonnet-4-6",label:"Claude Sonnet 4.6", provider: "Anthropic", modelType: "orchestrated", input: 3.00,  output: 15.00,  cachedInput: 0.30 },
  { id: "claude-haiku-4-5",label: "Claude Haiku 4.5",  provider: "Anthropic", modelType: "orchestrated", input: 1.00,  output: 5.00,   cachedInput: 0.10 },
  { id: "gemini-2.5-pro",  label: "Gemini 2.5 Pro",    provider: "Google",    modelType: "orchestrated", input: 1.25,  output: 10.00,  cachedInput: 0.31 },
  { id: "gemini-2.5-flash",label: "Gemini 2.5 Flash",  provider: "Google",    modelType: "orchestrated", input: 0.075, output: 0.30,   cachedInput: 0.019 },

  // ─── Native reasoning ────────────────────────────────────────────────────
  {
    id: "o3", label: "o3", provider: "OpenAI", modelType: "native_reasoning",
    input: 10.00, output: 40.00, cachedInput: 2.50, thinkingTokenPrice: 10.00,
    reasoningEffortBudgets: { low: 2000, medium: 10000, high: 25000 },
  },
  {
    id: "o4-mini", label: "o4 mini", provider: "OpenAI", modelType: "native_reasoning",
    input: 1.10, output: 4.40, cachedInput: 0.275, thinkingTokenPrice: 1.10,
    reasoningEffortBudgets: { low: 1500, medium: 8000, high: 20000 },
  },
  {
    id: "claude-opus-4-6-thinking", label: "Claude Opus 4.6 (extended thinking)",
    provider: "Anthropic", modelType: "native_reasoning",
    input: 15.00, output: 75.00, cachedInput: 1.50, thinkingTokenPrice: 15.00,
    reasoningEffortBudgets: { low: 2000, medium: 8000, high: 20000 },
  },
  {
    id: "gemini-2.5-flash-thinking", label: "Gemini 2.5 Flash Thinking",
    provider: "Google", modelType: "native_reasoning",
    input: 0.075, output: 0.30, cachedInput: 0.019, thinkingTokenPrice: 3.50,
    reasoningEffortBudgets: { low: 1000, medium: 5000, high: 15000 },
  },
];

export type ReflectionMode = "per_step" | "end_only" | "parallel";
export type ToolUsePattern = "sequential" | "parallel";
export type ReasoningEffort = "low" | "medium" | "high";

export interface AgentConfig {
  name: string;
  model: ModelId;

  // Per task
  systemPromptTokens: number;     // input
  userInputTokens: number;        // input
  outputTokens: number;           // output per LLM call

  // Multi-step reasoning (orchestrated only)
  reasoningSteps: number;
  reflectionLoops: number;

  // Tools
  toolCallsPerTask: number;
  avgToolResponseTokens: number;
  /** Tool/function schemas sent on every LLM call (input). E.g. ~150 tokens × number of registered MCP/API tools. */
  toolSchemaTokens?: number;
  /** Tokens emitted by the model per tool call request (function name + JSON args). Counted as output. */
  toolCallRequestTokens?: number;

  // RAG / retrieval
  ragEnabled: boolean;
  ragChunks: number;
  ragChunkTokens: number;
  embeddingTokensPerTask: number;
  embeddingPricePerM: number;

  // Memory
  memoryEnabled: boolean;
  memoryContextTokens: number;

  // Caching
  cacheHitRate: number;           // 0..1, cross-task only

  // Reasoning architecture (orchestrated)
  reflectionMode?: ReflectionMode;     // default 'end_only'
  accumulatingContext?: boolean;       // default true
  toolUsePattern?: ToolUsePattern;     // default 'sequential'

  // Native reasoning controls
  reasoningEffort?: ReasoningEffort;   // default 'medium'
  thinkingTokenOverride?: number | null; // null/undefined = use effort budget

  // Optional volume-driven cache warming
  volumeCachingEnabled?: boolean;      // default false

  // Volume
  tasksPerDay: number;
  daysPerMonth: number;
}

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
  toolSchemaTokens: 600,        // ~4 tools × ~150 tokens of JSON schema
  toolCallRequestTokens: 50,    // function name + small JSON args block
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
  reasoningEffort: "medium",
  thinkingTokenOverride: null,
  volumeCachingEnabled: false,
  tasksPerDay: 1200,
  daysPerMonth: 30,
};

export interface CostBreakdown {
  // Token totals
  llmInputTokens: number;
  llmOutputTokens: number;
  cachedInputTokens: number;
  freshInputTokens: number;
  intraCachedTokens: number;
  crossTaskCachedTokens: number;
  thinkingTokens: number;          // 0 for orchestrated
  totalTokensPerTask: number;
  embeddingTokens: number;

  // Cost components
  llmInputCost: number;
  llmOutputCost: number;
  cachedInputCost: number;
  thinkingCost: number;            // 0 for orchestrated
  embeddingCost: number;

  // Aggregates
  perTask: number;
  perDay: number;
  perMonth: number;
  perYear: number;

  // Metadata
  modelType: ModelType;
  modelId: ModelId;
  reflectionMode?: ReflectionMode;     // orchestrated only
  reasoningEffort?: ReasoningEffort;   // native reasoning only

  // Intermediates
  totalCalls: number;
  inputPerCall: number;
  toolInclusionFactor: number;
  effectiveCacheRate: number;
  monthlyPerTask?: number[];

  // Multi-modal split (zero for text-only models)
  audioInputTokens: number;
  audioOutputTokens: number;
  textInputTokens: number;
  textOutputTokens: number;
  audioInputCost: number;
  audioOutputCost: number;
  textInputCost: number;
  textOutputCost: number;
  isMultiModal: boolean;

  components: { label: string; cost: number; color: string }[];
}

// ─── Reflection / call-count model ───────────────────────────────────────────
function computeReasoningCalls(steps: number, loops: number, mode: ReflectionMode): number {
  const s = Math.max(1, steps);
  const l = Math.max(0, loops);
  switch (mode) {
    case "per_step":  return s * (1 + l);
    case "parallel":  return s + Math.min(1, l);
    case "end_only":
    default:          return s + l;
  }
}

// ─── Tool-driven call additions ─────────────────────────────────────────────
// Sequential tool use: each tool call is its own LLM round-trip (invoke + observe).
// Parallel tool use: tools are batched into a single additional round-trip.
function computeToolCalls(toolCalls: number, pattern: ToolUsePattern): number {
  const t = Math.max(0, toolCalls);
  if (t === 0) return 0;
  return pattern === "parallel" ? 1 : t;
}

// ─── Tool inclusion factor (avg tool-response tokens visible per call) ──────
function computeToolInclusionFactor(toolCalls: number, pattern: ToolUsePattern): number {
  if (toolCalls <= 0) return 0;
  if (pattern === "parallel") return 0.6;
  // Sequential: kth call sees (k-1) prior tool responses → avg (N-1)/2 per call
  return toolCalls > 1 ? (toolCalls - 1) / 2 : 0;
}

// ─── Volume warming curve ───────────────────────────────────────────────────
export function effectiveCacheHitRate(baseRate: number, tasksPerDay: number): number {
  const maxRate = 0.95;
  const base = Math.min(Math.max(baseRate, 0), 1);
  if (tasksPerDay <= 0) return base;
  const warming = 1 - Math.exp(-tasksPerDay / 200);
  return base + Math.max(maxRate - base, 0) * warming;
}

// ─── Per-task cost interfaces ───────────────────────────────────────────────
interface PerTaskBreakdown {
  perTask: number;
  llmInputCost: number;
  cachedInputCost: number;
  llmOutputCost: number;
  thinkingCost: number;
  llmInputTokens: number;
  llmOutputTokens: number;
  intraCachedTokens: number;
  crossTaskCachedTokens: number;
  freshInputTokens: number;
  thinkingTokens: number;
  inputPerCall: number;
  totalCalls: number;
  toolInclusionFactor: number;
  // Multi-modal split (zero for text-only models)
  audioInputTokens: number;
  audioOutputTokens: number;
  textInputTokens: number;
  textOutputTokens: number;
  audioInputCost: number;
  audioOutputCost: number;
  textInputCost: number;
  textOutputCost: number;
}

// ─── Path A: orchestrated ───────────────────────────────────────────────────
function computePerTaskOrchestrated(cfg: AgentConfig, model: ModelPricing, effectiveRate: number): PerTaskBreakdown {
  const cachedPrice = model.cachedInput ?? model.input;

  const reflectionMode: ReflectionMode = cfg.reflectionMode ?? "end_only";
  const toolUsePattern: ToolUsePattern = cfg.toolUsePattern ?? "sequential";
  const accumulating = cfg.accumulatingContext ?? true;


  const reasoningCalls = computeReasoningCalls(cfg.reasoningSteps, cfg.reflectionLoops, reflectionMode);
  const toolCalls = computeToolCalls(cfg.toolCallsPerTask, toolUsePattern);
  const totalCalls = reasoningCalls + toolCalls;

  const ragTokens = cfg.ragEnabled ? cfg.ragChunks * cfg.ragChunkTokens : 0;
  const memTokens = cfg.memoryEnabled ? cfg.memoryContextTokens : 0;
  const toolSchemaTokens = cfg.toolCallsPerTask > 0 ? (cfg.toolSchemaTokens ?? 0) : 0;
  const baseContext = cfg.systemPromptTokens + cfg.userInputTokens + ragTokens + memTokens + toolSchemaTokens;

  const toolInclusionFactor = computeToolInclusionFactor(cfg.toolCallsPerTask, toolUsePattern);
  // Avg tool-response tokens visible per call (already averaged across calls)
  const toolContext = cfg.avgToolResponseTokens * toolInclusionFactor;

  // Stateful reasoning trace: each reasoning call's output gets fed back into the
  // next reasoning call's context. Scoped to reasoning calls only — tool
  // round-trips have their own statefulness modeled via toolInclusionFactor.
  // When disabled, reasoning calls are treated as stateless (each call gets only
  // baseContext + tool responses).
  const reasoningTraceTokens = accumulating && reasoningCalls > 1
    ? cfg.outputTokens * (reasoningCalls - 1) / 2
    : 0;

  // Reasoning calls bear the accumulated trace; tool round-trips do not.
  const reasoningInputTokens = (baseContext + toolContext + reasoningTraceTokens) * reasoningCalls;
  const toolInputTokens       = (baseContext + toolContext) * toolCalls;
  const llmInputTokens = reasoningInputTokens + toolInputTokens;
  const inputPerCall = totalCalls > 0 ? llmInputTokens / totalCalls : baseContext;

  // Output: regular outputTokens on every call + tool-call request payload on tool-emitting calls
  const toolCallRequestTokens = (cfg.toolCallRequestTokens ?? 0) * cfg.toolCallsPerTask;
  const llmOutputTokens = cfg.outputTokens * totalCalls + toolCallRequestTokens;

  // Caching only applies when the user enables it (cacheHitRate > 0).
  // The slider acts as a master switch for both intra- and cross-task caching.
  const rate = Math.min(Math.max(effectiveRate, 0), 1);
  const cachingEnabled = rate > 0;

  // Intra-task caching: system prompt cached on calls 2..N
  const intraCachedTokens = cachingEnabled
    ? cfg.systemPromptTokens * Math.max(0, totalCalls - 1)
    : 0;

  // Cross-task caching: rate applies to call 1's full input
  const crossTaskCachedTokens = inputPerCall * rate;

  const freshInputTokens = Math.max(0, llmInputTokens - intraCachedTokens - crossTaskCachedTokens);
  const cachedTotal = intraCachedTokens + crossTaskCachedTokens;

  // ─── Modality split (audio vs text) ──────────────────────────────────────
  // For multi-modal models (e.g. realtime voice), the user voice input and the
  // assistant speech output are billed at audio rates; everything else (system
  // prompt, RAG, memory, tool schemas, tool responses, accumulated reasoning
  // trace, tool-call request JSON) stays on text rates.
  const mod = model.modalities;

  // Audio input = user voice, present on every call (it's part of baseContext).
  const audioInputTokensRaw = mod ? cfg.userInputTokens * totalCalls : 0;
  // Audio output = assistant speech, one per call. Tool-call JSON is text.
  const audioOutputTokens = mod ? cfg.outputTokens * totalCalls : 0;

  // Apportion caching to text vs audio in proportion to their share of input.
  const audioShare = mod && llmInputTokens > 0 ? audioInputTokensRaw / llmInputTokens : 0;
  const audioCachedTokens = cachedTotal * audioShare;
  const textCachedTokens  = cachedTotal - audioCachedTokens;
  const audioFreshInputTokens = Math.max(0, audioInputTokensRaw - audioCachedTokens);
  const textFreshInputTokens  = Math.max(0, freshInputTokens - audioFreshInputTokens);

  let audioInputCost = 0, audioOutputCost = 0, textInputCost = 0, textOutputCost = 0;
  let llmInputCost: number, cachedInputCost: number, llmOutputCost: number;

  if (mod) {
    const audioCachedPrice = mod.cachedAudioInput ?? mod.audioInput;
    audioInputCost  = (audioFreshInputTokens / 1_000_000) * mod.audioInput
                    + (audioCachedTokens     / 1_000_000) * audioCachedPrice;
    audioOutputCost = (audioOutputTokens     / 1_000_000) * mod.audioOutput;
    textInputCost   = (textFreshInputTokens  / 1_000_000) * model.input
                    + (textCachedTokens      / 1_000_000) * cachedPrice;
    textOutputCost  = ((llmOutputTokens - audioOutputTokens) / 1_000_000) * model.output;
    // Headline buckets stay coherent with the rest of the dashboard:
    llmInputCost     = (audioFreshInputTokens / 1_000_000) * mod.audioInput
                     + (textFreshInputTokens  / 1_000_000) * model.input;
    cachedInputCost  = (audioCachedTokens / 1_000_000) * audioCachedPrice
                     + (textCachedTokens  / 1_000_000) * cachedPrice;
    llmOutputCost    = audioOutputCost + textOutputCost;
  } else {
    llmInputCost    = (freshInputTokens / 1_000_000) * model.input;
    cachedInputCost = (cachedTotal      / 1_000_000) * cachedPrice;
    llmOutputCost   = (llmOutputTokens  / 1_000_000) * model.output;
    textInputCost   = llmInputCost + cachedInputCost;
    textOutputCost  = llmOutputCost;
  }

  const perTask = llmInputCost + cachedInputCost + llmOutputCost;

  return {
    perTask, llmInputCost, cachedInputCost, llmOutputCost, thinkingCost: 0,
    llmInputTokens, llmOutputTokens,
    intraCachedTokens, crossTaskCachedTokens, freshInputTokens,
    thinkingTokens: 0,
    inputPerCall, totalCalls, toolInclusionFactor,
    audioInputTokens: audioInputTokensRaw,
    audioOutputTokens,
    textInputTokens: llmInputTokens - audioInputTokensRaw,
    textOutputTokens: llmOutputTokens - audioOutputTokens,
    audioInputCost, audioOutputCost, textInputCost, textOutputCost,
  };
}

// ─── Path B: native reasoning ───────────────────────────────────────────────
function computePerTaskNativeReasoning(cfg: AgentConfig, model: ModelPricing, effectiveRate: number): PerTaskBreakdown {
  const cachedPrice = model.cachedInput ?? model.input;
  const thinkingPrice = model.thinkingTokenPrice ?? model.output;
  const budgets = model.reasoningEffortBudgets ?? { low: 2000, medium: 8000, high: 20000 };

  const effort: ReasoningEffort = cfg.reasoningEffort ?? "medium";
  const thinkingTokens = cfg.thinkingTokenOverride != null && cfg.thinkingTokenOverride > 0
    ? cfg.thinkingTokenOverride
    : budgets[effort];

  const totalCalls = 1;

  const ragTokens = cfg.ragEnabled ? cfg.ragChunks * cfg.ragChunkTokens : 0;
  const memTokens = cfg.memoryEnabled ? cfg.memoryContextTokens : 0;
  const toolSchemaTokens = cfg.toolCallsPerTask > 0 ? (cfg.toolSchemaTokens ?? 0) : 0;
  const baseContext = cfg.systemPromptTokens + cfg.userInputTokens + ragTokens + memTokens + toolSchemaTokens;

  // Sequential/parallel distinction not meaningful; brief specifies 0.6
  const toolInclusionFactor = cfg.toolCallsPerTask > 0 ? 0.6 : 0;
  const toolContext = cfg.toolCallsPerTask * cfg.avgToolResponseTokens * toolInclusionFactor;

  const inputPerCall = baseContext + toolContext;
  const llmInputTokens = inputPerCall;
  const toolCallRequestTokens = (cfg.toolCallRequestTokens ?? 0) * cfg.toolCallsPerTask;
  const llmOutputTokens = cfg.outputTokens + toolCallRequestTokens;

  // No intra-task cache (single call). Cross-task only.
  const rate = Math.min(Math.max(effectiveRate, 0), 1);
  const crossTaskCachedTokens = inputPerCall * rate;
  const intraCachedTokens = 0;
  const freshInputTokens = Math.max(0, llmInputTokens - crossTaskCachedTokens);

  const llmInputCost = (freshInputTokens / 1_000_000) * model.input;
  const cachedInputCost = (crossTaskCachedTokens / 1_000_000) * cachedPrice;
  const llmOutputCost = (llmOutputTokens / 1_000_000) * model.output;
  const thinkingCost = (thinkingTokens / 1_000_000) * thinkingPrice;
  const perTask = llmInputCost + cachedInputCost + llmOutputCost + thinkingCost;

  return {
    perTask, llmInputCost, cachedInputCost, llmOutputCost, thinkingCost,
    llmInputTokens, llmOutputTokens,
    intraCachedTokens, crossTaskCachedTokens, freshInputTokens,
    thinkingTokens,
    inputPerCall, totalCalls, toolInclusionFactor,
    // Native reasoning models in this template are text-only.
    audioInputTokens: 0, audioOutputTokens: 0,
    textInputTokens: llmInputTokens, textOutputTokens: llmOutputTokens,
    audioInputCost: 0, audioOutputCost: 0,
    textInputCost: llmInputCost + cachedInputCost,
    textOutputCost: llmOutputCost,
  };
}

function computePerTask(cfg: AgentConfig, model: ModelPricing, effectiveRate: number): PerTaskBreakdown {
  return model.modelType === "native_reasoning"
    ? computePerTaskNativeReasoning(cfg, model, effectiveRate)
    : computePerTaskOrchestrated(cfg, model, effectiveRate);
}

export function computeCost(cfg: AgentConfig): CostBreakdown {
  return computeCostBreakdown(cfg);
}

export function computeCostBreakdown(cfg: AgentConfig): CostBreakdown {
  const model = MODELS.find(m => m.id === cfg.model);
  if (!model) throw new Error(`Unknown model: ${cfg.model}`);

  const baseRate = Math.min(Math.max(cfg.cacheHitRate, 0), 1);
  const headline = computePerTask(cfg, model, baseRate);

  let perYear: number;
  let monthlyPerTask: number[] | undefined;

  if (cfg.volumeCachingEnabled) {
    monthlyPerTask = [];
    let yearSum = 0;
    const tasksPerMonth = cfg.tasksPerDay * cfg.daysPerMonth;
    for (let m = 0; m < 12; m++) {
      const rampPct = Math.min(1, 0.3 + 0.7 * (m / 7));
      const monthlyDailyVolume = cfg.tasksPerDay * rampPct;
      const eff = effectiveCacheHitRate(baseRate, monthlyDailyVolume);
      const m_ = computePerTask(cfg, model, eff);
      monthlyPerTask.push(m_.perTask);
      yearSum += m_.perTask * tasksPerMonth * rampPct;
    }
    perYear = yearSum;
  } else {
    perYear = headline.perTask * cfg.tasksPerDay * 365;
  }

  const perDay = headline.perTask * cfg.tasksPerDay;
  const perMonth = perDay * cfg.daysPerMonth;

  const isMultiModal = !!model.modalities;
  const components: { label: string; cost: number; color: string }[] = isMultiModal
    ? [
        { label: "Audio in",       cost: headline.audioInputCost,  color: "var(--rose)" },
        { label: "Audio out",      cost: headline.audioOutputCost, color: "var(--amber)" },
        { label: "Text in",        cost: headline.textInputCost - headline.cachedInputCost, color: "var(--cyan)" },
        { label: "Input (cached)", cost: headline.cachedInputCost, color: "var(--emerald)" },
        { label: "Text out",       cost: headline.textOutputCost,  color: "var(--violet, #a78bfa)" },
      ]
    : [
        { label: "Input (fresh)",  cost: headline.llmInputCost,    color: "var(--cyan)" },
        { label: "Input (cached)", cost: headline.cachedInputCost, color: "var(--emerald)" },
        { label: "Output",         cost: headline.llmOutputCost,   color: "var(--amber)" },
      ];
  if (model.modelType === "native_reasoning") {
    components.push({ label: "Thinking", cost: headline.thinkingCost, color: "var(--violet, #a78bfa)" });
  }

  return {
    llmInputTokens: headline.llmInputTokens,
    llmOutputTokens: headline.llmOutputTokens,
    cachedInputTokens: headline.intraCachedTokens + headline.crossTaskCachedTokens,
    freshInputTokens: headline.freshInputTokens,
    intraCachedTokens: headline.intraCachedTokens,
    crossTaskCachedTokens: headline.crossTaskCachedTokens,
    thinkingTokens: headline.thinkingTokens,
    totalTokensPerTask: headline.llmInputTokens + headline.llmOutputTokens + headline.thinkingTokens,
    embeddingTokens: 0,
    llmInputCost: headline.llmInputCost,
    llmOutputCost: headline.llmOutputCost,
    cachedInputCost: headline.cachedInputCost,
    thinkingCost: headline.thinkingCost,
    embeddingCost: 0,
    perTask: headline.perTask,
    perDay,
    perMonth,
    perYear,
    modelType: model.modelType,
    modelId: model.id,
    reflectionMode: model.modelType === "orchestrated" ? (cfg.reflectionMode ?? "end_only") : undefined,
    reasoningEffort: model.modelType === "native_reasoning" ? (cfg.reasoningEffort ?? "medium") : undefined,
    totalCalls: headline.totalCalls,
    inputPerCall: headline.inputPerCall,
    toolInclusionFactor: headline.toolInclusionFactor,
    effectiveCacheRate: baseRate,
    monthlyPerTask,
    audioInputTokens: headline.audioInputTokens,
    audioOutputTokens: headline.audioOutputTokens,
    textInputTokens: headline.textInputTokens,
    textOutputTokens: headline.textOutputTokens,
    audioInputCost: headline.audioInputCost,
    audioOutputCost: headline.audioOutputCost,
    textInputCost: headline.textInputCost,
    textOutputCost: headline.textOutputCost,
    isMultiModal,
    components,
  };
}

// ─── Cross-model comparison helper ──────────────────────────────────────────
/**
 * Compute the same agent's per-task cost on a comparison model of the
 * opposite class (orchestrated ↔ native_reasoning). Returns null if no
 * sensible counterpart exists.
 */
export function computeAlternateClassCost(cfg: AgentConfig): {
  modelId: ModelId; modelLabel: string; modelType: ModelType; perTask: number;
} | null {
  const current = MODELS.find(m => m.id === cfg.model);
  if (!current) return null;
  const targetType: ModelType = current.modelType === "orchestrated" ? "native_reasoning" : "orchestrated";

  // Pick a sensible default counterpart per provider; fall back to the cheapest of that class
  const sameProvider = MODELS.filter(m => m.modelType === targetType && m.provider === current.provider);
  const candidate = sameProvider[0] ?? MODELS.filter(m => m.modelType === targetType)
    .sort((a, b) => a.input - b.input)[0];
  if (!candidate) return null;

  const altCfg: AgentConfig = { ...cfg, model: candidate.id };
  const breakdown = computeCostBreakdown(altCfg);
  return {
    modelId: candidate.id,
    modelLabel: candidate.label,
    modelType: candidate.modelType,
    perTask: breakdown.perTask,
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
