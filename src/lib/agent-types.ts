export type ModelId =
  | "gpt-5.5-pro"
  | "gpt-5.5"
  | "gpt-5.4"
  | "gpt-4.1-nano"
  | "gpt-realtime-pro"
  | "gpt-realtime"
  | "gpt-realtime-mini"
  | "gpt-4o-realtime"
  | "gpt-4o-mini-realtime"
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
  { id: "gpt-realtime-pro",    label: "GPT Realtime Pro (audio)",      provider: "OpenAI", input: 64.00, output: 128.00, cachedInput: 6.40 },
  { id: "gpt-realtime",        label: "GPT Realtime (audio)",          provider: "OpenAI", input: 32.00, output: 64.00,  cachedInput: 3.20 },
  { id: "gpt-realtime-mini",   label: "GPT Realtime mini (audio)",     provider: "OpenAI", input: 10.00, output: 20.00,  cachedInput: 1.00 },
  { id: "gpt-4o-realtime",     label: "GPT-4o Realtime (audio)",       provider: "OpenAI", input: 40.00, output: 80.00,  cachedInput: 2.50 },
  { id: "gpt-4o-mini-realtime",label: "GPT-4o mini Realtime (audio)",  provider: "OpenAI", input: 10.00, output: 20.00,  cachedInput: 0.30 },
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

  // Caching
  cacheHitRate: number;           // 0..1 fraction of input tokens served from cache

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
  ragEnabled: true,
  ragChunks: 5,
  ragChunkTokens: 350,
  embeddingTokensPerTask: 350,
  embeddingPricePerM: 0.10,
  memoryEnabled: true,
  memoryContextTokens: 600,
  cacheHitRate: 0.35,
  tasksPerDay: 1200,
  daysPerMonth: 30,
};

export interface CostBreakdown {
  llmInputTokens: number;
  llmOutputTokens: number;
  cachedInputTokens: number;
  embeddingTokens: number;

  llmInputCost: number;
  llmOutputCost: number;
  cachedInputCost: number;
  embeddingCost: number;

  perTask: number;
  perDay: number;
  perMonth: number;

  components: { label: string; cost: number; color: string }[];
}

export function computeCost(cfg: AgentConfig): CostBreakdown {
  const model = MODELS.find(m => m.id === cfg.model)!;

  const totalCalls = Math.max(1, cfg.reasoningSteps) * (1 + cfg.reflectionLoops);

  // Per-call input context: system + user + (rag) + (memory) + accumulated tool responses
  const ragTokens = cfg.ragEnabled ? cfg.ragChunks * cfg.ragChunkTokens : 0;
  const memTokens = cfg.memoryEnabled ? cfg.memoryContextTokens : 0;
  const baseContext = cfg.systemPromptTokens + cfg.userInputTokens + ragTokens + memTokens;
  const toolContext = cfg.toolCallsPerTask * cfg.avgToolResponseTokens;

  // Approximation: each call sees baseContext + a fraction of accumulated tool tokens
  const inputPerCall = baseContext + toolContext * 0.6;
  const llmInputTokens = inputPerCall * totalCalls;
  const llmOutputTokens = cfg.outputTokens * totalCalls;

  const cacheRate = Math.min(Math.max(cfg.cacheHitRate, 0), 1);
  const cachedInputTokens = llmInputTokens * cacheRate;
  const freshInputTokens = llmInputTokens - cachedInputTokens;

  const cachedRate = model.cachedInput ?? model.input;

  const llmInputCost = (freshInputTokens / 1_000_000) * model.input;
  const cachedInputCost = (cachedInputTokens / 1_000_000) * cachedRate;
  const llmOutputCost = (llmOutputTokens / 1_000_000) * model.output;

  const embeddingTokens = cfg.ragEnabled ? cfg.embeddingTokensPerTask : 0;
  const embeddingCost = (embeddingTokens / 1_000_000) * cfg.embeddingPricePerM;

  const perTask = llmInputCost + cachedInputCost + llmOutputCost + embeddingCost;
  const perDay = perTask * cfg.tasksPerDay;
  const perMonth = perDay * cfg.daysPerMonth;

  const components = [
    { label: "Input (fresh)",  cost: llmInputCost,    color: "var(--cyan)" },
    { label: "Input (cached)", cost: cachedInputCost, color: "var(--emerald)" },
    { label: "Output",         cost: llmOutputCost,   color: "var(--amber)" },
    { label: "Embeddings",     cost: embeddingCost,   color: "var(--magenta)" },
  ];

  return {
    llmInputTokens, llmOutputTokens, cachedInputTokens, embeddingTokens,
    llmInputCost, llmOutputCost, cachedInputCost, embeddingCost,
    perTask, perDay, perMonth, components,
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
