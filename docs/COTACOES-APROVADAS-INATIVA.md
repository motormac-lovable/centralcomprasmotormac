# Instalação interna: Cotações Aprovadas inativa

A base Lovable Cloud já encaminha aprovações diretamente para Pedidos Gerados.
Se a instalação interna ainda grava `cotacoes_aprovadas`, sua base está sem a
regra que desativou a coluna. Atualizar somente a aplicação não atualiza
funções e gatilhos do PostgreSQL.

1. Faça backup e aplique na base interna a migração
   `drizzle/migrations/0006_retired_quotations_portable.sql` com o procedimento
   de migrações adotado pela TI. Não misture journals de migração diferentes.
2. Atualize também a aplicação para utilizar `aprovarCotacao`, que aguarda a
   emissão existente do PC após aprovação. Contratos continuam sem PC.
3. Execute `supabase/tests/retired-quotations.sql` na base com pedidos existentes;
   o teste desfaz todas as próprias alterações.
4. Recupere os cards parados na coluna inativa com o comando abaixo, somente
   após aplicar e validar a migração. Não reaprove cotações já aprovadas.

```sql
UPDATE public.kanban_cards
SET status = 'pedidos_gerados'::public.card_status
WHERE status = 'cotacoes_aprovadas'::public.card_status;
```

5. Aprove uma cotação pelas alçadas vigentes e confira Pedidos Gerados, número
   PC e resultado do e-mail no histórico.

A migração altera somente o destino da função instalada e preserva literalmente
suas alçadas e justificativas. A recuperação preserva aprovações, números PC e
marcadores de e-mail existentes. O fluxo existente gera PCs faltantes de forma
idempotente; pedidos sem PC podem disparar o e-mail normal de emissão ao serem
carregados no Kanban. A recuperação não significa Recebido nem dispara Pipefy.