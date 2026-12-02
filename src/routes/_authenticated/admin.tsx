import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [
    { title: "Administração — Central de Compras Motormac" },
    { name: "description", content: "Administração e relatórios da Central de Compras Motormac." },
    { property: "og:title", content: "Administração — Central de Compras Motormac" },
    { property: "og:description", content: "Administração e relatórios da Central de Compras Motormac." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Outlet />,
});
