# Módulo Parceiro — plano de implementação

> Execução: superpowers:executing-plans, tarefa por tarefa, no próprio branch `modulo-parceiro`. Nada é aplicado em produção nem publicado.

**Objetivo:** a academia parceira indica alunos para o Método direto pelo dia de avaliações; o indicado que compra gera comissão recorrente (split percentual no Asaas, ou repasse mensal por PIX com aprovação do Sócio); a parceira vê indicados e ganhos no painel, sem saúde; o Jean vê a concordância do leitor de postura.

**Especificação:** `docs/superpowers/specs/2026-12-01-modulo-parceiro-design.md`.

## Regras de sempre

- Migrations a partir de `20261486010000` (o 20261485 é de outra frente, que redefine `gravar_mapa_publico`), todas com `set lock_timeout = '5s';`. Uma regra por tabela e operação; `security definer` confere quem chama na primeira linha; gatilho sem EXECUTE para o PUBLIC; `on conflict` repete o predicado do índice parcial; sequência com `grant usage` à `service_role`; tabela com RLS sem regra entra em `rlsSemRegra.guarda`; chave nova de `plataforma_config` nasce com faixa; rotina do pg_cron só por migration, e depois `node scripts/migracao/rotinas.mjs --escrever`.
- Todo plpgsql roda antes num pedido que termina em `raise exception 'RESULTADO: %'` (transação desfeita). `types.ts` à mão.
- A conta da comissão mora em três lugares (SQL `comissao_parceira()`, `src/lib/comissaoParceira.ts`, `asaas-create-subscription/fluxo.ts`), conferidos pelos mesmos casos.
- Telas: `paginaPreguicosa`, `<ErroAoCarregar>`, `reais()`/`decimal()`, `formatarDataBR`, tokens de cor, `role="status"`, chaves de cache únicas, `todasAsLinhas`.

## Tarefas

### 1. Banco do parceiro — `20261486010000_modulo_parceiro.sql`
- `organizations`: `parceira`, `comissao_parceira_percentual`, `forma_recebimento_parceira` (`split`|`repasse`), `chave_pix_parceira`, `chave_pix_tipo_parceira`; trava em `proteger_colunas_organizacao()` (só pelas funções, nem o Sócio por update direto).
- `dias_de_avaliacao` (parceira, data, local, condutor, código curto); `leads_comerciais.parceira_id`, `dia_avaliacao_id`, origem `parceira`; `alunos.parceira_id`; `aluno_assinaturas.parceira_id`, `comissao_parceira_percentual` (travados, só servidor).
- `comissao_parceira(_parceira, _valor)`; `comissoes_parceira`, gravada por gatilho `after insert or update` em `pagamentos` (a cobrança pode nascer confirmada); o estorno marca a comissão.
- Funções do Sócio: `definir_comissao_parceira`, `definir_recebimento_parceira` (com auditoria). Do Comercial: `criar_dia_avaliacao`, `parceiras_da_arkefit()`, `dias_de_avaliacao_arkefit()`. Da parceira: `indicados_da_parceira()`, `ganhos_da_parceira()`, `dias_da_parceira()`.
- O link do dia: uma função nova `gravar_mapa_publico_do_dia` (sem mexer em `gravar_mapa_publico`, que a outra frente redefine); `obter_dia_avaliacao_publico(_codigo)`; o aceite do dia com versão `mapa@2026-12-01.dia` e a linha do hash. `aderir_metodo_pela_arkefit` ganha `_lead_comercial_id` e liga o aluno à parceira.
- Teste: transação desfeita (parceira lê só o dela; não lê Mapa, respostas, postura nem lead; o lead do dia nasce com a parceira; só o Sócio define a comissão; a comissão nasce com o pagamento confirmado e é estornada).
- Commit.

### 2. Regra pura e espelhos
- `src/lib/comissaoParceira.ts` + `.test.ts` (os mesmos casos contra o fluxo da função e contra o texto do SQL); `splitDaParceira` em `asaas-create-subscription/fluxo.ts`.
- `src/lib/consentimentoMapa.ts`: a linha do dia (`VERSAO_ACEITE_MAPA_DIA`, `linhaDoAceiteDoDia`), teste do hash.
- Commit.

### 3. Comissão no split e no webhook
- `asaas-create-subscription`: lê o aluno (`parceira_id`), a parceira (ativa, forma, carteira, %), monta o split percentual (só `split` com carteira) e trava `parceira_id`/% na assinatura.
- `asaas-webhook`: os avisos de transferência (`TRANSFER_*`) marcam o repasse (`exigir` em tudo, trava de ambiente pela parceira). A comissão da mensalidade é gravada pelo gatilho na mesma transação do `pagamentos` que o webhook já confere.
- Commit.

### 4. Repasse com aprovação — `20261487010000_repasse_parceira.sql`
- `repasses_parceira`, `repasse_parceira_itens`; `gerar_repasses_parceira()` (rotina do dia, `dia_repasse_parceira` em `plataforma_config`, com faixa); `segurar_repasse_parceira`; `reservar_transferencia_repasse` e `registrar_transferencia_repasse` (só `service_role`, a função confere o Sócio); `repasses_para_conferencia()`.
- Edge function `parceira-repasse-transferir` (Sócio verificado; reconfere o valor; reserva no banco; PIX pela API do Asaas com a referência do repasse; grava o id; auditoria). `supabase/config.toml`.
- `src/lib/repasseParceira.guarda.test.ts`; `npm run sandbox:parceira`.
- Rotinas: `node scripts/migracao/rotinas.mjs --escrever`. Commit.

### 5. Leitura postural do lead comercial e calibração — `20261488010000_postural_lead_comercial_e_calibracao.sql`
- `leituras_posturais.lead_comercial_id` (sem foto; inclusão e leitura pela área Comercial; o gatilho exige o Mapa de adulto do lead comercial).
- `conferencias_posturais` (uma por leitura e achado) e `calibracao_leitor_postural()`.
- Commit.

### 6. Telas
- Painel da parceira: `Indicados`, `Ganhos` (com `<PrestadorPagamentos />`), `Dias de avaliação`, `Vitrine`; menu com cadeados (`menuPainel.ts`, `acessoPainel.ts`, `AdminSidebar`, `PortaoDaRota`); `AuthContext` lê `parceira`.
- Visão Master: `/superadmin/parceiras` (Parceiras, Dias, Repasses do mês — esta do Sócio) e `/superadmin/calibracao`; rotas e chamadas em `acessosArkefit.ts`; o Pipeline mostra a parceira e abre a leitura postural do lead pessoa física; `VenderMetodo` passa o lead.
- Revisão: concordo/não concordo por achado em `LeituraGravadaEquipe`.
- `MapaPublico` lê `?dia=` e mostra a linha do aceite do dia.
- Commit.

### 7. Guardas
- `parceiraSemSaude.guarda.test.ts`, `repasseParceira.guarda.test.ts`; listas de `rlsSemRegra`, `sequencias`, `colunasConsultas` conforme pedirem.

### 8. Central de Ajuda e documentos
- Artigos: Indicados, Ganhos (parceira); Parceiras, Dia de avaliações, Repasses, Calibração (Visão Master); `npm run ajuda:indice`.
- `docs/SEGURANCA.md`, `docs/INFRAESTRUTURA.md`, `docs/registro/comercial.md`. Commit.

### 9. Prova
- `npm run check` (saída no scratchpad), `npx vitest run` nos arquivos ligados, `npx vite` + Playwright (Ponto Alto e Visão Master, dados montados no navegador onde a tabela é nova), defeito plantado.

## Decisões onde a especificação é omissa

Anotadas no registro (`docs/registro/comercial.md`, 01/12/2026) ao fim da execução.
