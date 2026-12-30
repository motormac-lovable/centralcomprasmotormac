- [x] Registrar migração portátil de Cotações Aprovadas inativa; 10 testes passaram e teste transacional confirmou encaminhamento sem alterar dados/aprovação. Lovable Cloud sem cards na coluna inativa.
- [ ] Aplicar migração e recuperar cards na instalação interna — bloqueado: sem acesso à base interna; procedimento documentado. Sem cotações pendentes na base acessível para aprovação real ponta a ponta.
- [x] Conferir dependências de HTTPS: Protocolo abre com Proprietário; fornecedores e histórico usam UUID compatível; cópia XML/JSON tem alternativa HTTP. Cinco testes passaram; tabela real, histórico local temporário e cópia verificados no navegador. Instalação interna e envio dos quatro formulários não executados; registros existentes preservados.
- [x] Reconectar Gmail com centraldecomprasmotormac@gmail.com — feito: nova conexão vinculada, código aponta para GOOGLE_MAIL_API_KEY_1, conta antiga desvinculada
- [x] Bloquear entrada manual em Pedidos Gerados e validar aprovação formal no atalho de Frete — cinco testes passaram; demais protocolos preservados.
- [x] Ativar os formulários de Compras, Peças e Cadastro ou Renovação na tela Nova Solicitação, sem alterar as validações existentes.
- [x] Incluir os 147 centros de custo, seleção obrigatória nos quatro formulários e persistência nos dados — testes passaram; solicitação de teste enviada e recuperada no histórico.
- [x] Exibir Centro de Custo nos detalhes do Kanban e histórico; dados prontos para o futuro PDF, cuja criação foi adiada pelo usuário.
- [ ] Verificar o arraste no Kanban autenticado — bloqueado: sessão indisponível e nenhum cadastro corresponde ao usuário atual do Lovable.
- [x] Protocolo Pipefy pelo formulário público (Gcg4XrX6) configurado
- [x] Traduzir falhas de notificações/protocolo e extrair vencimento do boleto, com campo manual para outras condições — 20 testes passaram e boleto de teste retornou 30/11/2026.
- [x] Verificar vencimento e protocolo no card real — pedido 368034 / solicitação 11202666: setor 205 → Segurança do trabalho, vencimento 20/11/2026 conferido no documento; dados salvos pelo comprador preservados e protocolo Pipefy 1479055222 confirmado na tela e no registro.
- [x] Atualizar automaticamente situação e número do protocolo na guia Protocolo — atualização em tempo real observada no pedido 368034 sem recarregar a página; situação Protocolado e número 1479055222 confirmados, com recuperação por foco/conexão e consulta periódica.
- [x] Corrigir e validar nome, extensão e conteúdo dos anexos enviados ao Pipefy sem alterar downloads da Central — 12 testes passaram; upload real retornou application/pdf, nome .pdf e bytes idênticos, sem criar protocolo.
- [ ] Substituir anexos antigos sem extensão no protocolo 1479055222 — bloqueado: edição do card Pipefy requer acesso autenticado externo; não criar protocolo duplicado.
- [x] Desativar Cotações Aprovadas e encaminhar aprovação diretamente para Pedidos Gerados; 10 cards antigos encaminhados, 17 testes passaram, Kanban autenticado com cinco colunas e emissão real do PC1711262188 conferidos. Sem cotações pendentes para um clique de aprovação real.
- [x] Implementar fluxo exclusivo de Contratos: quatro opções, documentos condicionais, Diretoria, apresentação completa e lançamento Apollo; 35 testes passaram, envio à fila e restrição do Proprietário conferidos, Apollo salvo pelo modal e tela móvel verificada; registros temporários removidos.
- [ ] Validar aprovação/rejeição e e-mails reais da Diretoria — bloqueado: vanessa@motormac.com.br não possui conta nesta base; não criar acesso ou aprovar em seu nome. Instalação interna deve aplicar a migração versionada.
- [x] Implementar cotações por lotes com seleção exclusiva de itens, vínculo pai/lotes e sincronização transacional, sem alterar compras integrais.
- [x] Reutilizar aprovação oficial, pedidos, documentos e recebimento por lote; resumo consolidado e linhas individuais no histórico. Dois PCs e PDFs exclusivos verificados na tela.
- [x] Testar concorrência, rejeição, fechamento do pai e fluxo por lote na tela; 51 testes passaram. Último envio remove pai de Em Cotação; última aprovação conclui 100%; ocorrência/estrelas exclusivas do lote verificadas. Registros temporários removidos.
- [ ] Publicar e instalar cotações por lotes no ambiente interno — bloqueado: sem acesso à instalação interna; aplicar migrações versionadas e atualizar aplicativo conforme docs/COTACOES-POR-LOTES.md.
- [ ] Conferir entrega real do e-mail ao fornecedor e novo protocolo Pipefy por lote — aguardando uma compra real autorizada; testes não enviaram e-mails nem criaram protocolos externos.
- [x] Igualar a apresentação das aprovações de Contrato novo sem documento físico e Retificação de saldo ao card do Kanban — mesma fonte de campos e blocos, contato e anexos completos; retificação real 12202672 conferida no card e na Aprovações, inclusive no celular, e novo sem documento coberto por teste. Regras de decisão e movimentação preservadas.
- [x] Autorizar o Desenvolvedor (Proprietário) a aprovar e rejeitar somente Contrato novo sem documento físico e Retificação de saldo de contrato — aprovação, rejeição com justificativa, histórico e bloqueio de Aditivo testados na tela com usuário temporário; pedido real 12202672 preservado. Administradores e demais categorias inalterados.
- [x] Corrigir exclusão na lista de usuários: remoção imediata, filtro de excluídos e proteção contra respostas antigas; restauração em falhas conferida na tela com usuário simulado. Nove testes passaram; nenhuma conta real excluída.
- [ ] Conferir a exclusão no compras.motormac.local — depende da atualização pela equipe responsável e de acesso ao ambiente interno; as permissões e a exclusão no servidor não foram alteradas.

- [x] Remover Marketaux e sua chave, compartilhar notícias RSS e conferir tela de Notícias: oito manchetes reais no navegador; 145 testes passaram. Indicadores sem leitura real ficam indisponíveis, sem valores fixos.
- [x] Desativar Pagamento Pix isolado; dados antigos lidos como Depósito com código preservado. Banco, Agência e Conta Corrente exigidos no salvamento e pré-envio; campos conferidos no Kanban sem salvar pedidos reais. Nenhum novo protocolo externo enviado.

- [x] Liberar recebimento ao Comprador Oficial em qualquer compra e ao Setorial nas próprias/responsáveis; 167 testes passaram, incluindo autorização do servidor e protocolo simulado. Tabela existente conferida no navegador com Proprietário; nenhum recebimento ou protocolo real criado.

- [x] Retirar o campo XML e sua exigência no recebimento; 172 testes passaram, incluindo recebimento e chamada automática simulada sem XML. Campo ausente conferido no Kanban; nenhum recebimento nem protocolo real enviado.

- [x] Corrigir abertura e download de NF/boleto: ambos conferidos no navegador com arquivos simulados; 187 testes passaram. Migração 0019 aplica escopo literal de comprador oficial, admin/proprietário amplos e setorial próprio/responsável; consultas com registros temporários conferidas, registros removidos. Sessões reais de comprador/setorial/admin não exercitadas.
- [ ] Conferir documentos no servidor interno — depende da instalação da atualização e da migração 0019.

- [x] Exibir PC (visualizar/baixar PDF) e justificativas do comprador/aprovador abaixo de Anexos dos Orçamentos no Visualizar do histórico; cinco verificações no navegador com solicitante temporário e dados simulados, 12 testes passaram. Sem alterações de nomes, permissões ou compras reais.

- [x] Lotes como cards independentes (migração 0023): desmembramento move materiais, exige 1 material na original, herda anexos e rateio, código raiz e histórico; travas e resumo antigos removidos. 202 testes passaram; criação, numeração, rejeição/reativação conferidas no banco com registros temporários desfeitos; telas conferidas no navegador com usuário de teste e dados simulados.
- [ ] Conferir um lote real de ponta a ponta (aprovação, PC por e-mail, recebimento e protocolo Pipefy com rateio) — aguardando uma compra real; nenhum e-mail ou protocolo externo foi enviado nos testes.
- [ ] Instalar lotes independentes no compras.motormac.local — depende da atualização do aplicativo e da migração 0023 pela equipe responsável.

- [x] Aprimorar busca de Histórico/Minhas Solicitações em todos os dados carregados e título dos lotes Materiais: primeiro item (+N). 232 testes passaram; seis verificações no navegador com solicitante temporário/dados simulados, incluindo celular e bloqueio de anexos. Compilação OK; permissões e ações preservadas.

- [x] Dashboard com indicadores de lead time (migração 0024): filtros por período (padrão 07/12/2026), comprador, tipo, etapa, fluxo, unidade e empresa; tempo por fase, aprovação do gestor, pedido→faturamento→recebimento, pedido→protocolo, resposta do chat e volume por comprador; atualização em tempo real. Tela conferida no navegador com usuário de teste; registro de etapas conferido com teste desfeito.
- [ ] Instalar o Dashboard novo no compras.motormac.local — depende da atualização do aplicativo e da migração 0024 pela equipe responsável (sem ela, os tempos usam as observações já registradas).

- [x] Unificar a base de empresas e filiais com os 18 registros da planilha v4 (incluindo SV Parts Chapecó, Passo Fundo e Maringá), cruzando Pedido de Compra, Protocolo Pipefy e bloqueio de combinações incompatíveis de empresa e cidade nos formulários de abertura.
- [ ] Instalar a base unificada de empresas no compras.motormac.local — depende da atualização do aplicativo pela equipe responsável.
