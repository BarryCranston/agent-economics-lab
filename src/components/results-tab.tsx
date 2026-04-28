import { useMemo } from "react";
import { useBusinessCase } from "@/state/business-case-context";
import { computeUseCase, fmtEUR, fmtEURCompact, fmtPct, type UseCase } from "@/lib/business-case";
import { computeCostBreakdown } from "@/lib/agent-types";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip,
  CartesianGrid, BarChart, Bar, Legend,
} from "recharts";

function Kpi({ label, value, accent, sub }: { label: string; value: string; accent?: string; sub?: string }) {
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

export function ResultsTab({ uc, fx }: { uc: UseCase; fx: number }) {
  const { updateCase, updateAgent } = useBusinessCase();
  const r = useMemo(() => computeUseCase(uc, fx), [uc, fx]);

  const volumeCurveOn = uc.agents.some(a => a.enabled && a.volumeCachingEnabled);

  // Aggregate monthly per-task curve (EUR) across enabled agents
  const monthlyCurve = useMemo(() => {
    if (!volumeCurveOn) return null;
    const months: { month: string; perTaskEur: number }[] = [];
    const enabled = uc.agents.filter(a => a.enabled);
    for (let m = 0; m < 12; m++) {
      let totalUsd = 0;
      for (const a of enabled) {
        const breakdown = computeCostBreakdown({ ...a, volumeCachingEnabled: true });
        totalUsd += breakdown.monthlyPerTask?.[m] ?? breakdown.perTask;
      }
      months.push({ month: `M${m + 1}`, perTaskEur: totalUsd * fx });
    }
    return months;
  }, [uc.agents, fx, volumeCurveOn]);

  const horizon = Math.max(uc.amortizationYears + 2, 5);
  const cashflow = useMemo(() => {
    const data: { year: string; baseline: number; ai: number; cumulative: number }[] = [];
    let cumulative = 0;
    for (let y = 0; y <= horizon; y++) {
      const baselineYear = r.baseline.annualCost * y;
      // AI: pay net build at year 0, then variable + maintenance every year
      const aiYear =
        (y === 0 ? r.build.net : 0) +
        (r.annualAgentVariableEur + r.annualMaintenanceEur) * y;
      cumulative = baselineYear - aiYear;
      data.push({
        year: `Y${y}`,
        baseline: baselineYear,
        ai: aiYear,
        cumulative,
      });
    }
    return data;
  }, [r, horizon]);

  const perCaseData = [
    { name: "Per case", baseline: r.baseline.costPerCase, ai: r.costPerCaseAi },
  ];

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card/60 p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex-1">
          <Label className="text-sm font-medium">Amortization period</Label>
          <p className="text-xs text-muted-foreground">Net build cost is spread evenly across this many years.</p>
        </div>
        <div className="flex items-center gap-4 md:w-1/2">
          <Slider
            value={[uc.amortizationYears]}
            min={1} max={7} step={1}
            onValueChange={([v]) => updateCase(uc.id, { amortizationYears: v })}
            className="flex-1"
          />
          <div className="text-numeric w-16 text-right text-lg font-semibold">{uc.amortizationYears}y</div>
        </div>
      </div>

      {/* Volume caching toggle */}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card/60 p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex-1">
          <Label className="text-sm font-medium">Volume caching curve</Label>
          <p className="text-xs text-muted-foreground">
            Model how cross-task prompt cache hit rate ramps with daily volume. Improves the per-year aggregate for high-volume agents.
          </p>
        </div>
        <Switch
          checked={volumeCurveOn}
          onCheckedChange={(v) => {
            uc.agents.forEach(a => updateAgent(uc.id, a.id, { volumeCachingEnabled: v }));
          }}
        />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label="Annual baseline" value={fmtEURCompact(r.baseline.annualCost)} accent="var(--cyan)" sub="without AI" />
        <Kpi label="Annual AI total" value={fmtEURCompact(r.annualAiTotalEur)} accent="var(--amber)" sub={`incl. ${fmtEURCompact(r.amortizedBuildEur)} amortized build`} />
        <Kpi label="Annual savings" value={fmtEURCompact(r.annualSavingsEur)} accent={r.annualSavingsEur >= 0 ? "var(--emerald)" : "var(--destructive)"} sub={fmtPct(r.savingsPct)} />
        <Kpi label="Payback" value={r.paybackMonths === null ? "—" : `${r.paybackMonths.toFixed(1)} mo`} sub={`Net build ${fmtEURCompact(r.build.net)}`} />
        <Kpi label="AI cost / case" value={fmtEUR(r.costPerCaseAi)} sub={`vs. ${fmtEUR(r.baseline.costPerCase)} baseline`} />
      </div>

      {/* Per-case bar */}
      <div className="rounded-xl border border-border bg-card/60 p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Per case · with vs. without AI</div>
        <div className="mt-3 h-[160px]">
          <ResponsiveContainer>
            <BarChart data={perCaseData} layout="vertical" margin={{ top: 8, right: 24, bottom: 8, left: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tickFormatter={v => `€${v.toFixed(2)}`} stroke="var(--muted-foreground)" fontSize={11} />
              <YAxis type="category" dataKey="name" hide />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }}
                formatter={(v: number) => fmtEUR(v)}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="baseline" name="Baseline (FTE)" fill="var(--cyan)" radius={[0, 4, 4, 0]} />
              <Bar dataKey="ai" name="With AI (incl. amortized build)" fill="var(--amber)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Cumulative cashflow */}
      <div className="rounded-xl border border-border bg-card/60 p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Cumulative savings · {horizon}-year horizon</div>
        <div className="mt-3 h-[260px]">
          <ResponsiveContainer>
            <LineChart data={cashflow} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="year" stroke="var(--muted-foreground)" fontSize={11} />
              <YAxis tickFormatter={v => fmtEURCompact(v)} stroke="var(--muted-foreground)" fontSize={11} width={70} />
              <Tooltip
                contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }}
                formatter={(v: number) => fmtEUR(v)}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="baseline" name="Baseline cumulative" stroke="var(--cyan)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="ai" name="AI cumulative (build + run)" stroke="var(--amber)" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="cumulative" name="Net savings" stroke="var(--emerald)" dot={{ r: 3 }} strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Volume warming curve */}
      {monthlyCurve && (
        <div className="rounded-xl border border-border bg-card/60 p-5">
          <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Effective AI cost per case · 12-month warming
          </div>
          <div className="mt-3 h-[200px]">
            <ResponsiveContainer>
              <LineChart data={monthlyCurve} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} />
                <YAxis tickFormatter={v => fmtEUR(v)} stroke="var(--muted-foreground)" fontSize={11} width={70} />
                <Tooltip
                  contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }}
                  formatter={(v: number) => fmtEUR(v)}
                />
                <Line type="monotone" dataKey="perTaskEur" name="Per case (EUR)" stroke="var(--emerald)" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Cross-task cache hit rate ramps from baseline toward 95% as daily volume warms the KV cache.
          </p>
        </div>
      )}

      {/* Sensitivity */}
      <div className="rounded-xl border border-border bg-card/60 p-5">
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Sensitivity</div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-2">
          <SensitivityRow label="Volume −20% / +20%" base={r.baseline.annualCost} variable={r.annualAgentVariableEur} fixed={r.annualMaintenanceEur + r.amortizedBuildEur} factor={0.2} mode="volume" />
          <SensitivityRow label="FX −20% / +20%" base={r.baseline.annualCost} variable={r.annualAgentVariableEur} fixed={r.annualMaintenanceEur + r.amortizedBuildEur} factor={0.2} mode="fx" />
        </div>
      </div>
    </div>
  );
}

function SensitivityRow({
  label, base, variable, fixed, factor, mode,
}: {
  label: string; base: number; variable: number; fixed: number; factor: number;
  mode: "volume" | "fx";
}) {
  // volume scales both base and variable; fx scales only variable
  const lowAi  = mode === "volume" ? variable * (1 - factor) + fixed : variable * (1 - factor) + fixed;
  const highAi = mode === "volume" ? variable * (1 + factor) + fixed : variable * (1 + factor) + fixed;
  const lowBase  = mode === "volume" ? base * (1 - factor) : base;
  const highBase = mode === "volume" ? base * (1 + factor) : base;
  return (
    <div className="rounded-md border border-border bg-card/40 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-baseline justify-between">
        <span className="font-mono text-[10px] uppercase text-muted-foreground">low → high</span>
        <span className="text-numeric text-sm">
          {fmtEURCompact(lowBase - lowAi)} → {fmtEURCompact(highBase - highAi)}
        </span>
      </div>
    </div>
  );
}
