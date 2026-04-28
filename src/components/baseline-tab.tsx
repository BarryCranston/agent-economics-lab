import { useBusinessCase } from "@/state/business-case-context";
import { computeBaseline, fmtEUR, fmtInt, type UseCase } from "@/lib/business-case";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { HelpCircle } from "lucide-react";

function Field({
  label, value, onChange, suffix, prefix, hint, step = 1, min = 0,
}: {
  label: string; value: number; onChange: (n: number) => void;
  suffix?: string; prefix?: string; hint?: string; step?: number; min?: number;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Label className="text-sm font-medium">{label}</Label>
        {hint && (
          <span title={hint} className="cursor-help text-muted-foreground">
            <HelpCircle className="h-3 w-3" />
          </span>
        )}
      </div>
      <div className="flex h-10 items-center rounded-md border border-input bg-input/30 focus-within:border-ring">
        {prefix && <span className="px-3 text-sm text-muted-foreground">{prefix}</span>}
        <Input
          type="number"
          value={value}
          onChange={e => onChange(Number(e.target.value) || 0)}
          step={step}
          min={min}
          className="h-full flex-1 border-0 bg-transparent text-numeric shadow-none focus-visible:ring-0"
        />
        {suffix && <span className="px-3 text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

export function BaselineTab({ uc }: { uc: UseCase }) {
  const { updateCase } = useBusinessCase();
  const r = computeBaseline(uc.baseline);
  const set = (patch: Partial<UseCase["baseline"]>) =>
    updateCase(uc.id, { baseline: { ...uc.baseline, ...patch } });

  return (
    <div className="rounded-xl border border-border bg-card/60 p-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Field
          label="Cases per day" hint="Average cases handled per day by the team."
          value={uc.baseline.casesPerDay} onChange={v => set({ casesPerDay: v })}
          suffix="cases"
        />
        <Field
          label="Working days / year" hint="How many days per year the process runs."
          value={uc.baseline.workingDaysPerYear} onChange={v => set({ workingDaysPerYear: v })}
          suffix="days"
        />
        <Field
          label="Minutes per case (today)" hint="Average human handle time without AI."
          value={uc.baseline.minutesPerCase} onChange={v => set({ minutesPerCase: v })}
          suffix="min" step={0.5}
        />
        <Field
          label="FTE hourly cost" hint="Fully-loaded hourly cost of the human worker."
          value={uc.baseline.fteHourlyCost} onChange={v => set({ fteHourlyCost: v })}
          prefix="€" suffix="/hr" step={0.5}
        />
      </div>

      <div className="mt-6 space-y-2 border-t border-border pt-4">
        <Row label="Annual cases" value={fmtInt(r.annualCases)} />
        <Row label="Baseline cost per case" value={fmtEUR(r.costPerCase)} />
        <Row label="Annual baseline cost" value={fmtEUR(r.annualCost)} bold />
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between border-b border-dashed border-border/60 py-1.5 last:border-b-0 ${bold ? "font-semibold" : ""}`}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`text-numeric ${bold ? "text-base text-foreground" : "text-sm text-foreground"}`}>{value}</span>
    </div>
  );
}
