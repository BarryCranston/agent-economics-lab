import { useMemo, useState } from "react";
import { AgentCanvas, type NodeKey } from "@/components/agent-canvas";
import { NodeEditor } from "@/components/node-editor";
import { CostDashboard } from "@/components/cost-dashboard";
import { type AgentConfig, computeCost } from "@/lib/agent-types";

interface Props {
  cfg: AgentConfig;
  onChange: (patch: Partial<AgentConfig>) => void;
  /** When provided, displays EUR equivalents alongside USD pricing. */
  fxUsdToEur?: number;
}

/**
 * The full Token Economics Studio for a single agent: canvas + floating editor
 * + cost dashboard. Used standalone on /studio and embedded inside a Use Case.
 */
export function AgentStudio({ cfg, onChange, fxUsdToEur }: Props) {
  const cost = useMemo(() => computeCost(cfg), [cfg]);
  const [active, setActive] = useState<NodeKey | null>(null);

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[1fr_340px]">
      <div className="relative min-h-0 border-r border-border">
        <AgentCanvas cfg={cfg} cost={cost} active={active} onSelect={setActive} />

        {active && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[320px] p-4 md:block">
              <div className="pointer-events-auto relative h-full overflow-y-auto rounded-xl border border-border bg-card/85 p-5 backdrop-blur node-shadow">
                <button
                  onClick={() => setActive(null)}
                  aria-label="Close editor"
                  className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  ✕
                </button>
                <NodeEditor nodeKey={active} cfg={cfg} onChange={onChange} />
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 max-h-[55%] overflow-y-auto border-t border-border bg-card/95 p-5 backdrop-blur md:hidden">
              <button
                onClick={() => setActive(null)}
                aria-label="Close editor"
                className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                ✕
              </button>
              <NodeEditor nodeKey={active} cfg={cfg} onChange={onChange} />
            </div>
          </>
        )}
      </div>

      <aside className="min-h-0 overflow-y-auto bg-card/40 p-5">
        <CostDashboard cfg={cfg} cost={cost} onChange={onChange} fxUsdToEur={fxUsdToEur} />
      </aside>
    </div>
  );
}
