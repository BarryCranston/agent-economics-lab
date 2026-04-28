import { type AgentConfig, type CostBreakdown, MODELS, fmtUSD, fmtTokens, computeAlternateClassCost } from "@/lib/agent-types";
import { Repeat, Zap, type LucideIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface Props {
  cfg: AgentConfig;
  cost: CostBreakdown;
  onChange: (patch: Partial<AgentConfig>) => void;
  /** Optional FX rate (USD → EUR). When set, displays EUR equivalents next to USD totals. */
  fxUsdToEur?: number;
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/60 p-4">
      <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">{label}</div>
      <div
        className="mt-1.5 text-numeric text-2xl font-semibold"
        style={{ color: accent ?? "var(--foreground)" }}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function ModChip({ icon: Icon, label, value, accent }: { icon: LucideIcon; label: string; value: string; accent: string }) {
  return (
    <div
      className="flex items-center gap-2 rounded-md border px-2.5 py-1.5"
      style={{
        borderColor: `color-mix(in oklab, ${accent} 35%, transparent)`,
        backgroundColor: `color-mix(in oklab, ${accent} 10%, transparent)`,
      }}
    >
      <Icon className="h-3 w-3" style={{ color: accent }} />
      <span className="font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-numeric text-[11px] text-foreground ml-auto">{value}</span>
    </div>
  );
}

export function CostDashboard({ cfg, cost, onChange, fxUsdToEur }: Props) {
  const total = cost.components.reduce((s, c) => s + c.cost, 0) || 1;
  const model = MODELS.find(m => m.id === cfg.model)!;
  const eur = (usd: number) => fxUsdToEur ? `≈ €${(usd * fxUsdToEur).toFixed(usd * fxUsdToEur < 1 ? 4 : 2)}` : null;

  return (
    <div className="space-y-5">
      <div>
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">Economics</div>
        <h3 className="text-lg font-semibold mt-0.5">Cost Projection</h3>
      </div>

      {/* Model selector — pricing source for the projection */}
      <div className="space-y-2 rounded-lg border border-border bg-card/60 p-4">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Model</Label>
          <span
            className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded"
            style={{
              color: model.modelType === "native_reasoning" ? "var(--violet, #a78bfa)" : "var(--cyan)",
              backgroundColor: model.modelType === "native_reasoning"
                ? "color-mix(in oklab, var(--violet, #a78bfa) 15%, transparent)"
                : "color-mix(in oklab, var(--cyan) 15%, transparent)",
            }}
          >
            {model.modelType === "native_reasoning" ? "Native reasoning" : "Orchestrated"}
          </span>
        </div>
        <Select value={cfg.model} onValueChange={(v) => onChange({ model: v as AgentConfig["model"] })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {MODELS.map(m => (
              <SelectItem key={m.id} value={m.id}>
                <span className="font-mono text-xs text-muted-foreground mr-2">{m.provider}</span>
                {m.label}
                {m.modelType === "native_reasoning" && (
                  <span className="ml-2 font-mono text-[9px] uppercase text-[color:var(--violet,#a78bfa)]">·thinking</span>
                )}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="mt-1 grid grid-cols-4 gap-2 text-[10px]">
          <div className="rounded border border-border bg-muted/30 px-2 py-1">
            <div className="font-mono uppercase tracking-wider text-muted-foreground">{model.modalities ? "Text in" : "In"}</div>
            <div className="text-numeric text-foreground">${model.input.toFixed(2)}/1M</div>
          </div>
          <div className="rounded border border-border bg-muted/30 px-2 py-1">
            <div className="font-mono uppercase tracking-wider text-muted-foreground">{model.modalities ? "Text out" : "Out"}</div>
            <div className="text-numeric text-foreground">${model.output.toFixed(2)}/1M</div>
          </div>
          <div className="rounded border border-border bg-muted/30 px-2 py-1">
            <div className="font-mono uppercase tracking-wider text-muted-foreground">Cache</div>
            <div className="text-numeric text-foreground">
              {model.cachedInput !== undefined ? `$${model.cachedInput.toFixed(2)}/1M` : "—"}
            </div>
          </div>
          <div className="rounded border border-border bg-muted/30 px-2 py-1">
            <div className="font-mono uppercase tracking-wider text-muted-foreground">Think</div>
            <div className="text-numeric text-foreground">
              {model.thinkingTokenPrice !== undefined ? `$${model.thinkingTokenPrice.toFixed(2)}/1M` : "—"}
            </div>
          </div>
        </div>
        {model.modalities && (
          <div className="mt-1 grid grid-cols-3 gap-2 text-[10px]">
            <div className="rounded border border-[color:var(--rose)]/30 bg-[color:var(--rose)]/10 px-2 py-1">
              <div className="font-mono uppercase tracking-wider text-muted-foreground">Audio in</div>
              <div className="text-numeric text-foreground">${model.modalities.audioInput.toFixed(2)}/1M</div>
            </div>
            <div className="rounded border border-[color:var(--amber)]/30 bg-[color:var(--amber)]/10 px-2 py-1">
              <div className="font-mono uppercase tracking-wider text-muted-foreground">Audio out</div>
              <div className="text-numeric text-foreground">${model.modalities.audioOutput.toFixed(2)}/1M</div>
            </div>
            <div className="rounded border border-[color:var(--emerald)]/30 bg-[color:var(--emerald)]/10 px-2 py-1">
              <div className="font-mono uppercase tracking-wider text-muted-foreground">Audio cache</div>
              <div className="text-numeric text-foreground">
                {model.modalities.cachedAudioInput !== undefined ? `$${model.modalities.cachedAudioInput.toFixed(2)}/1M` : "—"}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3">
        <Stat
          label="Per task"
          value={fmtUSD(cost.perTask)}
          sub={eur(cost.perTask) ?? `${fmtTokens(cost.llmInputTokens + cost.llmOutputTokens)} tokens`}
          accent="var(--cyan)"
        />
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Per day"   value={fmtUSD(cost.perDay)}   sub={eur(cost.perDay) ?? `${cfg.tasksPerDay.toLocaleString()} tasks`} />
          <Stat label="Per month" value={fmtUSD(cost.perMonth)} sub={eur(cost.perMonth) ?? `${cfg.daysPerMonth} days`} accent="var(--amber)" />
        </div>
        <Stat
          label="Per year"
          value={fmtUSD(cost.perYear)}
          sub={eur(cost.perYear) ?? (cost.monthlyPerTask ? "volume cache curve applied" : "extrapolated daily × 365")}
        />
      </div>

      {/* Modifiers — non-payload parameters that shape the bill */}
      <div className="space-y-2">
        <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
          Modifiers
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ModChip icon={Zap}    label="Cache" value={`${Math.round(cfg.cacheHitRate * 100)}%`}            accent="var(--emerald)" />
          {cost.modelType === "native_reasoning" ? (
            <ModChip icon={Repeat} label="Think" value={fmtTokens(cost.thinkingTokens)} accent="var(--violet, #a78bfa)" />
          ) : (
            <ModChip icon={Repeat} label="Calls" value={`${cost.totalCalls}`} accent="var(--amber)" />
          )}
        </div>
      </div>

      {/* Stacked bar */}
      <div className="space-y-3">
        <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
          Cost composition · per task
        </div>
        <div className="flex h-3 w-full overflow-hidden rounded-full border border-border bg-muted/40">
          {cost.components.map(c => (
            <div
              key={c.label}
              style={{ width: `${(c.cost / total) * 100}%`, backgroundColor: c.color }}
              title={`${c.label}: ${fmtUSD(c.cost)}`}
            />
          ))}
        </div>
        <div className="space-y-2">
          {cost.components.map(c => (
            <div key={c.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                <span className="text-muted-foreground">{c.label}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-numeric text-foreground">{fmtUSD(c.cost)}</span>
                <span className="text-numeric text-[10px] text-muted-foreground w-10 text-right">
                  {((c.cost / total) * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Token flow */}
      <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-4">
        <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
          Token flow · per task
        </div>
        <div className="space-y-1.5 text-xs">
          {cost.isMultiModal ? (
            <>
              <div className="flex justify-between"><span className="text-muted-foreground">Audio in (voice)</span><span className="text-numeric text-[color:var(--rose)]">{fmtTokens(cost.audioInputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Text in (prompt + RAG + tools)</span><span className="text-numeric">{fmtTokens(cost.textInputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Input (cached)</span><span className="text-numeric text-[color:var(--emerald)]">{fmtTokens(cost.cachedInputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Audio out (speech)</span><span className="text-numeric text-[color:var(--amber)]">{fmtTokens(cost.audioOutputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Text out (tool-call JSON)</span><span className="text-numeric text-[color:var(--violet,#a78bfa)]">{fmtTokens(cost.textOutputTokens)}</span></div>
            </>
          ) : (
            <>
              <div className="flex justify-between"><span className="text-muted-foreground">Input (fresh)</span><span className="text-numeric">{fmtTokens(cost.freshInputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Input (cached)</span><span className="text-numeric text-[color:var(--emerald)]">{fmtTokens(cost.cachedInputTokens)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Output</span><span className="text-numeric text-[color:var(--amber)]">{fmtTokens(cost.llmOutputTokens)}</span></div>
            </>
          )}
          {cost.modelType === "native_reasoning" && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Thinking</span>
              <span className="text-numeric text-[color:var(--violet,#a78bfa)]">{fmtTokens(cost.thinkingTokens)}</span>
            </div>
          )}
          {cost.modelType === "orchestrated" && cost.intraCachedTokens > 0 && (
            <>
              <div className="mt-2 flex justify-between border-t border-border pt-1.5 text-[10px] text-muted-foreground">
                <span>↳ intra-task cached</span><span className="text-numeric">{fmtTokens(cost.intraCachedTokens)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>↳ cross-task cached</span><span className="text-numeric">{fmtTokens(cost.crossTaskCachedTokens)}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Alternate model class callout */}
      {(() => {
        const alt = computeAlternateClassCost(cfg);
        if (!alt) return null;
        const delta = alt.perTask - cost.perTask;
        const pct = cost.perTask > 0 ? (delta / cost.perTask) * 100 : 0;
        const cheaper = delta < 0;
        return (
          <div className="rounded-lg border border-dashed border-border bg-card/40 p-3 text-xs">
            <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground mb-1">
              Alternate model class
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground truncate">
                On <span className="text-foreground">{alt.modelLabel}</span>
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-numeric text-foreground">{fmtUSD(alt.perTask)}</span>
                <span
                  className="text-numeric text-[10px]"
                  style={{ color: cheaper ? "var(--emerald)" : "var(--amber)" }}
                >
                  {cheaper ? "−" : "+"}{Math.abs(pct).toFixed(0)}%
                </span>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
