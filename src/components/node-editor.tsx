import { type AgentConfig, MODELS } from "@/lib/agent-types";
import { type NodeKey } from "./agent-canvas";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface Props {
  nodeKey: NodeKey;
  cfg: AgentConfig;
  onChange: (patch: Partial<AgentConfig>) => void;
}

function NumField({
  label, value, onChange, min = 0, max, step = 1, suffix,
}: {
  label: string; value: number; onChange: (n: number) => void;
  min?: number; max?: number; step?: number; suffix?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{label}</Label>
        <div className="text-numeric text-xs text-foreground">
          {value.toLocaleString()}{suffix ? ` ${suffix}` : ""}
        </div>
      </div>
      {max !== undefined ? (
        <Slider
          value={[value]}
          onValueChange={([v]) => onChange(v)}
          min={min} max={max} step={step}
        />
      ) : (
        <Input
          type="number" value={value} min={min} step={step}
          onChange={(e) => onChange(Number(e.target.value) || 0)}
          className="font-mono"
        />
      )}
    </div>
  );
}

export function NodeEditor({ nodeKey, cfg, onChange }: Props) {
  const titles: Record<NodeKey, string> = {
    model: "Model", systemPrompt: "System Prompt", context: "Context", output: "Output",
    tools: "Tool Calls", rag: "Retrieval (RAG)", memory: "Agent Memory",
    reflection: "Reasoning & Reflection", cache: "Prompt Cache", volume: "Workload Volume",
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary">Editing</div>
        <h3 className="text-lg font-semibold mt-0.5">{titles[nodeKey]}</h3>
      </div>

      {nodeKey === "model" && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Agent name</Label>
            <Input value={cfg.name} onChange={(e) => onChange({ name: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Model</Label>
            <Select value={cfg.model} onValueChange={(v) => onChange({ model: v as AgentConfig["model"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {MODELS.map(m => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="font-mono text-xs text-muted-foreground mr-2">{m.provider}</span>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
            {(() => {
              const m = MODELS.find(x => x.id === cfg.model)!;
              return (
                <>
                  <div className="flex justify-between"><span>Input</span><span className="text-numeric text-foreground">${m.input.toFixed(3)} / 1M</span></div>
                  <div className="flex justify-between"><span>Output</span><span className="text-numeric text-foreground">${m.output.toFixed(3)} / 1M</span></div>
                  {m.cachedInput !== undefined && (
                    <div className="flex justify-between"><span>Cached input</span><span className="text-numeric text-foreground">${m.cachedInput.toFixed(3)} / 1M</span></div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {nodeKey === "systemPrompt" && (
        <div className="space-y-5">
          <NumField label="System prompt" value={cfg.systemPromptTokens} onChange={v => onChange({ systemPromptTokens: v })} min={0} step={50} suffix="tokens" />
          <p className="text-xs text-muted-foreground">Instructions, persona, guardrails sent on every call.</p>
        </div>
      )}

      {nodeKey === "context" && (
        <div className="space-y-5">
          <NumField label="User input" value={cfg.userInputTokens} onChange={v => onChange({ userInputTokens: v })} min={0} step={50} suffix="tokens" />
          <p className="text-xs text-muted-foreground">Per-task user message / payload size.</p>
        </div>
      )}

      {nodeKey === "output" && (
        <div className="space-y-5">
          <NumField label="Output budget" value={cfg.outputTokens} onChange={v => onChange({ outputTokens: v })} min={0} step={50} suffix="tokens" />
          <p className="text-xs text-muted-foreground">Tokens generated by the model per call.</p>
        </div>
      )}

      {nodeKey === "tools" && (
        <div className="space-y-5">
          <NumField label="Tool calls per task" value={cfg.toolCallsPerTask} onChange={v => onChange({ toolCallsPerTask: v })} min={0} max={20} />
          <NumField label="Avg tool response"   value={cfg.avgToolResponseTokens} onChange={v => onChange({ avgToolResponseTokens: v })} min={0} max={4000} step={50} suffix="tokens" />
        </div>
      )}

      {nodeKey === "rag" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 p-3">
            <Label className="text-xs font-mono uppercase tracking-wider">RAG enabled</Label>
            <Switch checked={cfg.ragEnabled} onCheckedChange={(v) => onChange({ ragEnabled: v })} />
          </div>
          <NumField label="Chunks retrieved" value={cfg.ragChunks} onChange={v => onChange({ ragChunks: v })} min={0} max={30} />
          <NumField label="Tokens per chunk" value={cfg.ragChunkTokens} onChange={v => onChange({ ragChunkTokens: v })} min={0} max={2000} step={50} suffix="tokens" />
          <NumField label="Embedding tokens" value={cfg.embeddingTokensPerTask} onChange={v => onChange({ embeddingTokensPerTask: v })} min={0} max={5000} step={50} suffix="tokens" />
          <div className="space-y-2">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Embedding price ($/1M)</Label>
            <Input type="number" step="0.01" value={cfg.embeddingPricePerM} onChange={e => onChange({ embeddingPricePerM: Number(e.target.value) || 0 })} className="font-mono" />
          </div>
        </div>
      )}

      {nodeKey === "memory" && (
        <div className="space-y-5">
          <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 p-3">
            <Label className="text-xs font-mono uppercase tracking-wider">Memory enabled</Label>
            <Switch checked={cfg.memoryEnabled} onCheckedChange={(v) => onChange({ memoryEnabled: v })} />
          </div>
          <NumField label="Memory context" value={cfg.memoryContextTokens} onChange={v => onChange({ memoryContextTokens: v })} min={0} max={4000} step={50} suffix="tokens" />
        </div>
      )}

      {nodeKey === "reflection" && (
        <div className="space-y-5">
          <NumField label="Reasoning steps" value={cfg.reasoningSteps} onChange={v => onChange({ reasoningSteps: v })} min={1} max={10} />
          <NumField label="Reflection loops" value={cfg.reflectionLoops} onChange={v => onChange({ reflectionLoops: v })} min={0} max={5} />
          <p className="text-xs text-muted-foreground">Total LLM calls per task = steps × (1 + loops)</p>
        </div>
      )}

      {nodeKey === "cache" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Cache hit rate</Label>
            <div className="text-numeric text-sm text-primary">{Math.round(cfg.cacheHitRate * 100)}%</div>
          </div>
          <Slider value={[cfg.cacheHitRate * 100]} onValueChange={([v]) => onChange({ cacheHitRate: v / 100 })} min={0} max={95} step={5} />
          <p className="text-xs text-muted-foreground">Fraction of input tokens served at cached price.</p>
        </div>
      )}

      {nodeKey === "volume" && (
        <div className="space-y-5">
          <NumField label="Tasks per day" value={cfg.tasksPerDay} onChange={v => onChange({ tasksPerDay: v })} min={0} max={100000} step={50} />
          <NumField label="Days per month" value={cfg.daysPerMonth} onChange={v => onChange({ daysPerMonth: v })} min={1} max={31} />
        </div>
      )}
    </div>
  );
}
