# CRM da Visão Master Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A equipe comercial da ArkeFit trabalha, na Visão Master, leads de três frentes (academias, pessoa física, profissionais) com temperatura e responsável, e abre o dia na Ronda da ArkeFit (kanban de vendas, clientes e retornos) com os números do período.

**Architecture:** `leads_comerciais` ganha a frente, o responsável e a apresentação. A temperatura é uma regra pura (`src/lib/temperaturaLead.ts`) com espelho em SQL (`temperatura_lead_comercial()`), conferido por uma guarda que lê os pesos dos dois lados. Uma rotina de madrugada grava a foto do dia em `ronda_arkefit_itens`; o contato grava só pela RPC `registrar_contato_comercial`, que marca o item, move o lead na apresentação marcada e cria o retorno de hoje na hora. Os números do período saem de `numeros_crm_arkefit()` (`security invoker`), e a tela soma por frente e responsável com uma regra pura.

**Tech Stack:** Postgres (Supabase, RLS, pg_cron, plpgsql), React + TypeScript (Vite, react-query, shadcn/ui, Lucide), vitest.

**Spec:** `docs/superpowers/specs/2026-11-27-crm-visao-master-design.md`

## Global Constraints

- Migrations seguem a numeração do repositório: `20261474010000`, `20261475010000`, `20261476010000`, `20261477010000`; todas começam com `set lock_timeout = '5s';`.
- RLS: uma regra por tabela e operação, mais a restritiva das duas etapas (`(select public.sessao_verificada())`). Área por `(select public.acesso_arkefit('<área>'))`, sempre como subconsulta.
- `security definer`: a primeira recusa confere a área (`acesso_arkefit('comercial')`, que a guarda `acessosArkefit.guarda` lê), depois as duas etapas (`sessao_verificada()`), depois o alvo.
- `on conflict` sobre índice parcial repete o predicado. Função nova sem EXECUTE para `public`/`anon` (a rotina, também sem `authenticated`).
- Rotina do pg_cron só por migration, e depois `node scripts/migracao/rotinas.mjs --escrever`.
- plpgsql novo roda num pedido que termina em `raise exception` (transação desfeita) antes de entrar. **Nada é aplicado em produção** nesta entrega.
- Tela: `paginaPreguicosa`, `<ErroAoCarregar>`, carregando com `role="status"`, botão de ícone com `aria-label`, cor de texto só por token, datas por `dataBrasilia`/`hojeBrasilia`/`formatarDataBR`, números por `reais()`/`decimal()`, `todasAsLinhas` e `porLotes`, uma chave de cache por consulta, mutação com os dados no `mutate`.
- Toda chamada nova da Visão Master entra em `CHAMADAS_DA_VISAO_MASTER`, e a rota nova em `ROTAS_DA_VISAO_MASTER` (`src/lib/acessosArkefit.ts`).
- `types.ts` é gerado; sem o banco aplicado, as tabelas e funções novas entram à mão, no mesmo formato, com um comentário de que foram escritas à mão.
- **A Letícia fica de fora:** `acionar_agente_comercial`, `leads_para_agente_comercial`, o agente e o `lead-site` não mudam. O cartão só deixa de oferecer o botão "Acionar Letícia" nas frentes que não são academia (lead manual não aciona). `crmComercial.test.ts` e os testes do agente seguem passando.

## Decisões que a especificação não cobre (o caminho mais simples, anotado)

1. **O item guarda o nome e o telefone do alvo** (`nome`, `telefone` em `ronda_arkefit_itens`), copiados na geração. A área Comercial não lê `organizations` pelo RLS (é do Financeiro), e o aluno do Método direto entra só com nome e motivo neutro; a cópia evita uma leitura `security definer` que entregaria o que o RLS esconde. A saída do aluno apaga o item; itens de mais de 12 meses saem.
2. **Valor mensal fechado:** a "receita nova" pede um valor ligado ao lead, e não existe ligação entre o lead e a organização ou a assinatura criada. Coluna nova `valor_mensal` (opcional) em `leads_comerciais`, preenchida na ficha; a receita nova soma o valor dos ganhos do período "quando houver o valor".
3. **Contato registrado pela ficha do lead:** a RPC aceita o item da Ronda **ou** o lead (`_lead_id`), para que o lead que entrou hoje (a rotina só roda de madrugada) seja trabalhado no Pipeline. Pelo lead, os itens de hoje dele ficam feitos.
4. **Sem gatilho de lead novo:** o lead criado durante o dia entra na Ronda no dia seguinte; no dia, é trabalhado pelo Pipeline (decisão 3). Assim nada muda no caminho de gravação que o `lead-site` usa.
5. **"Cai de faixa para fria":** sem guardar a faixa anterior, a fase vale para o lead aberto que está frio, há 7 dias ou mais sem contato (ou criado há 7 dias sem nenhum), e que ainda não teve item `lead_esfriando` depois do último contato. Assim aparece uma vez por esfriamento, e não todo dia.
6. **Apresentação marcada move para `demonstracao` só a partir de `novo` ou `qualificacao`;** em `negociacao`, só grava a data (voltar a etapa seria andar para trás). Em lead fechado, é recusada.
7. **Pós-implantação** conta da data de criação da organização (não há data de ativação gravada). Clientes da Ronda: fora a organização fictícia e a do Método direto (exceto a fase `metodo_direto`).
8. **Responsáveis:** `responsaveis_comerciais()` (`security definer`, área Comercial) lista o Sócio e quem tem o nível Comercial ativo, só id e nome, para o filtro e o formulário. O responsável nasce com quem criou (`default auth.uid()`; o lead do site, pelo servidor, nasce sem).
9. **Visibilidade do retorno:** o Comercial vê todos; o Suporte e o Financeiro, o retorno que eles mesmos agendaram.

## Review Focus

1. **Temperatura nos limites** (contato de ontem, 3, 7, 14 e 15 dias; parado 3, 8, 14 e 15 dias; soma abaixo de 0 e acima de 100; 39, 40, 69, 70): o TS e o SQL dão o mesmo número. → Tasks 1 e 5.
2. **Rotina rodando duas vezes:** nenhum item duplicado (índices parciais com o predicado repetido). → Task 6.
3. **Quem não é comercial:** não lê; Suporte e Financeiro só as fases deles; a RPC recusa o item que a pessoa não vê, o dia anterior e a sessão sem as duas etapas. → Tasks 5 e 7.
4. **Aluno do Método direto:** só nome, telefone e motivo neutro; a saída apaga o item e tira o texto do contato. → Tasks 6 e 7.
5. **A Letícia:** nenhum arquivo do agente muda; frente não-academia não mostra "Acionar Letícia". → Task 9.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/temperaturaLead.ts` (+ `.test.ts`) | Pesos com versão, pontuação, faixa |
| `src/lib/temperaturaLead.espelho.guarda.test.ts` | Os pesos do SQL são os do TS |
| `src/lib/rondaArkefit.ts` (+ `.test.ts`) | Fases, grupos, áreas, canais, resultados, números do dia e do período |
| `src/lib/crmComercial.ts` (+ `.test.ts`) | Frentes, tipo de negócio, rótulo "Apresentação agendada", validação por frente |
| `supabase/migrations/20261474010000_crm_frentes.sql` | Colunas novas de `leads_comerciais`, `responsaveis_comerciais()` |
| `supabase/migrations/20261475010000_ronda_arkefit_tabelas.sql` | Itens, contatos, roteiros, RLS, `temperatura_lead_comercial()` |
| `supabase/migrations/20261476010000_ronda_arkefit_geracao.sql` | `gerar_ronda_arkefit`, `rodar_ronda_arkefit`, cron 08:20 GMT |
| `supabase/migrations/20261477010000_ronda_arkefit_contato.sql` | `registrar_contato_comercial`, `numeros_crm_arkefit`, `ultimos_contatos_leads`, saída do aluno |
| `src/lib/rondaArkefitSemSaude.guarda.test.ts` | A geração não lê saúde nem anamnese |
| `src/components/superadmin/comercial/*` | Formulário por frente, cartão com frente/temperatura/responsável, histórico e registro |
| `src/components/superadmin/ronda/*` | Kanban, cartão, ficha, números, roteiros |
| `src/pages/superadmin/SuperAdminRonda.tsx` | A página `/superadmin/ronda` |
| `src/content/ajuda/vm-ronda.md`, `vm-comercial.md` | Central de Ajuda |
| Modificar | `src/App.tsx`, `SuperAdminSidebar.tsx`, `acessosArkefit.ts`, `types.ts`, `VenderMetodo.tsx`, `SuperAdminProfissionais.tsx`, `catalogo.ts`, `02-depois-da-restauracao.sql`, `docs/registro/comercial.md`, `docs/SEGURANCA.md` (se mudar acesso) |

---

### Task 1: A temperatura (regra pura)

**Files:** Create `src/lib/temperaturaLead.ts`, `src/lib/temperaturaLead.test.ts`

**Interfaces (Produces):**
- `PESOS_TEMPERATURA` (com `versao: 1`): `etapa {novo 10, qualificacao 25, demonstracao 40, negociacao 55}`, `contato {ateOntem 20, ate3 12, ate7 5, mais14 -15, nunca -5}`, `apresentacao {futura 15, feita 10}`, `indicacao 10`, `parado {ate3 5, de8a14 -10, mais14 -20}`
- `type FaixaTemperatura = "quente" | "morna" | "fria"`
- `type LeadTemperatura = { status: string; origem: string; status_desde: string; apresentacao_em: string | null; ultimo_contato: string | null }`
- `pontosTemperatura(lead, agora: Date): number | null` (ganho/perdido → null; 0 a 100)
- `faixaTemperatura(pontos: number | null): FaixaTemperatura | null` (≥70 quente, 40–69 morna, <40 fria)
- `temperaturaDoLead(lead, agora)` → `{ pontos, faixa } | null`
- `CASOS_TEMPERATURA`: a lista de casos `{ nome, lead, agora, pontos }` usada no teste e na prova em SQL

Os dias contam em datas de Brasília (`dataBrasilia`) e `diasEntre` (de `rondaDiaria.ts`).

- [ ] Step 1: teste com cada fator, cada limite (ontem, 3/4, 7/8, 14/15 dias; parado 3/4, 7/8, 14/15), apresentação futura e passada, indicação, piso 0 e teto 100, as faixas 39/40/69/70, ganho e perdido sem temperatura.
- [ ] Step 2: `npx vitest run src/lib/temperaturaLead.test.ts` → falha (módulo não existe).
- [ ] Step 3: implementar.
- [ ] Step 4: o mesmo comando → passa. Commit.

### Task 2: As regras puras da Ronda da ArkeFit

**Files:** Create `src/lib/rondaArkefit.ts`, `src/lib/rondaArkefit.test.ts`

**Interfaces (Produces):**
- `FASES_RONDA_ARKEFIT` (a mesma lista e ordem do `check` no banco): `lead_novo, apresentacao_amanha, apresentou_nao_fechou, lead_esfriando, indicacao, trial_vencendo, pos_implantacao, academia_em_risco, mensalidade_b2b, metodo_direto, retorno`; `type FaseRondaArkefit`
- `GRUPOS_RONDA_ARKEFIT: { id: "vendas" | "clientes" | "retornos"; titulo; fases }[]`
- `ROTULO_FASE_ARKEFIT`, `AREA_DA_FASE: Record<FaseRondaArkefit, "comercial" | "suporte" | "financeiro" | "quem_agendou">`
- `CANAIS_COMERCIAIS` (`ligacao, whatsapp, email, pessoal, reuniao`) e `RESULTADOS_COMERCIAIS` (`registro, objecao, agendado, apresentacao_marcada`), com rótulos
- `numerosDoDia(itens: {feito_em: string | null}[], contatos: {canal: string}[])` → `{ feitos, total, porCanal: Record<canal, number> }`
- `type LinhaNumeros` (a linha de `numeros_crm_arkefit`: `frente, responsavel_id, leads_novos, apresentacoes, ganhos, perdidos, receita_nova, soma_dias_ate_ganho`)
- `combinarNumeros(linhas, filtro: { frente?: string; responsavel?: string | null })` → `{ leadsNovos, apresentacoes, ganhos, conversao: number | null, receitaNova, diasAteGanho: number | null }` (conversão = ganhos ÷ (ganhos + perdidos); média ponderada pelos ganhos)

- [ ] Step 1: teste (cada fase em um grupo só; a área de cada fase como na especificação; números do dia; combinar por frente e por responsável com dados sintéticos, conversão nula sem saída, média ponderada).
- [ ] Step 2: falha. Step 3: implementar. Step 4: passa. Commit.

### Task 3: O Pipeline com três frentes (regras puras)

**Files:** Modify `src/lib/crmComercial.ts`, `src/lib/crmComercial.test.ts`

**Interfaces (Produces):**
- `ETAPAS`: `demonstracao` com o rótulo "Apresentação agendada"
- `FRENTES = [{id:"academia", rotulo:"Academias"}, {id:"pessoa_fisica", rotulo:"Pessoa física"}, {id:"profissional", rotulo:"Profissionais"}]`, `type Frente`, `rotuloFrente()`
- `TIPOS_NEGOCIO` (`academia, box, studio, outro`)
- `FormularioLead` ganha `frente, tipo_negocio, registro_profissional, responsavel_id, apresentacao_em, valor_mensal`; `DadosLead` idem (`academia: string | null`)
- `validarLead`: academia obrigatória só na frente academia; nas outras, o nome é obrigatório e a academia vai nula; `tipo_negocio` só na academia; `registro_profissional` só no profissional; valor mensal ≥ 0.
- `combinaBusca` aceita `academia` nula.

- [ ] Step 1: testes novos (pessoa física sem academia passa e exige nome; academia sem nome da academia falha; tipo e CREF só na frente certa; valor). Os testes da Letícia não mudam.
- [ ] Step 2: falha. Step 3: implementar. Step 4: `npx vitest run src/lib/crmComercial.test.ts` passa. Commit.

### Task 4: Migration das frentes

**Files:** Create `supabase/migrations/20261474010000_crm_frentes.sql`

- `frente text not null default 'academia'` (check nas três), `tipo_negocio` (check: nulo ou frente academia e na lista), `registro_profissional` (nulo ou frente profissional, 2 a 30), `responsavel_id uuid default auth.uid() references auth.users on delete set null`, `apresentacao_em timestamptz`, `valor_mensal numeric(10,2) check (>= 0)`.
- `academia` nula: `drop not null`; `check (frente <> 'academia' or academia is not null)`; `check (frente = 'academia' or nome is not null)`.
- `grant insert (...), update (...)` das colunas novas a `authenticated` (a tabela tem grant por coluna).
- Índice `(responsavel_id)` e `(apresentacao_em) where apresentacao_em is not null`.
- `responsaveis_comerciais()` → `(user_id, nome)`: `security definer`, `if not public.acesso_arkefit('comercial') then raise`, Sócios (`user_roles` superadmin) e `equipe_arkefit` ativa com o nível comercial; nome de `profiles`.

**Prova (transação desfeita):** inserir lead de cada frente como Sócio simulado (`set local request.jwt.claims`), recusa de pessoa física sem nome e de academia sem academia; `responsaveis_comerciais()` recusa sem área.

- [ ] Escrever, provar, commit.

### Task 5: As tabelas da Ronda da ArkeFit e a temperatura em SQL

**Files:** Create `supabase/migrations/20261475010000_ronda_arkefit_tabelas.sql`, `src/lib/temperaturaLead.espelho.guarda.test.ts`

- `ronda_arkefit_itens` (id, data, fase check, motivo, nome, telefone, responsavel_id, lead_id/organization_id/aluno_id com `num_nonnulls(...) = 1`, feito_em, feito_por, contato_id, created_at); três índices únicos parciais `(data, fase, <alvo>) where <alvo> is not null`; índice `(data)`.
- `contatos_comerciais` (alvo único, item_id, canal, resultado, objecao, agendado_para, apresentacao_em, comentario obrigatório, criado_por, created_at), com os checks do resultado; índices por alvo e o de retorno.
- `ronda_arkefit_scripts` (fase, frente nula = todas, texto, updated_at), único `(fase, coalesce(frente, ''))`; os padrões por migration. Comentário: tabela da plataforma, sem organização (exceção declarada).
- RLS:
  - itens, leitura: `(select acesso_arkefit('comercial')) or (fase in ('pos_implantacao','academia_em_risco') and (select acesso_arkefit('suporte'))) or (fase = 'mensalidade_b2b' and (select acesso_arkefit('financeiro'))) or (fase = 'retorno' and responsavel_id = (select auth.uid()) and ((select acesso_arkefit('suporte')) or (select acesso_arkefit('financeiro'))))`;
  - contatos, leitura: comercial, ou organização com suporte/financeiro;
  - roteiros: leitura pelas três áreas, alteração só do Sócio (`acesso_arkefit('socio')`);
  - restritiva "duas etapas" `(select public.sessao_verificada())` nas três;
  - grants: só `select` nos itens e contatos (escrita pela RPC e pela rotina), `select, update` nos roteiros.
- `temperatura_lead_comercial(_status, _origem, _ultimo_contato, _apresentacao_em, _status_desde, _agora default now())` → integer, e `faixa_temperatura_lead(_pontos)` → text. Cada peso numa linha com o comentário `-- <caminho do peso>` (ex.: `-- etapa.novo`), que a guarda lê.
- Guarda: os pesos achados no SQL (última definição) são `PESOS_TEMPERATURA` achatado, e os limites das faixas são 70 e 40.

**Prova:** os casos de `CASOS_TEMPERATURA` rodados em SQL dão os mesmos pontos; leitura como Comercial, Suporte, Financeiro e sem nível (`set local role authenticated` + claims) — cada um só o que é dele.

- [ ] Step 1: guarda (falha: migration não existe). Step 2: migration. Step 3: guarda passa. Step 4: prova em transação desfeita. Commit.

### Task 6: A rotina

**Files:** Create `supabase/migrations/20261476010000_ronda_arkefit_geracao.sql`, `src/lib/rondaArkefitSemSaude.guarda.test.ts`; Modify `scripts/migracao/02-depois-da-restauracao.sql` (gerado)

- `gerar_ronda_arkefit(_data date default current_date) returns integer`, `security definer`, sem EXECUTE para ninguém fora do dono; um `insert ... on conflict (data, fase, <alvo>) where <alvo> is not null do nothing` por fase, como a tabela da especificação (decisões 5 e 7); limpeza de 12 meses.
- `rodar_ronda_arkefit()`: sem bloco de exceção; `perform gerar_ronda_arkefit(current_date); perform registrar_execucao_agendada('arke-ronda-arkefit', true);`
- `select cron.schedule('arke-ronda-arkefit', '20 8 * * *', ...)`; depois `node scripts/migracao/rotinas.mjs --escrever`.
- Guarda: a geração não cita `anamnese`, `avaliacoes_fisicas`, `tarefas`, `checkins`, `aluno_parq` nem `observacoes`; o aluno entra só pela organização `metodo_direto`.

**Prova:** dados sintéticos de cada fase numa transação desfeita; rodar duas vezes; contar por fase.

- [ ] Guarda primeiro (falha), migration, guarda passa, prova, `npx vitest run src/lib/rotinasBanco.guarda.test.ts`. Commit.

### Task 7: O contato, os números e a saída do aluno

**Files:** Create `supabase/migrations/20261477010000_ronda_arkefit_contato.sql`

- `registrar_contato_comercial(_item_id uuid, _canal text, _resultado text, _comentario text, _objecao text default null, _agendado_para timestamptz default null, _apresentacao_em timestamptz default null, _lead_id uuid default null) returns uuid`:
  1. `if not (acesso_arkefit('comercial') or acesso_arkefit('suporte') or acesso_arkefit('financeiro')) then raise`;
  2. `if not sessao_verificada() then raise`;
  3. exatamente um de item ou lead; o item visível pela mesma regra do RLS e de hoje; pelo lead, só a área Comercial;
  4. comentário, objeção, retorno futuro, apresentação futura e só em lead aberto;
  5. grava o contato; marca o item (ou os itens de hoje do lead);
  6. `apresentacao_marcada`: grava `apresentacao_em` e move para `demonstracao` a partir de `novo`/`qualificacao` (decisão 6);
  7. retorno para hoje: o item nasce na hora, com o responsável = quem agendou.
- `numeros_crm_arkefit(_inicio date, _fim date)`: `security invoker`, agrupado por frente e responsável: leads novos (criados no período), apresentações feitas (data no período e já passada), ganhos e perdidos (`status_desde` no período), receita nova (`valor_mensal` dos ganhos) e a soma dos dias do novo ao ganho.
- `ultimos_contatos_leads()`: `security invoker`, `(lead_id, ultimo)`, para a temperatura no Pipeline.
- `anonimizar_dados_do_aluno`: a última definição (20261472010000) mais o bloco da Ronda da ArkeFit (apaga os itens do aluno e troca o texto dos contatos).

**Prova:** apresentação marcada move o lead; retorno de hoje nasce na hora; dia anterior recusado; Suporte não registra em lead; a saída alcança itens e contatos; os números com dados sintéticos.

- [ ] Escrever, provar, `npx vitest run src/lib/saidaDoAluno.guarda.test.ts`. Commit.

### Task 8: Tipos e acessos

**Files:** Modify `src/integrations/supabase/types.ts`, `src/lib/acessosArkefit.ts`

- `types.ts` à mão: as colunas novas de `leads_comerciais`, as três tabelas novas e as funções `registrar_contato_comercial`, `numeros_crm_arkefit`, `ultimos_contatos_leads`, `responsaveis_comerciais`, com o comentário "escrito à mão até o próximo `supabase gen types`".
- `ROTAS_DA_VISAO_MASTER.ronda = ["comercial", "suporte", "financeiro"]`, logo depois de `comercial`.
- `CHAMADAS_DA_VISAO_MASTER`: `from:ronda_arkefit_itens`, `from:contatos_comerciais`, `from:ronda_arkefit_scripts` (TABELA), `rpc:registrar_contato_comercial` (comercial), `rpc:responsaveis_comerciais` (comercial), `rpc:numeros_crm_arkefit` e `rpc:ultimos_contatos_leads` (motivo: `security invoker`, segue o RLS).

- [ ] `npx vitest run src/lib/acessosArkefit.guarda.test.ts src/lib/colunasConsultas.guarda.test.ts` depois das Tasks 9–11. Commit com a Task 11.

### Task 9: O Pipeline na tela

**Files:** Modify `src/components/superadmin/comercial/{tipos.ts, FormularioLead.tsx, CartaoLead.tsx, QuadroPipeline.tsx}`, `src/pages/superadmin/SuperAdminComercial.tsx` (+ `.test.tsx`); Create `src/components/superadmin/comercial/{HistoricoContatos.tsx, RegistroContato.tsx, TagTemperatura.tsx, useResponsaveis.ts}`

- abas Todas · Academias · Pessoa física · Profissionais; filtros por responsável e temperatura;
- cartão: frente, temperatura (com o rótulo escrito, não só a cor) e responsável; nome do lead no lugar da academia fora da frente academia; Letícia só na frente academia;
- formulário: frente primeiro, e os campos da frente; responsável; apresentação; valor mensal;
- ficha: histórico de `contatos_comerciais` e o registro (pela RPC, com `_lead_id`);
- ganho: academia → o aviso de hoje; pessoa física → diálogo com `VenderMetodo` preenchido; profissional → `navigate("/superadmin/profissionais", { state: { novoProfissional: {...} } })` (sem dado pessoal na URL).

- [ ] Teste da página (abas filtram; o Comercial não chama nada fora do mapa), implementar, `npx vitest run src/pages/superadmin/SuperAdminComercial.test.tsx`. Commit.

### Task 10: A venda e o profissional preenchidos

**Files:** Modify `src/components/superadmin/VenderMetodo.tsx`, `src/pages/superadmin/SuperAdminProfissionais.tsx`

- `VenderMetodo({ inicial?: { nome?: string; telefone?: string; email?: string; direto?: boolean } })`: o estado nasce preenchido; com `direto`, escolhe a organização do Método direto quando a lista chega.
- `SuperAdminProfissionais`: lê `location.state.novoProfissional` e abre o "Novo profissional" com nome, e-mail e telefone.

- [ ] Teste (`VenderMetodo.test.tsx`: os campos nascem preenchidos), implementar, rodar. Commit.

### Task 11: A tela da Ronda da ArkeFit

**Files:** Create `src/pages/superadmin/SuperAdminRonda.tsx` (+ `.test.tsx`), `src/components/superadmin/ronda/{KanbanRonda.tsx, CartaoRonda.tsx, FichaRondaArkefit.tsx, NumerosRonda.tsx, RoteirosRonda.tsx}`; Modify `src/App.tsx`, `SuperAdminSidebar.tsx`, `acessosArkefit.ts`, `types.ts`

- kanban Vendas · Clientes · Retornos; cartão com nome, frente, fase, motivo, temperatura (leads) e responsável; ações WhatsApp (`linkWhatsApp` com o roteiro), Registrar e abrir a ficha;
- ficha lateral (`Sheet`): dados, roteiro, registro (com "apresentação marcada" e "retorno"), histórico e objeções;
- filtros frente, responsável, "só os meus"; dia anterior só leitura;
- números: hoje (objetivo do dia e contatos por canal) e período 7/30 dias por frente e responsável (`numeros_crm_arkefit` + `combinarNumeros`);
- aba Roteiros (edição só do Sócio).

- [ ] Teste da página (monta as três colunas, chama só o que está no mapa), implementar, rodar a página e a guarda de acessos. Commit.

### Task 12: Central de Ajuda, registro e documentos

**Files:** Modify `src/content/ajuda/vm-comercial.md`, `src/lib/ajuda/catalogo.ts`, `docs/registro/comercial.md`, `docs/SEGURANCA.md`; Create `src/content/ajuda/vm-ronda.md`

- [ ] Artigos; `npm run ajuda:indice`; registro com a linha "Conferido". Commit.

### Task 13: Prova final

- [ ] Defeito plantado (um peso trocado no SQL e no TS, um de cada vez): ver a guarda e o teste falharem; desfazer.
- [ ] `npx vitest run` e `npm run check`.
- [ ] Conferir no banco que nada ficou (`to_regclass('public.ronda_arkefit_itens')` nulo; colunas novas ausentes; `cron.job` sem `arke-ronda-arkefit`).
