import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { NOTIFICACAO_ICONE } from "@/lib/chat-notify";

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;

/** Notificação nativa; devolve false quando não foi possível exibir (sem suporte/permissão). */
export function showBrowserNotification(title: string, body: string, tag: string, onClick: () => void) {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  try {
    const n = new Notification(title, { body, icon: NOTIFICACAO_ICONE, badge: NOTIFICACAO_ICONE, tag, renotify: true, lang: "pt-BR" } as NotificationOptions);
    n.onclick = () => { window.focus(); onClick(); n.close(); };
    return true;
  } catch {
    return false;
  }
}

/** Permissão de alertas do navegador: só pergunta quando o usuário ainda não decidiu. */
export function useBrowserNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  useEffect(() => { if (notificationsSupported()) setPermission(Notification.permission); }, []);

  const request = useCallback(async () => {
    if (!notificationsSupported()) return;
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") toast.success("Notificações do navegador ativadas!");
      else if (result === "denied") toast.info("As notificações estão bloqueadas. Para receber alertas, libere-as nas configurações do navegador para este site.");
    } catch {
      toast.error("Não foi possível ativar as notificações neste navegador.");
    }
  }, []);

  return { canAsk: permission === "default", request };
}
