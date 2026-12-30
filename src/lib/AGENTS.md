# News sources

- News page and market ticker share loadAgroNews (Google/Bing RSS), without Marketaux or AI translation; quote cache is independent of news to avoid key-gated rates and stale news timestamps.

# Receipt permissions

- Extend podeRegistrarRecebimento for literal buyer (all purchases) and comprador_setorial (requester/responsible only); use compradorResponsavel for assigned_to or verified profile name in UI and server. The sole cross-user sectoral receipt exception requires both isSectoralSupportAccount(exact email) and isCardSetorial(card.data) in UI and server; never grant it from the role alone or to official-flow cards. isOfficialBuyer must test the literal buyer role, not the inclusive isBuyer flag, to avoid widening sectoral authority. Keep the existing receipt table and automatic Pipefy call unchanged; require NF, boleto when applicable and saved payment data, never XML. Preserve legacy XML data without exposing its removed field.

# Unread messages and alerts

- Unread messages are per user: card_message_reads + my_unread_message_counts feed the unread-messages.ts store (menu, Kanban, history, chat); never write card_messages.read_at, which would clear other users' badges. Real-time alert texts and rules stay in chat-notify.ts, delivered by useToastNotifications (toast when visible, browser notification when hidden).

# Dashboard indicators

- Dashboard indicators are computed read-only in browser-safe src/lib/dashboard-metrics.ts from card_status_events (append-only log written by a non-blocking AFTER trigger) with observations as fallback for older history; it must never write cards or influence transitions.

# Company branches

- FILIAIS_FISCAIS in src/lib/filiais-fiscais.ts is the single company/branch source for Purchase Order issuance, Pipefy protocol De/Para (mapping CNPJ to form option only), and request-form validation; never add a duplicate company/CNPJ list.
