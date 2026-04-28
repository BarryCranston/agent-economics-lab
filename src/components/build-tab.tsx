import { useBusinessCase } from "@/state/business-case-context";
import { computeBuild, fmtEUR, type UseCase, type BuildCost, type ReuseAsset } from "@/lib/business-case";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { HelpCircle } from "lucide-react";

const HINTS: Partial<Record<keyof BuildCost, string>> = {
  platformSetup: "Foundational platform, security, observability and CI/CD setup. One-off.",
  annualMaintenance: "Recurring run cost: monitoring, prompt tuning, model upgrades, on-call.",
};

const FIELDS: { key: keyof Omit<BuildCost, "reuseAssets">; label: string; suffix?: string }[] = [
  { key: "assessment",       label: "Assessment & design" },
  { key: "development",      label: "Development" },
  { key: "integration",      label: "Integration" },
  { key: "testing",          label: "Testing & calibration" },
  { key: "platformSetup",    label: "Platform setup" },
  { key: "changeManagement", label: "Change management" },
  { key: "annualMaintenance",label: "Annual maintenance", suffix: "/yr" },
];

function MoneyField({
  label, value, onChange, suffix, hint,
}: {
  label: string; value: number; onChange: (n: number) => void;
  suffix?: string; hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <Label className="text-sm font-medium">{label}</Label>
        {hint && <span title={hint}><HelpCircle className="h-3 w-3 text-muted-foreground" /></span>}
      </div>
      <div className="flex h-10 items-center rounded-md border border-input bg-input/30 focus-within:border-ring">
        <span className="px-3 text-sm text-muted-foreground">€</span>
        <Input
          type="number" min={0} value={value}
          onChange={e => onChange(Number(e.target.value) || 0)}
          className="h-full flex-1 border-0 bg-transparent text-numeric shadow-none focus-visible:ring-0"
        />
        {suffix && <span className="px-3 text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

export function BuildTab({ uc }: { uc: UseCase }) {
  const { updateCase } = useBusinessCase();
  const r = computeBuild(uc.build);

  const set = (patch: Partial<BuildCost>) =>
    updateCase(uc.id, { build: { ...uc.build, ...patch } });

  const toggleAsset = (id: string, enabled: boolean) =>
    set({ reuseAssets: uc.build.reuseAssets.map(a => a.id === id ? { ...a, enabled } : a) });

  const updateAsset = (id: string, patch: Partial<ReuseAsset>) =>
    set({ reuseAssets: uc.build.reuseAssets.map(a => a.id === id ? { ...a, ...patch } : a) });

  return (
    <div className="rounded-xl border border-border bg-card/60 p-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {FIELDS.map(f => (
          <MoneyField
            key={f.key}
            label={f.label}
            suffix={f.suffix}
            hint={HINTS[f.key]}
            value={uc.build[f.key]}
            onChange={v => set({ [f.key]: v } as Partial<BuildCost>)}
          />
        ))}
      </div>

      <div className="mt-8">
        <div className="flex items-center gap-1.5">
          <Label className="text-sm font-medium">Reuse from platform assets</Label>
          <span title="Toggle the platform assets your team already operates. Their reuse value is subtracted from the gross build cost.">
            <HelpCircle className="h-3 w-3 text-muted-foreground" />
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {uc.build.reuseAssets.map(a => (
            <label
              key={a.id}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition ${a.enabled ? "border-emerald-400/40 bg-emerald-400/5" : "border-border bg-card/40 hover:bg-muted/30"}`}
            >
              <Checkbox
                checked={a.enabled}
                onCheckedChange={v => toggleAsset(a.id, v === true)}
                className="mt-0.5"
              />
              <div className="flex-1 space-y-1">
                <Input
                  value={a.name}
                  onChange={e => updateAsset(a.id, { name: e.target.value })}
                  className="h-7 border-0 bg-transparent px-0 text-sm font-medium shadow-none focus-visible:ring-1"
                />
                <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
                  <span>Built</span>
                  <Input
                    type="number" value={a.builtCost}
                    onChange={e => updateAsset(a.id, { builtCost: Number(e.target.value) || 0 })}
                    onClick={e => e.stopPropagation()}
                    className="h-6 w-24 text-numeric"
                  />
                  <span>· reuse value</span>
                  <Input
                    type="number" value={a.reuseValuePerAgent}
                    onChange={e => updateAsset(a.id, { reuseValuePerAgent: Number(e.target.value) || 0 })}
                    onClick={e => e.stopPropagation()}
                    className="h-6 w-24 text-numeric"
                  />
                  <span>/agent</span>
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-2 border-t border-border pt-4">
        <Row label="Gross build cost" value={fmtEUR(r.gross)} />
        <Row label="– Platform reuse savings" value={`-${fmtEUR(r.reuseSavings)}`} accent="var(--emerald)" />
        <Row label="Net build cost" value={fmtEUR(r.net)} bold />
      </div>
    </div>
  );
}

function Row({ label, value, bold, accent }: { label: string; value: string; bold?: boolean; accent?: string }) {
  return (
    <div className={`flex items-baseline justify-between border-b border-dashed border-border/60 py-1.5 last:border-b-0 ${bold ? "font-semibold" : ""}`}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-numeric text-sm" style={{ color: accent ?? "var(--foreground)" }}>{value}</span>
    </div>
  );
}
