# Cotações por lotes

## Escopo

Somente solicitações com múltiplos itens estruturados em `itens` ou `pecas`, fora de Contratos, podem ser fracionadas em Em Cotação. Cada lote é um card nativo com título `#[código original] - Lote [número]`. O código técnico é único (`[código]-L[número]`) e não inclui fornecedor.

O primeiro lote fixa os itens originais. A reserva é transacional, com trava no pai, impedindo dois compradores de selecionar o mesmo item simultaneamente. Rascunhos podem ser descartados com motivo; rejeições oficiais liberam os itens para um novo lote numerado sequencialmente.

## Decisões e pedidos

- `decide_quotation_lot` delega à `approve_kanban_card` ou `reject_kanban_card` existentes. Alçadas e justificativas não foram substituídas.
- Envio exige propostas vinculadas por fornecedor e valores unitários/totais de todos os itens do lote.
- Cada lote aprovado recebe seu próprio PC, PDF e emissão padrão. A proposta anexada é exatamente a vinculada ao fornecedor vencedor.
- O pai consolidado não recebe PC, faturamento, recebimento ou protocolo duplicados.
- Enquanto houver itens não enviados, o pai fica em Em Cotação. Quando todos estiverem enviados/aprovados, fica em Aguardando Aprovação. Quando todos forem aprovados, fica em Pedidos Gerados.
- Documentos, pagamentos, recebimento e Pipefy dos filhos reutilizam os fluxos existentes.

## Instalação interna

A base da Lovable recebeu as migrações versionadas `0012` a `0015`, na ordem do journal. A instalação `compras.motormac.local` precisa aplicar as mesmas migrações na ordem, junto com o código atualizado. Não copiar credenciais da Lovable nem substituir a função oficial de aprovação por outra implementação. O banco interno não foi acessado ou atualizado nesta execução.

## Verificação realizada

51 testes automatizados passaram. No navegador autenticado, uma solicitação temporária de três itens foi dividida em dois lotes, enviada e aprovada, gerando dois PCs distintos. PDFs conferidos com somente os respectivos itens/valores. Último envio e última aprovação moveram corretamente o pai. Histórico mostrou pai, lote 1 e lote 2 como linhas independentes. Documentos e ocorrência de recebimento com três estrelas foram registrados somente no lote 1. Seleção simultânea, descarte e rejeição foram verificados; dados temporários removidos.

Envios externos de e-mail e criação de protocolo Pipefy não foram executados nos testes. Os caminhos existentes permanecem reutilizados. O emissor de PC já possuía risco de chamadas concorrentes duplicarem e-mail; uma mudança de reserva/envio atômicos foi oferecida separadamente e não implementada nesta tarefa.