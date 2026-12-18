import { useUnreadCount } from "@/hooks/useUnreadMessages";

/** Contador vermelho de mensagens não lidas do usuário logado naquele card. */
export function UnreadBadge({ cardId, className = "" }: { cardId: string; className?: string }) {
  const n = useUnreadCount(cardId);
  if (n <= 0) return null;
  return (
    <span
      title={`${n} mensagem(ns) não lida(s)`}
      aria-label={`${n} mensagem(ns) não lida(s)`}
      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ${className}`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
