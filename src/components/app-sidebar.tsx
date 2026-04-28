import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Phone, MessageSquare, Briefcase, Mail, Layers,
  Plus, Copy, Trash2, Download, Upload, BarChart3, FlaskConical,
  type LucideIcon,
} from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBusinessCase } from "@/state/business-case-context";
import type { UseCaseKind } from "@/lib/business-case";

const KIND_ICON: Record<UseCaseKind, LucideIcon> = {
  Voice: Phone,
  Chat: MessageSquare,
  Backoffice: Briefcase,
  Email: Mail,
  Other: Layers,
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const navigate = useNavigate();
  const path = useRouterState({ select: r => r.location.pathname });
  const {
    bc, setScenarioName,
    addCase, duplicateCase, removeCase,
    importJson, exportJson, resetAll,
  } = useBusinessCase();
  const fileRef = useRef<HTMLInputElement>(null);

  const activeCaseId = path.startsWith("/case/") ? path.split("/")[2] : null;

  const onAdd = () => {
    const id = addCase();
    navigate({ to: "/case/$caseId", params: { caseId: id } });
  };
  const onDuplicate = () => {
    if (!activeCaseId) return toast.info("Select a use case first");
    const id = duplicateCase(activeCaseId);
    if (id) navigate({ to: "/case/$caseId", params: { caseId: id } });
  };
  const onDelete = () => {
    if (!activeCaseId) return toast.info("Select a use case first");
    if (bc.cases.length <= 1) return toast.error("Keep at least one use case");
    removeCase(activeCaseId);
    navigate({ to: "/" });
  };
  const onExport = () => {
    const blob = new Blob([exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `business-case-${bc.scenarioName.replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const onImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importJson(String(reader.result));
      toast[ok ? "success" : "error"](ok ? "Imported" : "Invalid JSON");
    };
    reader.readAsText(file);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3">
        {!collapsed ? (
          <div className="space-y-2">
            <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-muted-foreground">
              Business case
            </div>
            <Input
              value={bc.scenarioName}
              onChange={e => setScenarioName(e.target.value)}
              className="h-8 text-sm font-semibold"
              placeholder="Scenario name"
            />
          </div>
        ) : (
          <div className="flex justify-center">
            <FlaskConical className="h-4 w-4 text-primary" />
          </div>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={path === "/"}>
                  <Link to="/" className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    {!collapsed && <span>Portfolio</span>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={path === "/studio"}>
                  <Link to="/studio" className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4" />
                    {!collapsed && <span>Token Studio</span>}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Use Cases</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {bc.cases.map(c => {
                const Icon = KIND_ICON[c.kind];
                return (
                  <SidebarMenuItem key={c.id}>
                    <SidebarMenuButton asChild isActive={activeCaseId === c.id}>
                      <Link
                        to="/case/$caseId"
                        params={{ caseId: c.id }}
                        className="flex items-center gap-2"
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span className="truncate">{c.name}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
              <SidebarMenuItem>
                <SidebarMenuButton onClick={onAdd}>
                  <Plus className="h-4 w-4" />
                  {!collapsed && <span>New use case</span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        {!collapsed ? (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              <Button size="sm" variant="outline" onClick={onDuplicate} className="h-7 text-xs">
                <Copy className="mr-1 h-3 w-3" /> Dup
              </Button>
              <Button size="sm" variant="outline" onClick={onDelete} className="h-7 text-xs">
                <Trash2 className="mr-1 h-3 w-3" /> Del
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Button size="sm" variant="ghost" onClick={onExport} className="h-7 text-xs">
                <Download className="mr-1 h-3 w-3" /> Export
              </Button>
              <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()} className="h-7 text-xs">
                <Upload className="mr-1 h-3 w-3" /> Import
              </Button>
            </div>
            <Button size="sm" variant="ghost" onClick={resetAll} className="h-7 w-full text-[10px] text-muted-foreground">
              Reset to defaults
            </Button>
            <input
              ref={fileRef} type="file" accept="application/json" className="hidden"
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) onImportFile(f);
                e.target.value = "";
              }}
            />
          </div>
        ) : null}
      </SidebarFooter>
    </Sidebar>
  );
}
