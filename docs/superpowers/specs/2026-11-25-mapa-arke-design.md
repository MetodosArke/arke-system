# Mapa ARKE: o questionário de entrada e o Check de Rota (30, 60 e 90 dias)

Especificação de 25/11/2026. As perguntas foram aprovadas pelo Jean na mesma data (a primeira versão está em `https://claude.ai/artifact/T8EYNfxaQEWR51C4SdUtjb`). É a peça 1 da nossa versão do EcoMQV. A peça 2 é a Leitura Postural (`2026-11-25-leitura-postural-design.md`), e as duas fecham a primeira etapa.

## Objetivo

Toda pessoa que entra na academia (aluno novo, visitante, interessado pelo link) responde um questionário fechado. A equipe passa a saber:
- as 3 prioridades da pessoa;
- o perfil de atendimento;
- o sinal de progresso que ela quer notar;
- os pontos para conversar.

Aos 30, 60 e 90 dias, a Ronda traz o **Check de Rota**, a conversa com o roteiro pronto e as notas de 0 a 10. Nota baixa vira plano de ajuste, nota alta vira convite à indicação, e aos 90 dias a pessoa refaz o mapeamento.

**Sucesso:**
- a pessoa responde em 3 a 15 minutos;
- o professor abre a ficha e sabe como abordar;
- a conversa de 30 dias acontece com roteiro;
- a recepção nunca vê resposta de saúde.

## Decisões já tomadas

| Tema | Decisão |
|---|---|
| Versões | Três: Essencial (10), Padrão (15) e Completo (40). Uma contém a outra |
| Aceite pelo botão | Decisão do responsável em 25/11: o Mapa é **opcional e porta de entrada** (vira lead e abre a venda do Método B2C), **sem tela nem caixa de aceite**. Quem toca em **"Começar"** aceita, e uma linha logo acima do botão diz isso: "Ao começar, você concorda que a {academia} use as suas respostas, incluindo as de saúde, para montar o seu acompanhamento e entrar em contato." O clique grava a prova como os outros consentimentos (quem ou qual lead, quando, a versão e o hash do texto, o navegador), no propósito novo `mapa`, com a linha do hash na migration. As 40 perguntas ficam como foram aprovadas, inclusive a 23 na Essencial. Os demais aceites vêm na entrada do Método |
| Link | O interessado responde a Essencial pelo link e vira lead no Funil |
| Pós-venda | Para quem tem mapeamento, as conversas de 30, 60 e 90 dias substituem o pós-venda da Ronda |
| Conteúdo | As 40 perguntas da primeira versão, aprovadas pelo Jean |
| Nomes | **Mapa ARKE** (o questionário), **8 Pilares**, **Índice de Equilíbrio**, **Primeira Conquista** (o que a pessoa quer notar em 90 dias) e **Check de Rota** (as conversas). Os perfis: Recomeço, Rotina Intensa, Cuidado Especial, Equilíbrio, Alta Performance e Vitalidade. Escolhidos pelo responsável em 25/11 |
| Cálculo | Regra pura, sem IA |
| Pesos | Os desta especificação, versão `"1"`, para calibrar com as primeiras respostas |

## O conteúdo mora no código, com versão

`src/lib/mapeamento/conteudo.ts` guarda as perguntas, as opções, a versão em que cada pergunta entra (E, P ou C), a marca de saúde e os pesos. Tudo leva a constante `VERSAO_MAPEAMENTO = "1"`. O banco guarda as respostas com a versão; o resultado é **calculado na leitura** pela regra pura, então mudar o peso recalcula tudo sem migração de dados. O mesmo arquivo serve ao app e à edge function do link. A função importa um espelho com o mesmo texto, que um teste confere (como `textosConsentimento.test.ts`).

## O cálculo (`src/lib/mapeamento/calculo.ts`)

**Pilares:** sono, energia, dor (rótulo "Corpo sem dor"), mente ("Mente e estresse"), alimentação, movimento, trabalho ("Trabalho e rotina") e vínculos ("Vínculos e propósito").

- Cada opção dá de 0 a 4 pontos a um ou mais pilares. O pilar vai de 0 a 100: a soma dos pontos dividida pelo máximo possível **das perguntas respondidas** que pesam nele. Pilar sem pergunta respondida fica "sem dado", e não zero.
- **Faixas:** 0 a 24 "Em dia", 25 a 49 "Atenção", 50 a 74 "Prioridade" e 75 a 100 "Cuidado especial".
- **Índice de Equilíbrio:** 100 menos a média dos pilares com dado, arredondado.
- **Prioridades:** os 3 pilares com mais atenção, entre os que têm pelo menos 25.

### Pesos, versão "1"

A primeira opção listada é a de menor atenção, salvo indicação. "Ordinal 0-1-2-3" quer dizer que as opções valem 0, 1, 2 e 3 pontos, nessa ordem.

| Nº | Pilar ou pilares | Pontos |
|---|---|---|
| 1 | nenhum (perfil) | — |
| 2 | vínculos | sozinho 2, com companheiro 0, com filhos 0, com pais 1, com amigos 1 |
| 3 | trabalho | ordinal 0-1-2-3 |
| 4 | nenhum (caminho) | — |
| 5 | nenhum (ritmo) | — |
| 6 | nenhum (sinal) | — |
| 7 | movimento | nunca 3, uma vez 2, várias vezes 3, mais de 6 meses 0 |
| 8 | nenhum (risco de evasão) | — |
| 9 | trabalho | ordinal 0-1-2-3-4 |
| 10 | trabalho 1 por marca (máximo 3); dor 1 se "sentado", "em pé" ou "esforço físico" | marcação |
| 11 | dor e trabalho | ordinal 0-2-4 |
| 12 | movimento | 1–2: 2, 3: 1, 4: 0, 5 ou mais: 0 |
| 13 | movimento | até 30: 2, 30–45: 1, 45–60: 0, mais de 60: 0 |
| 14 | nenhum (agenda) | — |
| 15 | sono e energia | ordinal 0-1-3-4 |
| 16 | sono | ordinal 0-1-3-4 |
| 17 | sono | menos de 5: 4, 5–6: 3, 6–7: 1, 7–8: 0, mais de 8: 1 |
| 18 | energia | ordinal 0-1-2-4 |
| 19 | mente | ordinal 0-1-3-4 |
| 20 | mente e vínculos | ordinal 0-1-3-4 |
| 21 | mente | 2 por marca (máximo 4); "nada marcante" 0 |
| 22 | nenhum (serviço e confronto) | — |
| 23 | dor | ordinal 0-1-3-4 |
| 24 | dor | 1 por região (máximo 4) |
| 25 | dor 2 se houver condição; perfil "Cuidado Especial" | marcação |
| 26 | mente 3 se "ansiedade, humor ou sono"; perfil "Cuidado Especial" | marcação |
| 27 | dor e movimento | ordinal 0-2-4 |
| 28 | alimentação | ordinal 0-1-3-4 |
| 29 | alimentação | 1 por marca (máximo 4); "nada disso" 0 |
| 30 | alimentação | 1–2: 3, 3: 1, 4–5: 0, 6 ou mais: 0 |
| 31, 32 | nenhum (contexto) | — |
| 33 | movimento | ordinal 4-2-1-0 (quase nada vale 4) |
| 34, 35, 36 | nenhum (perfil e assuntos) | — |
| 37 | vínculos | todas 0 (só o roteiro) |
| 38 | vínculos | nenhuma marca: 3; uma: 1; duas ou mais: 0 |
| 39, 40 | nenhum (assuntos) | — |

### Pontos para conversar (versão "1")

Aparecem quando as duas respostas existem:

1. 15 "descansado" e 16 "quase todo dia";
2. 23 "não" e 11 "quase sempre";
3. emagrecer na 4 com 5 "prioridade máxima", e 12 "1–2" com 13 "até 30";
4. 20 "bem" e 22 "psicólogo";
5. 28 "organizada" e três ou mais marcas na 29;
6. 7 "várias vezes" e 8 "não vi resultado": a primeira conversa vem aos 21 dias, em vez de 30;
7. 18 "sobra" e 15 "exausto".

### Perfis (até 2, nesta ordem de prioridade)

1. **Cuidado Especial:** alguma condição na 25, remédio na 26 (exceto "não") ou dor "forte" na 23.
2. **Recomeço:** 7 "nunca" ou "várias vezes", ou 8 "não vi resultado" ou "me senti sozinho".
3. **Rotina Intensa:** 9 "10–12" ou "mais de 12", ou 3 com 2 ou mais e 12 "1–2".
4. **Equilíbrio:** pilar mente em 50 ou mais, ou alguma marca na 21 além de "nada marcante".
5. **Vitalidade:** 1 "46–59" ou "60 ou mais", e na 4 "manter a saúde com a idade" ou "indicação médica".
6. **Alta Performance:** na 4 "força" ou "esporte", ou alguma marca na 34.

Cada perfil tem um texto curto para a equipe (como acolher, o que evitar, ritmo inicial), escrito na primeira versão.

### Os textos dos perfis (aprovados em 25/11)

| Perfil | Quem é | Como acolher | O que evitar | Ritmo das primeiras semanas |
|---|---|---|---|---|
| Recomeço | Nunca treinou, ou já começou e parou várias vezes, muitas vezes por não ver resultado ou se sentir deslocado. | Apresente a academia e as pessoas, combine uma meta pequena para a primeira semana e comemore quando ela vier. Esteja por perto nos primeiros treinos. | Treino longo, muita informação de uma vez e comparar com os outros. | 2 a 3 treinos curtos por semana; a constância vale mais que a carga. |
| Rotina Intensa | Trabalha mais de 10 horas, cuida de filhos ou pais, tem pouco tempo e chega cansado ou com tensão do trabalho. | Mostre que 30 a 45 minutos bem usados resolvem. Comece pelo que alivia o dia: mobilidade, postura, energia. Ajuste o horário à rotina real. | Planos que pedem mais dias do que a pessoa tem e cobrança por falta. | Treinos curtos e completos nos dias que ela tem; o ganho de disposição vem antes do estético. |
| Cuidado Especial | Tem condição de saúde, usa remédio contínuo ou sente dor forte. | Confira o PAR-Q e a liberação, ouça o histórico e explique cada adaptação. A equipe técnica atende primeiro. | Prometer prazo ou resultado, e qualquer exercício que a dor contraindique sem orientação. | Progressão lenta e conversa a cada semana; ao primeiro sinal de piora, encaminhe. |
| Equilíbrio | Estresse, ansiedade, sono ruim ou uma fase difícil na vida (luto, separação, mudança). | Pergunte como a pessoa está, e não só como foi o treino. Mostre o treino como o momento dela no dia. | Ambiente de cobrança, metas agressivas e comentários sobre o corpo. | Constância antes de intensidade; aulas coletivas e treinos com música ajudam. |
| Alta Performance | Pratica ou quer praticar um esporte, ou busca força e desempenho. | Combine uma meta que se mede (carga, tempo, distância) e mostre a progressão. Use a linguagem do esporte dela. | Treino genérico sem relação com o objetivo e progressão parada. | 3 a 5 treinos por semana com periodização; avaliações a cada 4 a 6 semanas. |
| Vitalidade | 46 anos ou mais, com foco em manter a saúde, a autonomia e a disposição, muitas vezes por indicação médica. | Valorize equilíbrio, força funcional e o dia a dia (escada, sacola, netos). Use o exame e a disposição como medida de progresso. | Impacto alto no começo e comparação com gente mais nova. | 2 a 4 treinos por semana, força e equilíbrio primeiro; reavalie a cada 90 dias. |

### Caminho e Primeira Conquista

- **Caminho:** a primeira escolha da pergunta 4 dá o caminho. Emagrecer com saúde → Emagrecimento com saúde. Força → Força e condicionamento. Disposição ou cabeça → Bem-estar. Dores → Alívio de dores. Esporte → Performance esportiva. Indicação médica ou idade → Maturidade ativa.
- **Primeira Conquista:** a pergunta 6; na Essencial e na Padrão, deduzido da 4 (emagrecer → roupa servindo, força → força, disposição → ânimo, dores → menos dor, cabeça → dormir melhor, esporte → render no esporte, médica → exame melhor, idade → mais fôlego).

## Dados

- **`mapeamentos`:** `id`, `organization_id`, `aluno_id` nulo, `lead_id` nulo (exatamente um dos dois, por `check`), `versao_conteudo`, `tamanho` (`essencial`, `padrao` ou `completo`), `respondido_em`, `respondido_por` (quem estava logado, nulo pelo link), `origem` (`app`, `balcao` ou `link`), `primeira_conquista`, `faixa_idade`.
  - Leem: a equipe da academia que vê o aluno, incluindo a recepção; o aluno, o dele.
  - **Não há resposta de saúde aqui.**
- **`mapeamento_respostas`:** `mapeamento_id` (chave), `organization_id`, `respostas jsonb` (número da pergunta → opções ou texto).
  - Leem: quem atende saúde (a mesma regra da anamnese: professor, gestor, nutricionista e o mentor no Método) e o aluno, a dele. A recepção não lê.
  - Mais a restritiva "duas etapas".
- **Gravação:** só por RPC (`responder_mapeamento`, logado) ou pela edge function do link. As duas tabelas nascem na mesma transação, e o RLS não deixa inserir direto. Mapeamento não se edita: refaz-se.
- **Lead que vira aluno:** quando o lead do Funil se matricula, o mapeamento passa para o aluno (`aluno_id` preenchido, `lead_id` mantido para o histórico). Ao completar a Padrão, só aparecem as perguntas que faltam.
- **`mapa_check_rota`:** `id`, `organization_id`, `mapeamento_id`, `marco` (21, 30, 60 ou 90), `item_id` (da Ronda), `notas jsonb` (sinal e pilares → 0 a 10), `media`, `desfecho` (`ajuste`, `segue` ou `indicacao`), `criado_por`, `created_at`. RLS de saúde, mais as duas etapas. Grava só pela RPC `registrar_check_rota`.
- **`organizations.mapeamento_tamanho`:** padrão `padrao`, para o app.
- **`leads`:** ganha `indicado_por_aluno_id` e `relacao` (família, trabalho, amigo, outro), para a indicação vinda da conversa.
- **Saída do aluno:** apaga `mapeamento_respostas` e `mapa_check_rota`, e mantém `mapeamentos` anonimizado (`saidaDoAluno.guarda`).

## Como cada um responde

- **Aluno, pelo app:**
  - sem mapeamento, a Próxima Ação passa a ser "Faça o seu Mapeamento", na versão da academia;
  - o aluno do Método faz o Completo, e o acolhimento M.A.P.A. continua como está nesta entrega (trocar um pelo outro fica para depois, com o mentor);
  - sem tela de aceite: o botão "Começar" traz a linha do aceite e grava a prova; com isso, todas as perguntas da versão aparecem;
  - para o menor, vale a trava de sempre.
- **Recepção, no balcão:** a Essencial com o visitante, na tela do Funil ("Mapear visitante"). Grava o lead e o mapeamento.
- **Interessado, pelo link:**
  - o endereço é `/#/mapeamento/<academia>?origem=<texto>`, numa página pública com a marca da academia;
  - na primeira tela vêm nome, telefone e o botão "Começar", com a linha do aceite logo acima; a edge function grava a prova do clique junto com o lead;
  - em seguida a Essencial;
  - a edge function `mapeamento-publico` (com `verify_jwt` falso, captcha por `_shared/captcha.ts` e `dentroDoFreio`) cria o lead em `novo`, com a origem, e o mapeamento;
  - faixa "até 17" encerra com "Responda na academia, com o seu responsável".

## Onde aparece

- **Ficha do aluno, aba Mapeamento:**
  - Índice de Equilíbrio, os 8 pilares em barras com a faixa, as 3 prioridades, os perfis com o texto, os pontos para conversar, o caminho, o sinal e os assuntos (38 a 40);
  - a evolução entre mapeamentos.
  - A recepção vê só "Mapeamento feito em dd/mm" e o caminho.
- **Ficha do lead no Funil:** o mesmo, com a mesma regra; a recepção vê o selo "Mapeado".
- **App do aluno, em Evolução, "Seu Mapa":** os pilares fortes e os para fortalecer, sem número de gravidade, e o sinal escolhido.
- **Prescrição:** ao montar o treino, um quadro com o caminho, os perfis, os dias, o tempo, as dores (para quem lê saúde) e o lugar preferido. A ficha sugerida automaticamente fica para quando houver o acervo das 40 fichas.

## As conversas na Ronda

- **Fase nova `check_rota` ("Check de Rota"),** no grupo Fidelização:
  - a rotina gera o item no dia exato de cada marco (30, 60 ou 90 dias depois do mapeamento; 21 em vez de 30 quando o ponto 6 aparece);
  - o item vai para o **professor de referência**;
  - sem professor, fica na Ronda geral, mas **só para a gestão**: `pode_ver_item_ronda` passa a receber a fase, e a recepção não vê `check_rota`;
  - aluno do Método fica fora (é do mentor).
- **Pós-venda:** o pós-venda deixa de nascer para quem tem mapeamento.
- **O roteiro:**
  - monta-se com o nome, o que a move (37), a Primeira Conquista (6) e as 3 prioridades;
  - abre com a frase do marco ("já faz um mês…", "nove semanas…", "fechamos 90 dias…");
  - na conversa de 60 e na de 90, lembra a nota anterior;
  - é texto puro no código, sem IA.
- **A ficha da conversa:** até 4 notas de 0 a 10 (a Primeira Conquista e as 3 prioridades), o comentário e o canal, gravados pela RPC `registrar_check_rota`, que também marca o item feito.
- **O desfecho, pela média:**
  - **0 a 6:** abre a tarefa `ajuste_plano` para o professor de referência (ou para quem atende saúde, se a prioridade for de saúde), com o prazo de sempre. A ficha oferece **"Marcar conversa"**, que cria um agendamento com o professor pelo fluxo de agendamentos que já existe.
  - **7 a 8:** segue; a nota fica no histórico.
  - **9 a 10:** a ficha mostra o convite à indicação, com o roteiro ("tem alguém perto de você que também…"), e o formulário cria o lead com `indicado_por_aluno_id` e a `relacao`.
- **Aos 90 dias,** o item convida a refazer o mapeamento. O aluno recebe a Próxima Ação "Refaça o seu Mapeamento", e a ficha passa a comparar os dois.

## Segurança

- RLS com uma regra por operação, mais a restritiva "duas etapas" nas tabelas com aluno.
- RPCs `security definer` conferem quem chama e as duas etapas.
- Gatilhos sem EXECUTE para o PUBLIC.
- A edge function pública responde só ao que precisa, sem a mensagem crua do banco (`respostaSemErroInterno.guarda`), com log por `resumoDoErro`.
- Guarda nova: nenhuma resposta de saúde fora de `mapeamento_respostas` (`mapeamentoSemSaude.guarda`).

## Testes e prova

1. **Regra pura:**
   - cada pilar com respostas sintéticas;
   - pilar sem dado;
   - faixas, índice e prioridades;
   - os 7 pontos para conversar;
   - os 6 perfis e a ordem deles;
   - caminho e sinal deduzidos;
   - versões E, P e C sem pergunta repetida;
   - o espelho da função igual ao app.
2. **Banco, em transação desfeita:**
   - a recepção não lê respostas nem conexões;
   - o professor lê;
   - o aluno lê o dele;
   - o lead vira aluno e leva o mapeamento;
   - a rotina gera a `check_rota` no marco e não gera o pós-venda;
   - o desfecho abre `ajuste_plano` ou cria a indicação;
   - a saída do aluno apaga as respostas.
3. **Edge function:**
   - `npm run check`;
   - uma chamada de verdade ao link de homologação, com o lead apagado no fim.
4. **Tela na Ponto Alto,** no computador e no celular:
   - o aluno responde a Padrão;
   - a recepção mapeia um visitante;
   - o link público;
   - a ficha do professor;
   - a conversa de 30 dias, forçada para hoje.
5. **Defeito plantado,** por exemplo um peso trocado.

## Documentação

- Artigos da Central de Ajuda: "Mapeamento ARKE" (equipe), "Seu Mapa" (aluno) e "Conversas de acompanhamento"; e `npm run ajuda:indice`.
- `docs/SEGURANCA.md`: a página pública nova.
- O registro em `docs/registro/`, com a linha "Conferido".

## Fora desta entrega

- A ficha de treino sugerida automaticamente (depende do acervo).
- Trocar o acolhimento do Método pelo Completo.
- O painel da base e a pergunta "pagaria pelo serviço".
- Os links de captação com página de aula experimental (etapa 5 do CRM).

## Anexo: as 40 perguntas (aprovadas pelo Jean em 25/11)

Legenda: E entra na Essencial, P na Padrão e C só no Completo; [saúde] fica em `mapeamento_respostas` e a recepção não vê. A Primeira Conquista é a pergunta 6.


### 1 · Você

1. **Qual é a sua faixa de idade?** (E). Opções: Até 17 · 18 a 25 · 26 a 35 · 36 a 45 · 46 a 59 · 60 ou mais. _Perfil. Para o aluno, sai da data de nascimento sem perguntar. "Até 17" abre o aceite do responsável._
2. **Com quem você mora?** (C). Opções: Sozinho(a) · Com companheiro(a) · Com filhos · Com pais ou família · Divido com amigos. _Vínculos_
3. **Alguém depende do seu tempo no dia a dia (filhos, pais, outros)?** (C). Opções: Não · 1 pessoa · 2 pessoas · 3 ou mais. _Rotina_

### 2 · O que você busca

4. **O que mais te trouxe até aqui agora? Escolha até 2.** (E). Opções: Emagrecer com saúde · Ganhar força e músculo · Ter mais disposição · Aliviar dores · Cuidar da cabeça e do estresse · Melhorar num esporte · Indicação médica · Manter a saúde com a idade. _Caminho indicado_
5. **Quanto isso é prioridade na sua vida hoje?** (C). Opções: Quero começar com calma · É importante · É prioridade máxima. _Ritmo inicial; confronta com 12 e 13_
6. **Daqui a 90 dias, qual sinal você quer notar primeiro?** (C). Opções: A roupa servindo melhor · Dormir melhor · Menos dor · Mais fôlego · Mais força · Mais ânimo no dia · Um exame melhor · Render mais no meu esporte. _Sinal de progresso: é a pergunta das conversas de 30, 60 e 90 dias. Na Essencial e na Padrão, sai da pergunta 4._
7. **Você já começou a treinar e parou antes?** (C). Opções: Nunca treinei · Parei uma vez · Parei várias vezes · Treino há mais de 6 meses sem parar. _Perfil "Retomada"_
8. **Quando parou, o que pesou mais?** (C). Opções: Falta de tempo · Não vi resultado · Dor ou lesão · Me senti sozinho(a) ou deslocado(a) · Custo · Mudança de rotina · Não se aplica. _Risco de evasão: diz o que vigiar_

### 3 · Rotina e trabalho

9. **Quantas horas por dia você trabalha ou estuda?** (E). Opções: Até 6 · 6 a 8 · 8 a 10 · 10 a 12 · Mais de 12. _Trabalho e rotina_
10. **Como o seu trabalho pesa no corpo? Escolha quantas quiser.** (P). Opções: Muito tempo sentado(a) · Muito tempo em pé · Esforço físico · Dirijo muito · Muita tela · Muita cobrança mental. _Trabalho e rotina · Corpo sem dor_
11. **O trabalho te deixa com dor ou tensão no fim do dia?** (C, saúde). Opções: Nunca · Às vezes · Quase sempre. _Corpo sem dor · Trabalho e rotina_
12. **Quantos dias por semana você consegue treinar de verdade?** (E). Opções: 1 a 2 · 3 · 4 · 5 ou mais. _Ritmo inicial e a meta de constância do aluno_
13. **Quanto tempo cabe em cada treino?** (P). Opções: Até 30 min · 30 a 45 min · 45 a 60 min · Mais de 60 min. _Prescrição_
14. **Em que horário você costuma conseguir treinar?** (C). Opções: Manhã cedo · Manhã · Almoço · Tarde · Noite · Varia. _Agenda das conversas e dos convites_

### 4 · Sono, energia e cabeça

15. **Como você acorda na maioria dos dias?** (E). Opções: Descansado(a) · Ok · Cansado(a) · Exausto(a). _Sono e recuperação_
16. **Você tem dificuldade para dormir, ou sono durante o dia?** (P, saúde). Opções: Nunca · Às vezes · Com frequência · Quase todo dia. _Sono e recuperação; confronta com 15_
17. **Quantas horas você dorme por noite?** (C). Opções: Menos de 5 · 5 a 6 · 6 a 7 · 7 a 8 · Mais de 8. _Sono e recuperação_
18. **Como anda a sua energia para o dia a dia?** (E). Opções: Sobra · Dá conta · Falta no fim do dia · Falta o dia todo. _Energia e disposição_
19. **Com que frequência você se sente estressado(a) ou ansioso(a)?** (P, saúde). Opções: Raramente · Às vezes · Com frequência · Quase sempre. _Mente e estresse_
20. **Como esteve o seu humor nas últimas semanas?** (C, saúde). Opções: Bem · Oscilando · Pra baixo · Muito pra baixo. _Mente e estresse · Vínculos e propósito_
21. **Algo marcou os seus últimos dois anos? Escolha quantas quiser.** (C, saúde). Opções: Perda de alguém · Separação · Mudança de emprego ou cidade · Problema de saúde · Chegada de filho(a) · Nada marcante. _Mente e estresse; perfil "Equilíbrio"_
22. **Que profissional você sente que mais te ajudaria agora?** (C). Opções: Nutricionista · Professor ou personal · Fisioterapeuta · Psicólogo(a) · Médico(a) · Nenhum agora. _Serviço extra; confronta com 20_

### 5 · Corpo e saúde

23. **Você sente alguma dor no dia a dia?** (E, saúde). Opções: Não · Leve · Moderada · Forte. _Corpo sem dor_
24. **Onde? Escolha quantas quiser.** (P, saúde). Opções: Pescoço · Ombros · Costas ou lombar · Quadril · Joelho · Tornozelo ou pé · Punho ou cotovelo · Outro lugar. _Corpo sem dor; vai para o professor junto com o treino_
25. **Você tem alguma condição de saúde que pede cuidado no treino? Escolha quantas quiser.** (C, saúde). Opções: Pressão alta · Diabetes · Coração · Doença autoimune · Respiratória · Gestação ou pós-parto · Cirurgia recente · Nenhuma. _Perfil "Cuidado"; complementa o PAR-Q, sem substituí-lo_
26. **Você usa algum remédio contínuo?** (C, saúde). Opções: Não · Para pressão ou coração · Para ansiedade, humor ou sono · Para emagrecer (inclui caneta) · Outro. _Perfil "Cuidado" · Mente e estresse_
27. **Algum movimento você não consegue ou evita fazer?** (C, saúde). Opções: Não · Sim, mas consigo adaptar · Sim, preciso de orientação. _Corpo sem dor; prescrição_

### 6 · Alimentação

28. **Como você descreveria a sua alimentação hoje?** (E). Opções: Organizada · Razoável · Bagunçada · Nem penso nisso. _Alimentação e hidratação_
29. **O que mais acontece no seu dia? Escolha quantas quiser.** (C). Opções: Pulo refeição · Fico muito tempo sem comer · Bebo pouca água · Como muito à noite · Doce todo dia · Pedido por aplicativo com frequência · Belisco o dia todo · Nada disso. _Alimentação e hidratação; confronta com 28_
30. **Quantas refeições você faz por dia?** (C). Opções: 1 a 2 · 3 · 4 a 5 · 6 ou mais. _Alimentação e hidratação_
31. **Você já usa algum suplemento? Escolha quantos quiser.** (C). Opções: Whey · Creatina · Ômega 3 · Multivitamínico · Outro · Nenhum. _Contexto para a nutricionista. Só registra o uso, sem recomendar._
32. **Tem algum alimento que você não come ou não pode comer?** (C). Opções: Texto livre, opcional (vem do acolhimento). _Dieta_

### 7 · Movimento

33. **Fora da academia, você se movimenta?** (E). Opções: Quase nada · Caminho um pouco · Faço alguma atividade · Pratico esporte. _Movimento e condicionamento_
34. **Que esporte ou atividade você gosta ou gostaria de fazer? Escolha quantos quiser.** (C). Opções: Corrida · Bike · Natação · Lutas · Futebol ou quadra · Dança · Trilha · Nenhum. _Perfil "Performance"; convites para aulas_
35. **Onde você se sente melhor treinando?** (C). Opções: Musculação · Funcional · Aulas coletivas · Cardio · Ao ar livre · Ainda não sei. _Prescrição e convites_
36. **Como você prefere treinar?** (C). Opções: Sozinho(a), no meu ritmo · Com companhia · Com o professor por perto · Em grupo. _Como o professor se aproxima_

### 8 · Você além do treino

37. **Numa palavra, o que te move?** (E). Opções: Saúde · Família · Autoestima · Desempenho · Liberdade · Longevidade. _Vínculos e propósito; abre o roteiro das conversas_
38. **O que te faz bem fora daqui? Escolha quantas quiser.** (C). Opções: Família · Amigos · Música · Leitura, filmes e séries · Natureza · Fé · Cozinhar · Viajar · Animais. _Assunto para o professor puxar conversa_
39. **Que música te anima a treinar? Escolha quantas quiser.** (C). Opções: Sertanejo · Pop · Rock · Eletrônica · Funk · MPB · Gospel · Pagode ou samba · Rap. _Assunto para o professor_
40. **Tem bichinho em casa?** (C). Opções: Cachorro · Gato · Pássaro · Outro · Não tenho. _Assunto para o professor_
