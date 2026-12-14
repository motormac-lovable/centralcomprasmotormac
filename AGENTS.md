<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Share the requests table through RequestsHistoryView between personal requests and owner history so their actions and document presentation stay identical; preserve other history audiences.
- Keep cost-center options and exact code-description validation in one browser-safe catalog, shared by the requester block and creation guard; persist both fields in the existing request data JSON without coupling them to approval departments or transitions.
- Keep manual order-entry validation in the browser-safe kanban-order-entry module and apply it only to manual Kanban handlers; approval RPC and ERP transitions remain independent to preserve existing approval authority.
- Keep the owner-only protected-user list and admin eligibility rule in src/lib/protected-users.ts mirrored by app_private.is_protected_user / is_admin_eligible in the database; server functions use the service role, so they must check it explicitly besides RLS. Admin revocation on inactivation lives in a profiles trigger so every inactivation path applies it.
- Receipt confirmation (thumbs up/down) is stored only in kanban_cards.data.recebimento via the registrarRecebimento server function, which verifies the caller (requester, owner, admin, or approver whose departments include the card cost-center description, via podeRegistrarRecebimento) and Pedidos Gerados + NF/Boleto/XML; it never changes status, approvals or Kanban rules.
- Pipefy payment protocol (runs only after recebimento "confirmado", via pipefy-protocolo.server.ts called by registrarRecebimento or the Protocolo tab; saving dados_pagamento releases the receipt step): De/Para rules live in browser-safe src/lib/pipefy-depara.ts + pipefy-payload.ts; payment data is stored only in kanban_cards.data.dados_pagamento and protocol result in data.protocolo_pipefy, written by pipefy.functions.ts (buyer/admin/owner checked server-side, Pedidos Gerados only); never changes status, approvals or transitions.
- Normalize document due dates with pagamento.ts and map each installment to its verified public-form field in pipefy-payload.ts; this avoids invented dates and mismatched installment order.
- Normalize notification and protocol failures with error-messages.ts before display or persistence; external provider messages must not bypass localization.
- Keep the Protocolo table synced from kanban_cards through a unique, cleaned-up realtime subscription and focus/online/visible polling recovery; all sending paths persist to the same data.protocolo_pipefy source, so stale requests must not overwrite newer reads.
- Derive Protocolo readiness through browser-safe situacaoProtocolo using montarCamposPipefy's sending requirements, so missing data is shown and the send button stays disabled without changing server authority.
- Upload Pipefy attachments through pipefy-attachments.ts using objectName, contentType and contentLength plus the PUT MIME header; reject lost filenames to preserve original extensions and bytes without changing Central download rules.
- Purchase orders (PC numbers, PDF, supplier e-mail) live in purchase-order-number.ts, filiais-fiscais.ts, purchase-order-pdf.ts (browser-safe) and purchase-order.server.ts; they write only kanban_cards.data.pedido_compra plus a history note, never status/approvals, and skip Contratos so Kanban rules stay intact.
- Approved quotations go directly to generated orders through the existing approval RPC; approval.functions.ts awaits existing purchase-order issuance, while a database compatibility trigger redirects the retired approved-quotations status without changing approval authority. Keep this database change in versioned migrations so internal installations receive it too; patch only the RPC destination, never replace its authorization logic.
- Payment block lives inside the green invoice section (NF → XML → condição); the boleto upload renders only for Boleto via a render slot, "parcelado" is an optional flag (legacy "Parcelado" still read), and Pix goes to Pipefy as Depósito + Código Pix with the payee in observations because the form has no Pix option.
- Browser identifiers and clipboard actions use browser-compat.ts on internal HTTP origins; realtime instance names use React useId, avoiding HTTPS-only APIs without weakening identifier entropy.
- Rateio (Compras, Materiais, Frete; never Contratos) lives in browser-safe src/lib/rateio.ts: flag + document in kanban_cards.data (tem_rateio, rateio_arquivo, also listed in files); when valid it replaces the Centro de Custo requirement in the form, createCard guard and Pipefy payload (tipo_de_lan_amento "Rateio" + planilha_rateio upload), never touching status, approvals or transitions.
- Contract-only directorial actions use contract_director_action through contratos.functions.ts, with row locks and verified caller authority; keep subtype rules in contratos.ts and reuse existing attachment controls to preserve all other categories and download rules.
- Run unit tests with vitest.config.ts without the Start RPC transform so mocked server handlers are exercised directly instead of generated transport stubs.
- All outgoing e-mail goes through sendRawEmail in src/lib/mail-transport.server.ts, which picks Gmail (connector) or manual SMTP from public.email_settings (edited in Admin, server-only table); keeps one switch for every notification path.
- Keep the Kanban visual period default in browser-safe kanban-period.ts, separate from the production data cutoff, so changing the initial filter never changes stored data or access rules.
- New-request forms are disabled per hostname via browser-safe src/lib/request-host.ts (Hub, FormShell, createCard); only the public Lovable host is listed so the internal compras.motormac.local install and Kanban/approvals stay fully active.
- Material→buyer reassignment lives in public.material_buyer_overrides (admin/owner write) and material_buyer_suggestions (buyers propose, admin approves); getCompradoraByCodigo consults overrides loaded via material-buyers.ts before the Apollo sheet, so the spreadsheet stays the untouched default.
- Compra Setorial: sectoral_material_flags + src/lib/sectoral.ts, enforced by validate_sectoral_flow trigger; never touches approvals.
- Quote freight: Supplier.frete, already inside Supplier.valor (supplier-freight.ts), so one total feeds everything.
- Lots reuse cards and approval RPC to preserve rules.
- Comprador Setorial = Comprador: has_role(_, 'buyer') also matches comprador_setorial (migration 0018) and isBuyer includes it; only the material group (sectoral flags) differs.
