# Módulo Parceiro: academias que indicam alunos para o Método ARKE

Especificação de 01/12/2026, a partir das decisões do responsável no mesmo dia. Aguarda a revisão dele antes do plano de implementação.

## Objetivo

A ArkeFit aborda academias de bairro e faz um **dia de avaliações** dentro delas: o Mapa ARKE e a Leitura Postural de quem quiser. Cada pessoa avaliada vira um lead da ArkeFit (o Método direto, pessoa física), marcado como **indicado** por aquela academia. Quando um indicado compra o Método, a academia ganha uma **comissão recorrente**, paga no próprio split do Asaas.

A academia parceira tem um acesso dentro do sistema principal, com a mesma cara do painel, para acompanhar os indicados e os ganhos. Assim ela conhece o sistema por dentro: é a porta para o plano completo depois.

O dia de avaliações também gera volume para **calibrar o leitor de postura**: o profissional confere cada achado do leitor, e o Jean ajusta as faixas com esses números.

**Sucesso:**
- uma academia parceira é cadastrada, o dia de avaliações acontece e cada avaliado entra no Pipeline como indicado dela;
- o indicado que compra o Método gera a comissão na carteira da academia, sem conta manual;
- a academia entra no painel e vê os indicados e os ganhos, e nada de saúde;
- o Jean vê, por achado, quanto o leitor concorda com o profissional.

## Decisões do responsável (01/12/2026)

| Tema | Decisão |
|---|---|
| Os avaliados | Viram leads da ArkeFit (Método direto), indicados pela academia |
| O ganho da academia | Comissão sobre o Método comprado pelo indicado |
| Como é paga | Split automático no Asaas, para a carteira da própria academia |
| O modelo | Porcentagem recorrente, em cada mensalidade do Método, enquanto o indicado continuar |
| O valor | Negociado por parceira, definido pelo Sócio na Visão Master; sem valor, ela não recebe. Travado na assinatura do indicado |
| O que a academia vê | Só o comercial: nome, data da avaliação, etapa e ganho. Nada de saúde, respostas do Mapa nem postura |
| Calibrar o leitor | O profissional concorda ou discorda de cada achado do leitor, sem guardar foto |

## 1. A academia parceira

- **É uma organização** do sistema, com a marca nova `organizations.parceira = true`, plano B2B `parceiro`, `valor_mensal_b2b = 0` e limite de alunos 0. Não paga nada à ArkeFit e não cobra alunos pelo sistema.
- **Conta no Asaas:** a parceira usa a conta própria (a ArkeFit não abre subcontas), com a carteira em `asaas_wallet_id`, a mesma coluna das academias. Sem carteira, a comissão não sai, e a tela avisa.
- **Comissão:** coluna `comissao_parceira_percentual` (numeric, nula = não recebe), gravada só pela função `definir_comissao_parceira(_organization_id, _percentual)`, do Sócio com as duas etapas, com auditoria, como o repasse (`definir_repasse_*`). A troca de carteira segue a regra que já existe (duas etapas, auditoria, aviso por e-mail).
- **Cadastro:** pela Visão Master, numa tela nova **Parceiras** (área Comercial; o valor da comissão é do Sócio). Cria a organização parceira, convida o responsável da academia (um acesso, papel `gestor`) e mostra a carteira, a comissão, os dias de avaliação, os indicados e os ganhos.
- **Bloqueio por pagamento:** não se aplica (ela não tem cobrança B2B). A ArkeFit pode desativar a parceria (`status`), e as comissões futuras param.

## 2. O acesso da parceira no painel

- Ela entra no **mesmo painel** das academias. Quando a organização é `parceira`, o menu mostra:
  - **Indicados:** a lista com nome, data da avaliação, a etapa (avaliado, em conversa, aderiu ao Método, não seguiu), a data da adesão e o ganho acumulado de cada um. Filtros por etapa e por dia de avaliação.
  - **Ganhos:** o mês atual e os anteriores, cada comissão (indicado, mensalidade, porcentagem, valor, data, situação no Asaas) e o total. Junto, o selo e o texto do Asaas como prestador (`<PrestadorPagamentos />`).
  - **Dias de avaliação:** os dias já feitos e o próximo, com quantos foram avaliados.
  - **Os outros itens do menu** aparecem com cadeado e "Disponível no plano ArkeFit", e levam a uma página que mostra o que cada um faz e o botão para falar com a ArkeFit. É a vitrine.
- **Só o comercial:** tudo sai de funções `security definer` que conferem o vínculo da pessoa com a parceira e devolvem só nome, datas, etapa e valores (`indicados_da_parceira()`, `ganhos_da_parceira()`). A parceira não lê `leads_comerciais`, `mapas`, `mapa_respostas` nem `leituras_posturais`; uma guarda nova trava isso (`parceiraSemSaude.guarda`).
- **LGPD:** a pessoa avaliada precisa saber que a academia onde foi avaliada verá o nome dela e se ela aderiu. Vai uma linha no aceite do Mapa quando ele é feito num dia de avaliações (versão nova do texto, com o hash na migration). O resto (as respostas, a postura) continua só com a ArkeFit.

## 3. O dia de avaliações

- **Tabela `dias_de_avaliacao`:** a parceira, a data, o local, quem da ArkeFit conduz e um código curto para o link.
- **O link do dia:** `/#/mapa/arkefit-metodo-online?dia=<código>`. O Mapa público do Método direto, que já cria o lead na frente pessoa física do Pipeline (`20261478`), passa a gravar no lead a parceira (`leads_comerciais.parceira_id`) e o dia (`dia_avaliacao_id`), com a origem nova `parceira`. Também dá para preencher no balcão, pela equipe da ArkeFit, com o mesmo efeito.
- **A Leitura Postural do avaliado:** feita pela equipe da ArkeFit logo depois do Mapa, como já acontece com o visitante da academia (`20261483`). Para isso, a leitura passa a poder ficar no lead comercial (`leituras_posturais.lead_comercial_id`), lida pela área Comercial, e sem foto, como no lead da academia.
- **No Pipeline e na Ronda da ArkeFit:** o indicado aparece com a marca da parceira. A Ronda já pega o lead novo; ganha só o rótulo.
- **O relatório do Mapa:** o avaliado leva o Relatório do Mapa, com o convite do Método direto (o fecho que já existe para o lead comercial).

## 4. A comissão no split do Asaas

- **Na adesão:** quando o indicado compra o Método direto (`asaas-create-subscription`, organização `metodo_direto`), se o lead dele tem parceira ativa, com carteira e comissão definida, a assinatura sai com um split **percentual** para a carteira da parceira (`percentualValue`). A porcentagem fica **travada** na assinatura (`aluno_assinaturas.parceira_id`, `comissao_parceira_percentual`), como o repasse fica travado hoje.
- **Sem carteira ou sem comissão:** a assinatura sai sem o split, e a Visão Master avisa que aquela parceira não está recebendo. Não se cria comissão retroativa.
- **O vínculo do aluno com a parceira:** quando o lead comercial é ganho e vira aluno do Método direto (`VenderMetodo`), o aluno recebe `parceira_id` (de onde ele veio). É isso que a assinatura lê.
- **O registro de cada comissão:** o webhook do Asaas, ao confirmar uma mensalidade do Método com split para parceira, grava a linha em `comissoes_parceira` (a parceira, o aluno, a cobrança, a porcentagem, o valor e a data), conferindo cada gravação (`webhookAsaas.guarda`). O status da comissão segue o da cobrança: o estorno marca a comissão como estornada.
- **A conta mora em três lugares, que mudam juntos:** o SQL (`comissao_parceira()`), o TypeScript (`src/lib/comissaoParceira.ts`) e a função de assinatura. Um teste confere os três com os mesmos casos, como o repasse.
- **A nota fiscal segue o split:** a parceira emite a nota da comissão dela, no CNPJ dela. A ArkeFit não emite pela parceira.

## 5. A calibração do leitor

- **Na revisão da leitura** feita no dia de avaliações (e em qualquer leitura, se o profissional quiser), cada achado ganha dois botões: **concordo** e **não concordo**, e um comentário opcional.
- **Tabela `conferencias_posturais`:** a leitura, a chave do achado, a versão da regra, o veredito, o comentário e quem conferiu. Sem foto, sem pontos novos.
- **Na Visão Master, para a equipe técnica:** por achado e por versão da regra, quantas leituras, a % de concordância e os comentários. É com isso que o Jean ajusta as faixas (`src/lib/leituraPostural.ts`, versão nova).

## Fora desta entrega

- O pagamento manual (PIX) de comissão: só o split.
- A comissão sobre a matrícula da própria parceira ou sobre o plano B2B.
- O app da parceira no celular além do painel responsivo.
- A guarda das fotos para treinar o leitor.

## Segurança

- Uma regra por tabela e operação, com a restritiva das duas etapas onde já existe.
- Toda função `security definer` confere quem chama.
- Gatilhos sem EXECUTE para o PUBLIC.
- A parceira não lê dado de saúde nem o lead comercial: só as funções do comercial (`parceiraSemSaude.guarda`).
- O dinheiro se grava só pelas funções do Sócio, nunca por update direto (`acessosArkefit.guarda`). A comissão e a carteira vão para a auditoria.
- Toda tela e chamada nova da Visão Master diz a área em `ROTAS_DA_VISAO_MASTER` e `CHAMADAS_DA_VISAO_MASTER`.
- A saída do aluno (anonimizar ou excluir) mantém as comissões já pagas, com o aluno anonimizado, porque são registro de dinheiro.

## Testes e prova

- **Regra pura:** a comissão (porcentagem, arredondamento, sem comissão, parceira inativa), com os mesmos casos no SQL e na função.
- **Banco, em transação desfeita:**
  - a parceira lê os indicados e os ganhos dela e nada das outras;
  - a parceira não lê Mapa, respostas nem postura;
  - o lead do link do dia nasce com a parceira;
  - só o Sócio define a comissão.
- **Sandbox do Asaas** (`npm run sandbox:...`, um roteiro novo): a assinatura do indicado sai com o split percentual para a carteira da parceira; a mensalidade confirmada grava a comissão; o estorno a marca.
- **Tela,** no computador e no celular: a Visão Master cadastra a parceira e o dia; o link do dia gera o lead; a parceira entra e vê os indicados, os ganhos e o menu com cadeados.
- **Defeito plantado** para ver um teste falhar.

## Documentação

- Central de Ajuda: artigos novos da parceira (Indicados, Ganhos) e da Visão Master (Parceiras, Dia de avaliações, Calibração); `npm run ajuda:indice`.
- `docs/SEGURANCA.md` (acesso novo da parceira) e `docs/INFRAESTRUTURA.md`, se mudar algo do Asaas.
- O texto novo do aceite do Mapa para o dia de avaliações, com a versão e o hash.
- O registro em `docs/registro/comercial.md`, com a linha "Conferido".
