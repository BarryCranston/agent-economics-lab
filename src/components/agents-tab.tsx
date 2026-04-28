import { useState, useEffect, useMemo } from "react";
import { useBusinessCase } from "@/state/business-case-context";
import {
  type UseCase, computeBaseline, fmtEUR, fmtInt,
} from "@/lib/business-case";
import { computeCost, MODELS, fmtUSD, type AgentConfig } from "@/lib/agent-types";
import { AgentStudio } from "@/components/agent-studio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Plus, Copy, Trash2 } from "lucide-react";

export function AgentsTab({ uc, fx }: { uc: UseCase; fx: number }) {
  const { addAgent, duplicateAgent, removeAgent, updateAgent } = useBusinessCase();
  const baseline = computeBaseline(uc.baseline);

  const [selectedId, setSelectedId] = useState<string | null>(uc.agents[0]?.id ?? null);
  
  useEffect(() => {
    if (!uc.agents.find(a => a.id === selectedId)) {
      setSelectedId(uc.agents[0]?.id ?? null);
    }
  }, [uc.agents, selectedId]);

  const selected = uc.agents.find(a => a.id === selectedId) ?? null;

  const totals = useMemo(() => {
    const enabled = uc.agents.filter(a => a.enabled);
    const perCaseUsd = enabled.reduce((s, a) => s + computeCost(a).perTask, 0);
    return {
      perCaseUsd,
      perCaseEur: perCaseUsd * fx,
      annualEur: perCaseUsd * fx * baseline.annualCases,
    };
  }, [uc.agents, fx, baseline.annualCases]);

  const onAdd = () => {
    const id = addAgent(uc.id);
    if (id) setSelectedId(id);
  };
  const onDup = (id: string) => {
    const newId = duplicateAgent(uc.id, id);
    if (newId) setSelectedId(newId);
  };
  const onRemove = (id: string) => {
    if (uc.agents.length <= 1) return;
    removeAgent(uc.id, id);
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[280px_1fr]">
      <aside className="flex min-h-0 flex-col border-r border-border bg-card/30">
        <div className="border-b border-border p-3">
          <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">Agents in this case</div>
          <Button size="sm" variant="outline" onClick={onAdd} className="mt-2 w-full">
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add agent
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          {uc.agents.map(a => {
            const cost = computeCost(a);
            const model = MODELS.find(m => m.id === a.model);
            const active = a.id === selectedId;
            return (
              <div
                key={a.id}
                onClick={() => setSelectedId(a.id)}
                className={`mb-1.5 cursor-pointer rounded-lg border p-2.5 transition ${active ? "border-primary bg-primary/10" : "border-border bg-card/50 hover:bg-muted/40"}`}
              >
                <div className="flex items-center gap-2">
                  <Switch
                    checked={a.enabled}
                    onCheckedChange={v => updateAgent(uc.id, a.id, { enabled: v })}
                    onClick={e => e.stopPropagation()}
                  />
                  <Input
                    value={a.name}
                    onChange={e => updateAgent(uc.id, a.id, { name: e.target.value })}
                    onClick={e => e.stopPropagation()}
                    className="h-7 flex-1 border-0 bg-transparent px-1 text-sm font-medium shadow-none focus-visible:ring-1"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
                  <span className="font-mono">{model?.label ?? a.model}</span>
                  <span className="text-numeric text-foreground">{fmtUSD(cost.perTask)}/task</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-1 opacity-70">
                  <button onClick={e => { e.stopPropagation(); onDup(a.id); }} className="rounded p-1 hover:bg-muted" title="Duplicate">
                    <Copy className="h-3 w-3" />
                  </button>
                  <button onClick={e => { e.stopPropagation(); onRemove(a.id); }} disabled={uc.agents.length <= 1} className="rounded p-1 hover:bg-muted disabled:opacity-30" title="Remove">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="space-y-1.5 border-t border-border p-3 text-xs">
          <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
            Rolled up to use case
          </div>
          <div className="flex justify-between"><span className="text-muted-foreground">Per case (USD)</span><span className="text-numeric">{fmtUSD(totals.perCaseUsd)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Per case (EUR)</span><span className="text-numeric text-[color:var(--cyan)]">{fmtEUR(totals.perCaseEur)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Annual cases</span><span className="text-numeric">{fmtInt(baseline.annualCases)}</span></div>
          <div className="flex justify-between border-t border-dashed border-border pt-1 font-semibold"><span className="text-foreground">Annual agent cost</span><span className="text-numeric text-[color:var(--amber)]">{fmtEUR(totals.annualEur)}</span></div>
        </div>
      </aside>

      <div className="min-h-0">
        {selected ? (
          <AgentStudio
            cfg={selected}
            onChange={(p: Partial<AgentConfig>) => updateAgent(uc.id, selected.id, p)}
            fxUsdToEur={fx}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            No agent selected.
          </div>
        )}
      </div>
    </div>
  );
}
