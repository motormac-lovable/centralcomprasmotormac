// Regras puras das notificações (toasts) — sem dependência de navegador.
export const TOAST_NOVAS_MENSAGENS =
  "💬 Olá, você possui novas mensagens na Central de Compras. Acesse a plataforma para interagir com o comprador.";
export const TOAST_NOVAS_MENSAGENS_COMPRADOR =
  "💬 Olá, você possui novas mensagens na Central de Compras. Acesse a plataforma para interagir com o solicitante.";
export const TOAST_APROVACAO_PENDENTE =
  "🔔 Olá, existe uma ou mais solicitações aguardando aprovação na Central de Compras.";
export const TOAST_MUDANCA_STATUS =
  "🔄 Olá, uma ou mais solicitações de compra mudaram de status. Acompanhe pelo seu histórico na Central de Compras.";
export const TOAST_DURATION_MS = 8000;
export const NOTIFICACAO_TITULO = "Central de Compras Motormac";
export const NOTIFICACAO_ICONE = "/favicon.png";

export type ChatCard = { requester_id: string | null; assigned_to: string | null; buyer_name: string | null };
export type ChatPerson = { id: string; name?: string | null };

const normNome = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Compara nomes de comprador tolerando espaços extras, acentos e nome intermediário omitido. */
export function sameBuyerName(a?: string | null, b?: string | null): boolean {
  const na = normNome(a ?? ""), nb = normNome(b ?? "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  const ta = na.split(" "), tb = nb.split(" ");
  const [curto, longo] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (curto.length < 2) return false;
  let i = 0;
  for (const w of longo) if (w === curto[i]) { i++; if (i === curto.length) return true; }
  return false;
}

/** Papéis dinâmicos a partir do próprio card (não do perfil cadastrado). */
export const isSolicitante = (p: ChatPerson, c: ChatCard) => !!c.requester_id && p.id === c.requester_id;
export const isComprador = (p: ChatPerson, c: ChatCard) =>
  (!!c.assigned_to && p.id === c.assigned_to) ||
  sameBuyerName(p.name, c.buyer_name);

/** Via dupla: solicitante→comprador; comprador→solicitante; terceiro→ambos. */
export function shouldNotifyChat(sender: ChatPerson, me: ChatPerson, card: ChatCard): boolean {
  if (sender.id === me.id) return false;
  const meSol = isSolicitante(me, card), meComp = isComprador(me, card);
  if (isSolicitante(sender, card)) return meComp;
  if (isComprador(sender, card)) return meSol;
  return meSol || meComp;
}

export function chatToastText(me: ChatPerson, card: ChatCard) {
  return isComprador(me, card) && !isSolicitante(me, card) ? TOAST_NOVAS_MENSAGENS_COMPRADOR : TOAST_NOVAS_MENSAGENS;
}

/** Trecho curto da mensagem para o aviso. */
export function trechoMensagem(body: string, max = 90) {
  const t = body.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Aviso interno (canto da tela) de nova mensagem. */
export function avisoMensagem(codigo: string | null | undefined, remetente: string, body: string) {
  return {
    titulo: `Nova mensagem — Solicitação #${codigo || "—"}`,
    corpo: `${remetente || "Usuário"}: "${trechoMensagem(body)}"`,
  };
}

/** Texto da notificação do navegador para novas mensagens. */
export function notificacaoMensagem(remetente: string, me: ChatPerson, card: ChatCard) {
  const alvo = isComprador(me, card) && !isSolicitante(me, card) ? "solicitante" : "comprador";
  return `Olá, você possui novas mensagens de: ${remetente || "Usuário"}, na Central de Compras. Acesse as mensagens e interaja com o ${alvo}.`;
}

/** Textos das movimentações avisadas individualmente; null = sem texto próprio. */
export function avisoMovimentacao(status: string, codigo: string | null | undefined, numeroPedido?: string | null) {
  const c = `#${codigo || "—"}`;
  if (status === "em_cotacao")
    return { titulo: `Solicitação ${c} em cotação`, corpo: `A solicitação ${c} entrou em cotação. O comprador responsável iniciou a cotação de preços.` };
  if (status === "aguardando_aprovacao")
    return { titulo: `Solicitação ${c} aguardando aprovação`, corpo: `A solicitação ${c} foi enviada para aprovação e aguarda a decisão do aprovador.` };
  if (status === "pedidos_gerados")
    return {
      titulo: `Cotação aprovada — Solicitação ${c}`,
      corpo: numeroPedido
        ? `A cotação da solicitação ${c} foi aprovada. Pedido de Compra gerado: ${numeroPedido}.`
        : `A cotação da solicitação ${c} foi aprovada e o pedido foi gerado.`,
    };
  return null;
}

export type UnreadMessage = { sender_id: string; created_at: string; read_at?: string | null };
/**
 * Não lidas POR USUÁRIO: só mensagens de terceiros posteriores à última leitura dele.
 * Sem registro próprio, valem todas as de terceiros (as antigas já lidas no modelo global ficam lidas).
 */
export function countUnread(messages: UnreadMessage[], userId: string, lastReadAt: string | null | undefined) {
  return messages.filter((m) =>
    m.sender_id !== userId && (lastReadAt ? new Date(m.created_at).getTime() > new Date(lastReadAt).getTime() : !m.read_at),
  ).length;
}

export type UnreadRow = { card_id: string; unread: number; buyer_name: string | null; i_sent: boolean };
/** Mesmo recorte da tela de mensagens: comprador vê as suas, a fila geral e as que participou. */
export function visibleUnread(rows: UnreadRow[], scope: { buyerOnly: boolean; fullName: string }) {
  const map = new Map<string, number>();
  for (const r of rows) {
    if (r.unread <= 0) continue;
    const mine = !r.buyer_name || sameBuyerName(r.buyer_name, scope.fullName) || r.i_sent;
    if (!scope.buyerOnly || mine) map.set(r.card_id, r.unread);
  }
  return map;
}
