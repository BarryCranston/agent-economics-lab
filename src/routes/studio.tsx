import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AgentStudio } from "@/components/agent-studio";
import { type AgentConfig, DEFAULT_AGENT } from "@/lib/agent-types";
import { useBusinessCase } from "@/state/business-case-context";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Token Economics Studio" },
      { name: "description", content: "Visual token economics for a single AI agent: prompts, RAG, tools, memory, caching." },
    ],
  }),
  component: StudioPage,
});

function StudioPage() {
  const { bc } = useBusinessCase();
  const [cfg, setCfg] = useState<AgentConfig>(DEFAULT_AGENT);
  const patch = (p: Partial<AgentConfig>) => setCfg(c => ({ ...c, ...p }));
  return (
    <div className="h-full">
      <AgentStudio cfg={cfg} onChange={patch} fxUsdToEur={bc.fxUsdToEur} />
    </div>
  );
}
