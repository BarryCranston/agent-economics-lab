import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import {
  type BusinessCase, type UseCase, type AgentEntry,
  DEFAULT_BUSINESS_CASE, makeUseCase, makeAgent,
} from "@/lib/business-case";

const STORAGE_KEY = "business-case:v1";

interface Ctx {
  bc: BusinessCase;
  setScenarioName: (name: string) => void;
  setFx: (fx: number) => void;
  addCase: () => string;            // returns new case id
  duplicateCase: (id: string) => string | null;
  removeCase: (id: string) => void;
  updateCase: (id: string, patch: Partial<UseCase>) => void;
  addAgent: (caseId: string) => string | null;
  duplicateAgent: (caseId: string, agentId: string) => string | null;
  removeAgent: (caseId: string, agentId: string) => void;
  updateAgent: (caseId: string, agentId: string, patch: Partial<AgentEntry>) => void;
  resetAll: () => void;
  importJson: (raw: string) => boolean;
  exportJson: () => string;
}

const BusinessCaseContext = createContext<Ctx | null>(null);

function loadInitial(): BusinessCase {
  if (typeof window === "undefined") return DEFAULT_BUSINESS_CASE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BUSINESS_CASE;
    const parsed = JSON.parse(raw) as BusinessCase;
    if (!parsed?.cases) return DEFAULT_BUSINESS_CASE;
    return parsed;
  } catch {
    return DEFAULT_BUSINESS_CASE;
  }
}

export function BusinessCaseProvider({ children }: { children: ReactNode }) {
  const [bc, setBc] = useState<BusinessCase>(DEFAULT_BUSINESS_CASE);
  const hydrated = useRef(false);

  // hydrate after mount to avoid SSR mismatch
  useEffect(() => {
    setBc(loadInitial());
    hydrated.current = true;
  }, []);

  // persist (debounced)
  useEffect(() => {
    if (!hydrated.current) return;
    const t = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bc));
      } catch { /* ignore quota */ }
    }, 200);
    return () => clearTimeout(t);
  }, [bc]);

  const setScenarioName = useCallback((scenarioName: string) =>
    setBc(p => ({ ...p, scenarioName })), []);

  const setFx = useCallback((fxUsdToEur: number) =>
    setBc(p => ({ ...p, fxUsdToEur })), []);

  const addCase = useCallback(() => {
    const c = makeUseCase();
    setBc(p => ({ ...p, cases: [...p.cases, c] }));
    return c.id;
  }, []);

  const duplicateCase = useCallback((id: string) => {
    let newId: string | null = null;
    setBc(p => {
      const src = p.cases.find(c => c.id === id);
      if (!src) return p;
      const copy = makeUseCase({
        ...src,
        name: `${src.name} (copy)`,
        agents: src.agents.map(a => makeAgent({ ...a })),
        build: { ...src.build, reuseAssets: src.build.reuseAssets.map(a => ({ ...a })) },
      });
      newId = copy.id;
      return { ...p, cases: [...p.cases, copy] };
    });
    return newId;
  }, []);

  const removeCase = useCallback((id: string) =>
    setBc(p => ({ ...p, cases: p.cases.filter(c => c.id !== id) })), []);

  const updateCase = useCallback((id: string, patch: Partial<UseCase>) =>
    setBc(p => ({
      ...p,
      cases: p.cases.map(c => (c.id === id ? { ...c, ...patch } : c)),
    })), []);

  const addAgent = useCallback((caseId: string) => {
    const agent = makeAgent({ name: "New agent" });
    setBc(p => ({
      ...p,
      cases: p.cases.map(c =>
        c.id === caseId ? { ...c, agents: [...c.agents, agent] } : c,
      ),
    }));
    return agent.id;
  }, []);

  const duplicateAgent = useCallback((caseId: string, agentId: string) => {
    let newId: string | null = null;
    setBc(p => ({
      ...p,
      cases: p.cases.map(c => {
        if (c.id !== caseId) return c;
        const src = c.agents.find(a => a.id === agentId);
        if (!src) return c;
        const copy = makeAgent({ ...src, name: `${src.name} (copy)` });
        newId = copy.id;
        return { ...c, agents: [...c.agents, copy] };
      }),
    }));
    return newId;
  }, []);

  const removeAgent = useCallback((caseId: string, agentId: string) =>
    setBc(p => ({
      ...p,
      cases: p.cases.map(c =>
        c.id === caseId
          ? { ...c, agents: c.agents.filter(a => a.id !== agentId) }
          : c,
      ),
    })), []);

  const updateAgent = useCallback((caseId: string, agentId: string, patch: Partial<AgentEntry>) =>
    setBc(p => ({
      ...p,
      cases: p.cases.map(c =>
        c.id === caseId
          ? {
              ...c,
              agents: c.agents.map(a => (a.id === agentId ? { ...a, ...patch } : a)),
            }
          : c,
      ),
    })), []);

  const resetAll = useCallback(() => setBc(DEFAULT_BUSINESS_CASE), []);

  const exportJson = useCallback(() => JSON.stringify(bc, null, 2), [bc]);

  const importJson = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as BusinessCase;
      if (!parsed?.cases) return false;
      setBc(parsed);
      return true;
    } catch {
      return false;
    }
  }, []);

  const value = useMemo<Ctx>(() => ({
    bc, setScenarioName, setFx,
    addCase, duplicateCase, removeCase, updateCase,
    addAgent, duplicateAgent, removeAgent, updateAgent,
    resetAll, importJson, exportJson,
  }), [
    bc, setScenarioName, setFx,
    addCase, duplicateCase, removeCase, updateCase,
    addAgent, duplicateAgent, removeAgent, updateAgent,
    resetAll, importJson, exportJson,
  ]);

  return (
    <BusinessCaseContext.Provider value={value}>
      {children}
    </BusinessCaseContext.Provider>
  );
}

export function useBusinessCase() {
  const ctx = useContext(BusinessCaseContext);
  if (!ctx) throw new Error("useBusinessCase must be used inside BusinessCaseProvider");
  return ctx;
}

export function useUseCase(id: string | undefined) {
  const ctx = useBusinessCase();
  return useMemo(
    () => (id ? ctx.bc.cases.find(c => c.id === id) ?? null : null),
    [ctx.bc.cases, id],
  );
}
