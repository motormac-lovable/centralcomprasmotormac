# Fluxo exclusivo de Contratos

Aplique `drizzle/migrations/0007_contract_director_workflow.sql` e `drizzle/migrations/0008_migration.sql` na instalação interna, seguindo a sequência de migrações do projeto. Não alteram RPCs de aprovação das demais categorias.

Os dados do fluxo e do Apollo ficam no JSON `kanban_cards.data`. O status existente `aguardando_aprovacao` representa a fila da Diretoria; a interface identifica “Aguardando Aprovação da Diretoria”. Não há nova coluna de Kanban ou emissão de PC para Contratos.

A Diretoria decide todos os tipos com conta ativa, e-mail confirmado e identidade autenticada de `vanessa@motormac.com.br`. A conta não existe na base acessível em 02/12/2026: cadastrar pelo processo de governança existente, sem criar proprietário ou alterar alçadas gerais. Aprovação/rejeição pela Diretoria e entrega dos e-mails aguardam esse acesso.

Desde 07/12/2026, o Desenvolvedor (perfil Proprietário, com conta ativa) também pode aprovar e rejeitar exclusivamente `Contrato novo sem documento físico` e `Retificação de saldo de contrato` (inclusive o valor legado `Retificação`). `Contrato novo` e `Aditivo de contrato` continuam exclusivos da Diretoria. Administradores, Aprovadores e Auditores não recebem essa autorização. A rejeição continua exigindo justificativa, e histórico e notificações identificam a autoridade que decidiu.

Verificação realizada em 07/12/2026: 92 testes unitários; Desenvolvedor temporário aprovou `Contrato novo sem documento físico`, rejeitou `Retificação de saldo de contrato` com justificativa e permaneceu bloqueado em `Aditivo de contrato`; histórico e notificações identificam a autoridade correta. O pedido real 12202672 permaneceu `aguardando_aprovacao`. Registros e acessos temporários removidos, sem destinatários reais nos testes.

`supabase/tests/contracts-director.sql` é uma verificação transacional para execução pela equipe responsável com conexão autorizada (authenticated para RPCs, ou sessão administrativa capaz de preparar os dados). O cliente local de inspeção não possui EXECUTE na RPC e não recebeu privilégios adicionais.