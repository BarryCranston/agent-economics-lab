import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { Plus, ArrowRight } from "lucide-react";
import { useBusinessCase } from "@/state/business-case-context";
import { computePortfolio, fmtEURCompact, fmtEUR, fmtInt, fmtPct } from "@/lib/business-case";
import { Button } from "@/components/ui/button";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Portfolio — Business Case Studio" },
      { name: "description", content: "Cross-use-case rollup of baseline cost, AI cost, savings and payback." },
    ],
  }),
  component: PortfolioPage,
});

function KpiCard({ label, value, accent, sub }: { label: string; value: string; accent?: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4">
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

function PortfolioPage() {
  const { bc, addCase } = useBusinessCase();
  const navigate = useNavigate();
  const portfolio = useMemo(() => computePortfolio(bc), [bc]);

  const onAdd = () => {
    const id = addCase();
    navigate({ to: "/case/$caseId", params: { caseId: id } });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-6xl space-y-6 p-6">
        <div className="flex items-end justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-accent">Portfolio</div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">Business case overview</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Scenario: <span className="text-foreground">{bc.scenarioName}</span> · {bc.cases.length} use case{bc.cases.length === 1 ? "" : "s"} · FX {bc.fxUsdToEur} EUR/USD
            </p>
          </div>
          <Button onClick={onAdd} size="sm">
            <Plus className="mr-1.5 h-3.5 w-3.5" /> New use case
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard label="Annual baseline" value={fmtEURCompact(portfolio.totalAnnualBaseline)} accent="var(--cyan)" sub="without AI" />
          <KpiCard label="Annual AI total" value={fmtEURCompact(portfolio.totalAnnualAi)} accent="var(--amber)" sub="incl. amortized build" />
          <KpiCard
            label="Annual savings"
            value={fmtEURCompact(portfolio.totalAnnualSavings)}
            accent={portfolio.totalAnnualSavings >= 0 ? "var(--emerald)" : "var(--destructive)"}
            sub={fmtPct(portfolio.weightedSavingsPct)}
          />
          <KpiCard
            label="Weighted payback"
            value={portfolio.weightedPaybackMonths === null ? "—" : `${portfolio.weightedPaybackMonths.toFixed(1)} mo`}
            sub={`Net build ${fmtEURCompact(portfolio.totalNetBuild)}`}
          />
        </div>

        <div className="rounded-xl border border-border bg-card/60">
          <div className="grid grid-cols-[1.4fr_0.7fr_0.8fr_1fr_1fr_1fr_0.8fr_0.8fr_auto] gap-3 border-b border-border px-4 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
            <div>Use case</div>
            <div>Kind</div>
            <div className="text-right">Annual cases</div>
            <div className="text-right">Baseline €</div>
            <div className="text-right">AI total €</div>
            <div className="text-right">Savings €</div>
            <div className="text-right">Savings %</div>
            <div className="text-right">Payback</div>
            <div />
          </div>
          {portfolio.byCase.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">No use cases yet.</div>
          ) : portfolio.byCase.map(({ id, name, result }) => {
            const c = bc.cases.find(x => x.id === id)!;
            return (
              <Link
                key={id}
                to="/case/$caseId"
                params={{ caseId: id }}
                className="grid grid-cols-[1.4fr_0.7fr_0.8fr_1fr_1fr_1fr_0.8fr_0.8fr_auto] items-center gap-3 border-b border-border/50 px-4 py-3 text-sm transition hover:bg-muted/40 last:border-b-0"
              >
                <div>
                  <div className="font-medium">{name}</div>
                  <div className="text-[11px] text-muted-foreground capitalize">{c.status}</div>
                </div>
                <div className="text-xs text-muted-foreground">{c.kind}</div>
                <div className="text-numeric text-right">{fmtInt(result.baseline.annualCases)}</div>
                <div className="text-numeric text-right">{fmtEUR(result.baseline.annualCost)}</div>
                <div className="text-numeric text-right text-[color:var(--amber)]">{fmtEUR(result.annualAiTotalEur)}</div>
                <div className="text-numeric text-right" style={{ color: result.annualSavingsEur >= 0 ? "var(--emerald)" : "var(--destructive)" }}>
                  {fmtEUR(result.annualSavingsEur)}
                </div>
                <div className="text-numeric text-right">{fmtPct(result.savingsPct)}</div>
                <div className="text-numeric text-right">{result.paybackMonths === null ? "—" : `${result.paybackMonths.toFixed(1)}mo`}</div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
