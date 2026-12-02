# Fluxo exclusivo de Contratos

Aplique a migração `drizzle/migrations/0007_contract_director_workflow.sql` na instalação interna, seguindo a sequência de migrações do projeto. Não altera RPCs de aprovação das demais categorias.

Os dados do fluxo e do Apollo ficam no JSON `kanban_cards.data`. O status existente `aguardando_aprovacao` representa a fila da Diretoria; a interface identifica “Aguardando Aprovação da Diretoria”. Não há nova coluna de Kanban ou emissão de PC para Contratos.

A decisão exige conta ativa, e-mail confirmado e identidade autenticada de `vanessa@motormac.com.br`. A conta não existe na base acessível em 02/12/2026: cadastrar pelo processo de governança existente, sem criar proprietário ou alterar alçadas gerais. Aprovação/rejeição real e entrega dos e-mails aguardam esse acesso.

Verificação realizada: 35 testes unitários; envio autenticado de contrato temporário à fila, recusa da aprovação pelo Proprietário, leitura dos dados completos e confirmação Apollo pelo modal com leitura posterior do banco. Registros temporários removidos, sem e-mails de teste.

`supabase/tests/contracts-director.sql` é uma verificação transacional para execução pela equipe responsável com conexão autorizada (authenticated para RPCs, ou sessão administrativa capaz de preparar os dados). O cliente local de inspeção não possui EXECUTE na RPC e não recebeu privilégios adicionais.