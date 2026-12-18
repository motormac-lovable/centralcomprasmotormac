// Contador de mensagens não lidas POR USUÁRIO (card_message_reads), compartilhado entre
// menu, Kanban, Histórico e tela de mensagens. Somente navegador.
import { supabase } from "@/integrations/supabase/client";
import { visibleUnread, type UnreadRow } from "@/lib/chat-notify";

type Scope = { buyerOnly: boolean; fullName: string };
let counts = new Map<string, number>();
let openChat: string | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const subscribeUnread = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const getUnreadMap = () => counts;
export const getOpenChat = () => openChat;
export const setOpenChat = (cardId: string | null) => { openChat = cardId; };
export const resetUnread = () => { seq++; counts = new Map(); emit(); };

/** Recarrega as contagens do usuário logado; leituras antigas não sobrescrevem as mais novas. */
export async function refreshUnread(scope: Scope) {
  const mine = ++seq;
  const { data, error } = await supabase.rpc("my_unread_message_counts");
  if (error || mine !== seq) return;
  counts = visibleUnread((data ?? []) as UnreadRow[], scope);
  emit();
}

/** Zera o contador do card para este usuário na hora e grava a leitura dele. */
export async function markCardRead(cardId: string, userId: string) {
  if (counts.has(cardId)) {
    seq++;
    counts = new Map(counts);
    counts.delete(cardId);
    emit();
  }
  await supabase
    .from("card_message_reads")
    .upsert({ card_id: cardId, user_id: userId, last_read_at: new Date().toISOString() }, { onConflict: "card_id,user_id" });
}
