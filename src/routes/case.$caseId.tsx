import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useBusinessCase, useUseCase } from "@/state/business-case-context";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Sparkles } from "lucide-react";
import { BaselineTab } from "@/components/baseline-tab";
import { AgentsTab } from "@/components/agents-tab";
import { BuildTab } from "@/components/build-tab";
import { ResultsTab } from "@/components/results-tab";
import type { UseCaseKind, UseCaseStatus } from "@/lib/business-case";

export const Route = createFileRoute("/case/$caseId")({
  component: CasePage,
  notFoundComponent: () => (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Use case not found. <Link to="/" className="ml-2 text-primary hover:underline">Back to portfolio</Link>
    </div>
  ),
});

function CasePage() {
  const { caseId } = Route.useParams();
  const uc = useUseCase(caseId);
  const { updateCase, bc } = useBusinessCase();
  const [tab, setTab] = useState("baseline");

  if (!uc) throw notFound();

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header card */}
      <div className="shrink-0 border-b border-border bg-card/40 px-6 py-4">
        <div className="mx-auto max-w-6xl space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <Input
                  value={uc.name}
                  onChange={e => updateCase(uc.id, { name: e.target.value })}
                  className="h-9 max-w-md text-lg font-semibold"
                />
                <Select value={uc.kind} onValueChange={(v: UseCaseKind) => updateCase(uc.id, { kind: v })}>
                  <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["Voice","Chat","Backoffice","Email","Other"] as UseCaseKind[]).map(k => (
                      <SelectItem key={k} value={k}>{k}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={uc.status} onValueChange={(v: UseCaseStatus) => updateCase(uc.id, { status: v })}>
                  <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(["draft","modelled","approved"] as UseCaseStatus[]).map(s => (
                      <SelectItem key={s} value={s}>
                        <Badge variant="secondary" className="capitalize">{s}</Badge>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                value={uc.description}
                onChange={e => updateCase(uc.id, { description: e.target.value })}
                rows={2}
                className="resize-none text-sm text-muted-foreground"
              />
            </div>
            <button
              type="button"
              className="hidden shrink-0 items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs text-primary hover:bg-primary/20 sm:flex"
              title="Coming soon"
            >
              <Sparkles className="h-3.5 w-3.5" /> AI: suggest token profile
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-border px-6">
          <div className="mx-auto max-w-6xl">
            <TabsList className="h-10 bg-transparent p-0">
              <TabsTrigger value="baseline" className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Baseline</TabsTrigger>
              <TabsTrigger value="agents"   className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Agent cost</TabsTrigger>
              <TabsTrigger value="build"    className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Build cost</TabsTrigger>
              <TabsTrigger value="results"  className="data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none">Results</TabsTrigger>
            </TabsList>
          </div>
        </div>

        <TabsContent value="baseline" className="m-0 min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl p-6">
            <BaselineTab uc={uc} />
          </div>
        </TabsContent>
        <TabsContent value="agents" className="m-0 min-h-0 flex-1 overflow-hidden">
          <AgentsTab uc={uc} fx={bc.fxUsdToEur} />
        </TabsContent>
        <TabsContent value="build" className="m-0 min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl p-6">
            <BuildTab uc={uc} />
          </div>
        </TabsContent>
        <TabsContent value="results" className="m-0 min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl p-6">
            <ResultsTab uc={uc} fx={bc.fxUsdToEur} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
