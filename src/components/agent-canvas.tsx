import { useMemo } from "react";
import {
  Brain, Wrench, Database, Repeat, Zap,
  FileCode, MessageSquare, Send,
  type LucideIcon,
} from "lucide-react";
import { type AgentConfig, type CostBreakdown, fmtTokens } from "@/lib/agent-types";
import { cn } from "@/lib/utils";

export type NodeKey =
  | "systemPrompt" | "context" | "output" | "tools" | "rag" | "memory"
  | "reflection" | "cache";

interface NodeDef {
  key: NodeKey;
  label: string;
  icon: LucideIcon;
  accent: string; // css var
  /** "input" / "output" payloads consume tokens and get a dotted connector to the agent.
   *  "modifier" nodes change pricing/volume but don't add a token payload. */
  flow: "input" | "output" | "modifier";
  summary: (cfg: AgentConfig, cost: CostBreakdown) => string;
  hint: (cfg: AgentConfig) => string;
}

const NODES: NodeDef[] = [
  {
    key: "systemPrompt", label: "System Prompt", icon: FileCode, accent: "var(--cyan)", flow: "input",
    summary: (cfg) => `${fmtTokens(cfg.systemPromptTokens)} tokens`,
    hint: () => "Instructions & persona",
  },
  {
    key: "context", label: "Context", icon: MessageSquare, accent: "var(--violet)", flow: "input",
    summary: (cfg) => `${fmtTokens(cfg.userInputTokens)} tokens`,
    hint: () => "User input per task",
  },
  {
    key: "output", label: "Output", icon: Send, accent: "var(--amber)", flow: "output",
    summary: (cfg) => `${fmtTokens(cfg.outputTokens)} tokens`,
    hint: () => "Generated response budget",
  },
  {
    key: "tools", label: "Tools", icon: Wrench, accent: "var(--rose)", flow: "input",
    summary: (cfg) => `${cfg.toolCallsPerTask}× · ${fmtTokens(cfg.avgToolResponseTokens)} avg`,
    hint: () => "Function calls per task",
  },
  {
    key: "rag", label: "RAG", icon: Database, accent: "var(--magenta)", flow: "input",
    summary: (cfg) => cfg.ragEnabled ? `${cfg.ragChunks} chunks · ${fmtTokens(cfg.ragChunkTokens)}` : "off",
    hint: () => "Retrieved chunks injected as context",
  },
  {
    key: "memory", label: "Memory", icon: Brain, accent: "var(--emerald)", flow: "input",
    summary: (cfg) => cfg.memoryEnabled ? `${fmtTokens(cfg.memoryContextTokens)} ctx` : "off",
    hint: () => "Persistent agent state",
  },
  {
    key: "reflection", label: "Reflection", icon: Repeat, accent: "var(--amber)", flow: "modifier",
    summary: (cfg) => `${cfg.reasoningSteps} steps · ${cfg.reflectionLoops} loops`,
    hint: () => "Multi-step reasoning passes",
  },
  {
    key: "cache", label: "Cache", icon: Zap, accent: "var(--emerald)", flow: "modifier",
    summary: (cfg) => `${Math.round(cfg.cacheHitRate * 100)}% hit rate`,
    hint: () => "Prompt cache savings",
  },
];

interface Props {
  cfg: AgentConfig;
  cost: CostBreakdown;
  active: NodeKey | null;
  onSelect: (k: NodeKey) => void;
}

export function AgentCanvas({ cfg, cost, active, onSelect }: Props) {
  // Split nodes: payloads orbit the agent, modifiers stack on the left.
  const payloadNodes = NODES.filter(n => n.flow !== "modifier");
  const modifierNodes = NODES.filter(n => n.flow === "modifier");

  const positions = useMemo(() => {
    return payloadNodes.map((_, i) => {
      const angle = (i / payloadNodes.length) * Math.PI * 2 - Math.PI / 2;
      const r = 36; // radius %
      return {
        left: `${52 + r * Math.cos(angle)}%`,
        top: `${50 + r * Math.sin(angle) * 0.78}%`,
        angle,
      };
    });
  }, [payloadNodes.length]);

  return (
    <div className="relative h-full w-full overflow-hidden grid-bg">
      {/* Connector lines — one color per payload node */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        {positions.map((p, i) => {
          const node = payloadNodes[i];
          return (
            <line
              key={node.key}
              x1="52%" y1="50%"
              x2={p.left} y2={p.top}
              stroke={node.accent}
              strokeWidth={active === node.key ? 1.8 : 1.2}
              strokeDasharray="3 6"
              className={active === node.key ? "animate-dash" : ""}
              opacity={active && active !== node.key ? 0.25 : 0.85}
            />
          );
        })}
      </svg>

      {/* Pulsing rings under agent */}
      <div className="pointer-events-none absolute left-[52%] top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="absolute -inset-24 rounded-full border border-primary/20 animate-pulse-ring" />
        <div className="absolute -inset-40 rounded-full border border-primary/10 animate-pulse-ring [animation-delay:600ms]" />
        <div className="absolute -inset-60 rounded-full border border-primary/5 animate-pulse-ring [animation-delay:1200ms]" />
      </div>

      {/* Agent core */}
      <button
        onClick={() => onSelect("context")}
        className="absolute left-[52%] top-1/2 -translate-x-1/2 -translate-y-1/2 group"
      >
        <div className="agent-glow flex h-40 w-40 flex-col items-center justify-center rounded-full bg-card text-center transition-transform group-hover:scale-105">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-primary/80">Agent</div>
          <div className="mt-1 px-3 text-base font-semibold leading-tight text-foreground">
            {cfg.name}
          </div>
          <div className="mt-2 text-numeric text-xs text-muted-foreground">
            {fmtTokens(cost.llmInputTokens + cost.llmOutputTokens)} tok/task
          </div>
        </div>
      </button>

      {/* Modifier rail — non-payload controls stacked on the left.
          Hidden while the editor widget is open to avoid overlap. */}
      <div
        className={cn(
          "absolute left-4 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-3 transition-opacity duration-200",
          active && "pointer-events-none opacity-0",
        )}
      >
        <div className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground pl-1">
          Modifiers
        </div>
        {modifierNodes.map((node) => {
          const Icon = node.icon;
          const isActive = active === node.key;
          const dim = active && !isActive;
          return (
            <button
              key={node.key}
              onClick={() => onSelect(node.key)}
              className={cn(
                "transition-all duration-300 text-left",
                dim && "opacity-50",
              )}
            >
              <div
                className={cn(
                  "node-shadow flex w-40 items-center gap-2.5 rounded-lg border bg-card/80 px-2.5 py-2 backdrop-blur",
                  "transition-all hover:-translate-y-0.5 hover:border-primary/60",
                  isActive && "border-primary ring-2 ring-primary/40",
                  !isActive && "border-[color:var(--node-border)]",
                )}
              >
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: `color-mix(in oklab, ${node.accent} 18%, transparent)`, color: node.accent }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    {node.label}
                  </div>
                  <div className="text-numeric text-xs font-semibold text-foreground truncate">
                    {node.summary(cfg, cost)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Payload nodes orbiting the agent */}
      {payloadNodes.map((node, i) => {
        const Icon = node.icon;
        const isActive = active === node.key;
        const dim = active && !isActive;
        return (
          <button
            key={node.key}
            onClick={() => onSelect(node.key)}
            style={{ left: positions[i].left, top: positions[i].top }}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300",
              dim && "opacity-50",
            )}
          >
            <div
              className={cn(
                "node-shadow group flex w-44 flex-col gap-1.5 rounded-xl border bg-card p-3 text-left",
                "transition-all hover:-translate-y-0.5 hover:border-primary/60",
                isActive && "border-primary ring-2 ring-primary/40",
                !isActive && "border-[color:var(--node-border)]",
              )}
            >
              <div className="flex items-center justify-between">
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-md"
                  style={{ backgroundColor: `color-mix(in oklab, ${node.accent} 18%, transparent)`, color: node.accent }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                  0{i + 1}
                </span>
              </div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                {node.label}
              </div>
              <div className="text-numeric text-sm font-semibold text-foreground truncate">
                {node.summary(cfg, cost)}
              </div>
              <div className="text-[10px] text-muted-foreground/80 truncate">
                {node.hint(cfg)}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export { NODES };
