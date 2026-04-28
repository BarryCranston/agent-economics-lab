import { describe, it, expect } from "vitest";
import { computeCostBreakdown, DEFAULT_AGENT, type AgentConfig } from "./agent-types";

// Base orchestrated config with tool effects isolated:
// - no RAG, no memory, no caching, no reflection loops, single reasoning step
// - so the only thing changing across runs is toolCallsPerTask
const baseCfg: AgentConfig = {
  ...DEFAULT_AGENT,
  model: "gpt-5.5",
  reasoningSteps: 1,
  reflectionLoops: 0,
  reflectionMode: "end_only",
  accumulatingContext: false,
  ragEnabled: false,
  memoryEnabled: false,
  cacheHitRate: 0,
  volumeCachingEnabled: false,
  toolUsePattern: "sequential",
  avgToolResponseTokens: 400,
};

function runWithTools(toolCallsPerTask: number) {
  return computeCostBreakdown({ ...baseCfg, toolCallsPerTask });
}

describe("orchestrated sequential — tool call cost scaling", () => {
  it("totalCalls grows by 1 per tool call (sequential)", () => {
    // 1 reasoning call + N tool calls
    expect(runWithTools(1).totalCalls).toBe(2);
    expect(runWithTools(2).totalCalls).toBe(3);
    expect(runWithTools(3).totalCalls).toBe(4);
    expect(runWithTools(4).totalCalls).toBe(5);
    expect(runWithTools(5).totalCalls).toBe(6);
  });

  it("perTask cost is strictly monotonically increasing from 1 → 5 tool calls", () => {
    const costs = [1, 2, 3, 4, 5].map((n) => runWithTools(n).perTask);
    for (let i = 1; i < costs.length; i++) {
      expect(costs[i]).toBeGreaterThan(costs[i - 1]);
    }
  });

  it("each additional tool call adds meaningful cost (>5% over previous)", () => {
    const costs = [1, 2, 3, 4, 5].map((n) => runWithTools(n).perTask);
    for (let i = 1; i < costs.length; i++) {
      const pctIncrease = (costs[i] - costs[i - 1]) / costs[i - 1];
      expect(pctIncrease).toBeGreaterThan(0.05);
    }
  });

  it("output tokens grow with tool calls (one output per call + tool-call request payload)", () => {
    const t1 = runWithTools(1);
    const t5 = runWithTools(5);
    // More tool calls = more total LLM calls AND more tool-call request payloads → strictly more output tokens.
    expect(t5.llmOutputTokens).toBeGreaterThan(t1.llmOutputTokens);
  });

  it("input tokens grow super-linearly (more calls × more tool context per call)", () => {
    const t1 = runWithTools(1);
    const t5 = runWithTools(5);
    // 5 tools: 6 calls, each carrying avg (5-1)/2 = 2 prior tool responses
    // 1 tool: 2 calls, each carrying avg (1-1)/2 = 0 prior tool responses
    expect(t5.llmInputTokens).toBeGreaterThan(t1.llmInputTokens * 3);
  });

  it("zero tool calls → no extra calls beyond reasoning", () => {
    const t0 = runWithTools(0);
    expect(t0.totalCalls).toBe(1);
    expect(t0.toolInclusionFactor).toBe(0);
  });

  it("sequential costs more than parallel for the same tool count (>1 tools)", () => {
    const seq = computeCostBreakdown({ ...baseCfg, toolCallsPerTask: 3, toolUsePattern: "sequential" });
    const par = computeCostBreakdown({ ...baseCfg, toolCallsPerTask: 3, toolUsePattern: "parallel" });
    expect(seq.perTask).toBeGreaterThan(par.perTask);
    // Parallel batches tools into 1 extra call, sequential adds 3
    expect(seq.totalCalls).toBeGreaterThan(par.totalCalls);
  });
});

describe("orchestrated — accumulatingContext is scoped to reasoning calls", () => {
  // With reasoningSteps=1 + reflectionLoops=0 there is only ONE reasoning call,
  // so the trace has nothing to accumulate regardless of tool count.
  it("toggling stateful trace has no effect when reasoningCalls === 1", () => {
    const cfgOn  = { ...baseCfg, reasoningSteps: 1, reflectionLoops: 0, toolCallsPerTask: 4, accumulatingContext: true  };
    const cfgOff = { ...baseCfg, reasoningSteps: 1, reflectionLoops: 0, toolCallsPerTask: 4, accumulatingContext: false };
    const on  = computeCostBreakdown(cfgOn);
    const off = computeCostBreakdown(cfgOff);
    expect(on.llmInputTokens).toBe(off.llmInputTokens);
    expect(on.perTask).toBeCloseTo(off.perTask, 10);
  });

  it("toggling stateful trace DOES affect input when reasoningCalls > 1", () => {
    // end_only mode: reasoningCalls = steps + loops = 3
    const cfgOn  = { ...baseCfg, reasoningSteps: 2, reflectionLoops: 1, toolCallsPerTask: 0, accumulatingContext: true  };
    const cfgOff = { ...baseCfg, reasoningSteps: 2, reflectionLoops: 1, toolCallsPerTask: 0, accumulatingContext: false };
    const on  = computeCostBreakdown(cfgOn);
    const off = computeCostBreakdown(cfgOff);
    expect(on.llmInputTokens).toBeGreaterThan(off.llmInputTokens);
  });
});

describe("multi-modal pricing — gpt-realtime-1.5 audio vs text split", () => {
  // Minimal config: 1 reasoning call, no tools, no RAG, no memory, no cache.
  // Audio in = userInputTokens (350); Audio out = outputTokens (500);
  // Text in = systemPromptTokens (800).
  const cfg: AgentConfig = {
    ...DEFAULT_AGENT,
    model: "gpt-realtime-1.5",
    reasoningSteps: 1, reflectionLoops: 0, reflectionMode: "end_only",
    accumulatingContext: false,
    toolCallsPerTask: 0,
    ragEnabled: false, memoryEnabled: false,
    cacheHitRate: 0, volumeCachingEnabled: false,
    systemPromptTokens: 800, userInputTokens: 350, outputTokens: 500,
  };

  it("splits tokens correctly between audio and text", () => {
    const c = computeCostBreakdown(cfg);
    expect(c.isMultiModal).toBe(true);
    expect(c.audioInputTokens).toBe(350);   // 1 call × 350
    expect(c.audioOutputTokens).toBe(500);  // 1 call × 500
    expect(c.textInputTokens).toBe(800);    // system prompt only
    expect(c.textOutputTokens).toBe(0);     // no tool-call JSON
  });

  it("applies audio rates ($32/$64) to audio tokens and text rates ($4/$16) to text tokens", () => {
    const c = computeCostBreakdown(cfg);
    // Expected: 350 × 32 + 800 × 4 + 500 × 64 all per 1M
    const expectedAudioIn  = (350 / 1_000_000) * 32;
    const expectedAudioOut = (500 / 1_000_000) * 64;
    const expectedTextIn   = (800 / 1_000_000) * 4;
    expect(c.audioInputCost).toBeCloseTo(expectedAudioIn, 10);
    expect(c.audioOutputCost).toBeCloseTo(expectedAudioOut, 10);
    expect(c.textInputCost).toBeCloseTo(expectedTextIn, 10);
    expect(c.perTask).toBeCloseTo(expectedAudioIn + expectedAudioOut + expectedTextIn, 10);
  });

  it("tool-call JSON output is billed at text rate, not audio rate", () => {
    const withTools = computeCostBreakdown({ ...cfg, toolCallsPerTask: 2, toolCallRequestTokens: 50, toolUsePattern: "parallel" });
    // 2 tools × 50 = 100 text-out tokens
    expect(withTools.textOutputTokens).toBeGreaterThanOrEqual(100);
    // Audio out still scales only with outputTokens × calls (not tool-call JSON)
    expect(withTools.audioOutputTokens).toBe(500 * withTools.totalCalls);
  });
});
