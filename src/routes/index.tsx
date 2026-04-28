import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AgentCanvas, type NodeKey } from "@/components/agent-canvas";
import { NodeEditor } from "@/components/node-editor";
import { CostDashboard } from "@/components/cost-dashboard";
import {
  type AgentConfig, DEFAULT_AGENT, computeCost, fmtUSD,
} from "@/lib/agent-types";
import { Button } from "@/components/ui/button";
import { RotateCcw, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Token Economics — AI Agent Cost Estimator" },
      { name: "description", content: "Visually model AI agent parameters and capabilities to estimate token economics and project the real cost of agent work." },
      { property: "og:title", content: "Token Economics — AI Agent Cost Estimator" },
      { property: "og:description", content: "Visually model AI agent parameters and capabilities to estimate token economics and project costs." },
    ],
  }),
  component: Index,
});

function Index() {
  const [cfg, setCfg] = useState<AgentConfig>(DEFAULT_AGENT);
  const [active, setActive] = useState<NodeKey | null>(null);

  const cost = useMemo(() => computeCost(cfg), [cfg]);
  const patch = (p: Partial<AgentConfig>) => setCfg(c => ({ ...c, ...p }));

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-card/60 px-5 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/15 text-primary">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight">Token Economics Studio</h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
              Agent cost simulation
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-6 pr-2">
            <div className="text-right">
              <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">per task</div>
              <div className="text-numeric text-sm text-primary">{fmtUSD(cost.perTask)}</div>
            </div>
            <div className="text-right">
              <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">per month</div>
              <div className="text-numeric text-sm text-accent">{fmtUSD(cost.perMonth)}</div>
            </div>
          </div>
          <Button
            variant="outline" size="sm"
            onClick={() => setCfg(DEFAULT_AGENT)}
            className="font-mono text-xs"
          >
            <RotateCcw className="mr-1.5 h-3 w-3" /> Reset
          </Button>
        </div>
      </header>

      {/* Main 3-pane layout */}
      <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-[1fr_340px]">
        <div className="relative min-h-0 border-r border-border">
          <AgentCanvas cfg={cfg} cost={cost} active={active} onSelect={setActive} />

          {active && (
            <>
              {/* Floating editor panel (left) */}
              <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[320px] p-4 md:block">
                <div className="pointer-events-auto relative h-full overflow-y-auto rounded-xl border border-border bg-card/85 p-5 backdrop-blur node-shadow">
                  <button
                    onClick={() => setActive(null)}
                    aria-label="Close editor"
                    className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    ✕
                  </button>
                  <NodeEditor nodeKey={active} cfg={cfg} onChange={patch} />
                </div>
              </div>

              {/* Mobile editor */}
              <div className="absolute inset-x-0 bottom-0 max-h-[55%] overflow-y-auto border-t border-border bg-card/95 p-5 backdrop-blur md:hidden">
                <button
                  onClick={() => setActive(null)}
                  aria-label="Close editor"
                  className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  ✕
                </button>
                <NodeEditor nodeKey={active} cfg={cfg} onChange={patch} />
              </div>
            </>
          )}
        </div>

        {/* Right dashboard */}
        <aside className="min-h-0 overflow-y-auto bg-card/40 p-5">
          <CostDashboard cfg={cfg} cost={cost} onChange={patch} />
        </aside>
      </div>
    </div>
  );
}
