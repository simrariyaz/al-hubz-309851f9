import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SiteShell } from "@/components/restaurant/site-shell";
export const Route = createFileRoute("/admin")({
  component: () => (
    <SiteShell>
      <main className="container-page content-page">
        <Outlet />
      </main>
    </SiteShell>
  ),
});
