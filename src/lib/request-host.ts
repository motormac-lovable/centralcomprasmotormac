import { useEffect, useState } from "react";

// Endereços onde a abertura de novas solicitações está inativa.
// Kanban, cotações, aprovações e demais telas continuam funcionando nesses endereços.
export const HOSTS_FORMULARIOS_INATIVOS = ["centralcomprasmotormac.lovable.app"] as const;
export const LINK_INTERNO = "http://compras.motormac.local/";
export const MSG_FORMULARIO_INATIVO =
  "A abertura de solicitações neste endereço foi desativada. Utilize o link interno http://compras.motormac.local/";

export function formulariosInativosNoHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  return (HOSTS_FORMULARIOS_INATIVOS as readonly string[]).includes(h);
}

export function formulariosInativosAqui(): boolean {
  return typeof window !== "undefined" && formulariosInativosNoHost(window.location.hostname);
}

export function useFormulariosInativos(): boolean {
  const [inativo, setInativo] = useState(false);
  useEffect(() => setInativo(formulariosInativosAqui()), []);
  return inativo;
}
