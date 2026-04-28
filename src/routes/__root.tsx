import { Outlet, Link, createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { BusinessCaseProvider, useBusinessCase } from "@/state/business-case-context";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Business Case Studio — AI Agent Economics" },
      { name: "description", content: "Model AI agents end-to-end: baseline cost, token economics, build cost and ROI across multiple use cases." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "Business Case Studio" },
      { property: "og:description", content: "AI agent business case calculator with token economics, build cost and ROI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function FxControl() {
  const { bc, setFx } = useBusinessCase();
  return (
    <div className="flex items-center gap-2">
      <Label className="font-mono text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
        FX USD→EUR
      </Label>
      <Input
        type="number"
        step="0.01"
        min="0"
        value={bc.fxUsdToEur}
        onChange={e => setFx(Number(e.target.value) || 0)}
        className="h-7 w-20 text-numeric text-xs"
      />
    </div>
  );
}

function RootComponent() {
  return (
    <BusinessCaseProvider>
      <SidebarProvider>
        <div className="flex h-screen w-full bg-background text-foreground">
          <AppSidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card/60 px-3 backdrop-blur">
              <div className="flex items-center gap-2">
                <SidebarTrigger />
                <span className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                  Business Case Studio
                </span>
              </div>
              <FxControl />
            </header>
            <main className="min-h-0 flex-1 overflow-hidden">
              <Outlet />
            </main>
          </div>
        </div>
        <Toaster />
      </SidebarProvider>
    </BusinessCaseProvider>
  );
}
