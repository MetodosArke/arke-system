# Produto e princípios

A visão do sistema, a stack e os princípios, como estavam no CLAUDE.md até 05/10/2026. As regras vigentes, resumidas, estão no CLAUDE.md.

## Visão Geral do Sistema
O ARKE é uma plataforma SaaS B2B/B2C para academias, studios e personal trainers que combina software de acompanhamento com uma metodologia ativa de atendimento, treino e nutrição (M.A.P.A.®, R.O.T.A.®, APEX® e LEGADO®) para reduzir o churn evitável e incrementar a receita das academias parceiras[span_51](start_span)[span_51](end_span)[span_52](start_span)[span_52](end_span).

## Arquitetura e Stack
- **Frontend:** React + TypeScript, Vite, TailwindCSS, Shadcn/UI, Lucide React[span_53](start_span)[span_53](end_span).
- **Backend & Banco de Dados:** Supabase (Auth, PostgreSQL, Row Level Security - RLS, Storage, Edge Functions)[span_54](start_span)[span_54](end_span).
- **Hospedagem:** Vercel[span_55](start_span)[span_55](end_span).
- **Mapa de toda a infraestrutura** (serviços, domínios, DNS, nomes dos segredos e onde cada um mora, sem nenhum valor): `docs/INFRAESTRUTURA.md`. O repositório é público; o arquivo não leva segredo, login nem caminho de máquina. Cada troca de serviço, domínio ou chave o atualiza no mesmo PR.

## Princípios de Engenharia e Regras Estritas
1. **Multitenancy em Primeiro Lugar:** Toda e qualquer tabela do banco (alunos, treinos, dietas, agendamentos, tarefas) deve conter a coluna `organization_id` (ou `academia_id`) e ter políticas de RLS ativas desde o primeiro script SQL[span_56](start_span)[span_56](end_span).
2. **Construção em Camadas:** Não introduzir integrações de hardware (catracas) ou agregadores (Gympass) antes que o núcleo de Auth, RLS e a Metodologia ARKE estejam 100% validados[span_57](start_span)[span_57](end_span).
3. **Sem Dados Mockados em Produção:** O sistema deve consumir estritamente dados em tempo real do Supabase ou exibir empty states claros.
4. **Ciclo Completo de Atendimento:** Uma pendência só é encerrada quando há um desfecho registrado (*Motivo → Responsável → Prazo → Ação → Desfecho → Próxima Checagem*)[span_58](start_span)[span_58](end_span).

## UX do Aluno & Diretrizes de Retenção Humanizada
- **Home Focada em Ação:** Prioridade para *Próxima Ação*, *Progresso Semanal*, *Próximo Evento de Acompanhamento* e *Botão de Ajuda*[span_59](start_span)[span_59](end_span). Dicas e gráficos ficam em segundo plano[span_60](start_span)[span_60](end_span).

  > Implementação: `src/lib/proximaAcao.ts` (`definirProximaAcao`) decide o único bloco de topo da home do aluno, na ordem *ficha ainda não publicada* → *treinar hoje* → *check-in do dia* → *hidratação* → *em dia*. É função pura justamente para a regra ficar testável sem subir Supabase. "Em dia" é desfecho legítimo: sem ele a tela inventaria pendência só para ter o que mostrar, e quando a ficha ainda não saiu o card não oferece botão — a bola está com a academia, e mandar o aluno procurar algo que não existe seria pior do que dizer a verdade. Abaixo dela vêm Progresso Semanal, Próximo Evento, o check-in (`#check-in-do-dia`) e o registro de alerta; atalhos de navegação, água (`#diario-agua`) e pontuação de engajamento ficam no segundo plano, como manda a diretriz.
- **Perguntas Construtivas:** Substituição de "Como está sua dedicação?" por "Como está sendo seguir seu plano?" (opções: Funcionando bem / Preciso de ajuste / Com dificuldade / Quero falar com alguém)[span_61](start_span)[span_61](end_span).
- **Gamificação Positiva (Fim da Punição):** Registros de dor, pedidos de ajuda ou faltas justificadas (viagem/trabalho) NÃO tiram pontos do aluno[span_62](start_span)[span_62](end_span). Rankings corporais (gordura/músculo) são proibidos nos painéis gerais, restritos apenas à evolução individual e privada do aluno[span_63](start_span)[span_63](end_span).
- **Constância vs. Adesão:** Aluno com meta de 2 treinos/semana que cumpre ambos tem 100% de constância; não deve ser penalizado em relação a quem treina 6 vezes[span_64](start_span)[span_64](end_span).

## Rodada 3 do app: erro não é vazio, data pura e acessibilidade (06/10/2026)

Achados médios da auditoria de prontidão de 05/10, na parte do app.

**Erro de consulta não é estado vazio.** Fora da Visão Master e das páginas públicas, quase nenhuma tela tratava o erro da consulta. Num soluço de rede, a lista de alunos dizia "Nenhum aluno cadastrado ainda." e o treino do aluno, "Nenhum treino publicado ainda.". O gestor achava que tinha perdido a base e importava de novo; o aluno achava que a academia tinha apagado o treino. Isso contraria o princípio "dado real ou estado vazio claro": vazio só é verdade quando a consulta respondeu.
- `<ErroAoCarregar>` (`src/components/ErroAoCarregar.tsx`) diz o que não carregou, que nada foi apagado, e oferece **Tentar de novo**.
- Entrou em 42 lugares de 26 telas e componentes. **Gestão:** lista de alunos, painel inicial (os diálogos de avaliação e retorno), financeiro (lançamentos, equipe, comissões), retenção, equipe, catracas (dispositivos, parceiros, acessos), conferência dos parceiros, comunicados, acompanhamento ARKE, cobranças avulsas, notas fiscais, avaliação física, planos, desafios, prescrição de treino e de dieta (modelos, exercícios, a ficha carregada, o histórico). **Aluno:** treino, dieta, evolução, agenda, pagamentos, desafios, competições, o chat com a equipe e com o mentor, o feed.
- Com a lista já carregada, um erro de atualização não troca a lista pelo aviso: o dado anterior é real.
- O treino, a dieta e o chat engoliam o erro da própria leitura (`const { data } = await ...` sem conferir), e o erro virava "nenhum". Agora o erro sobe.
- `estadoVazio.guarda.test.ts` lê cada `useQuery` com estado vazio e cobra que a desestruturação tome o `error` (ou `isError`) e o use. As 16 telas que ainda não tratam estão listadas com o motivo (a ficha do aluno, que outra frente mexia; a Visão Master; a implantação), e a lista só diminui: o teste falha se uma delas for consertada sem sair da lista. *Superado em 06/10/2026: as 15 foram tratadas e a lista está vazia; a porta do aceite ficou como exceção declarada (ver "Rodada 3 do app, fechamento", abaixo).*

**Três brechas que as guardas deixavam passar.**
- `ConferenciaParceiros` pedia `.limit(2000)`: a API para em mil, com status 200, e o repasse do Wellhub e do TotalPass era conferido contra um número cortado. Passou a ler em páginas. `paginar.guarda` ganhou a regra 3: nenhum `.limit()` passa de mil, no app e nas funções, com a constante do arquivo resolvida.
- `ControleDieta` lia `new Date(a.data)`: a data pura vira meia-noite em UTC, 21h da véspera em Brasília, e o domingo caía antes do começo da semana e sumia do resumo. `DesafiosPainel` comparava `new Date(d.data_fim) >= new Date()`, e o desafio aparecia encerrado desde as 21h da véspera. Os dois comparam texto com texto (`semanaBrasilia()`, nova, e `hojeBrasilia()`). `dataBrasilia.guarda` recusa `new Date()` sobre coluna `date`; a lista das colunas sai das próprias migrations, então coluna nova entra sozinha.

**Acessibilidade.**
- **Contraste.** O dourado da marca como texto dava 2,06:1 sobre o fundo claro. O botão continua com o dourado (#D9A520, e o amarelo #FFC700 no escuro); o texto (`text-primary`) lê um token próprio, `--primary-texto`, o mesmo dourado mais fechado (#89650B). Pelo `textColor` do Tailwind, `bg-primary`, `border-primary` e o anel não mudam. O mesmo para `text-destructive` (no escuro, o vermelho do botão dava 2,97:1 sobre o card), `text-success` e `text-warning`. O cinza do texto secundário foi de 45% para 38% de luminosidade no claro, e de 50% para 56% no escuro. O texto sobre o dourado do hover passou de branco para escuro. O logotipo não é texto: ele fica no dourado da marca (`text-marca`).
- **Antes e depois** (texto pequeno pede 4,5:1):

  | Par | Antes | Depois |
  |---|---|---|
  | claro: `text-primary` sobre o fundo / o card / o muted | 2,06 / 2,25 / 1,94 | 4,91 / 5,34 / 4,61 |
  | claro: `muted-foreground` sobre o fundo / o card / o muted | 4,23 / 4,60 / 3,97 | 5,50 / 5,99 / 5,17 |
  | claro: `accent-foreground` sobre `accent` | 3,04 | 6,40 |
  | claro: `text-destructive` sobre o fundo; branco sobre o botão | 4,50; 4,90 | 5,14; 5,60 |
  | escuro: `text-destructive` sobre o card / o fundo / o muted | 2,97 / 3,18 / 2,73 | 5,59 / 5,97 / 5,14 |
  | escuro: `muted-foreground` sobre o muted / o card | 4,30 / 4,68 | 5,24 / 5,69 |

- **A cor da academia.** A academia que troca a cor do app ganhava só o tom do botão (3:1). Como texto, a cor precisa de 4,5:1: `tomParaTexto()` escurece no claro e clareia no escuro até chegar lá, e a marca ganha o `--primary-texto` dela. A prévia da tela de marca mostra o link nesse tom.
- **Zoom.** `user-scalable=no` impedia ampliar a tela. Saiu. Para o iPhone não ampliar sozinho ao tocar num campo, a caixa de texto (`Textarea`) passou a 16px no celular, como o `Input` já era.
- **Rótulos.** O detector da auditoria por expressão regular se perdia no `>` de `onClick={() => ...}`; o novo usa o compilador do TypeScript. Achou 37 botões só de ícone sem nome; 36 ganharam `aria-label` (o menu e o recolher do menu, o tema no painel e na tela de entrar, o enviar do chat e do comentário, os meses e os dias do calendário, editar e excluir nos painéis, o descanso do treino, o fechar do aviso de instalação, entre outros), e o 37º estava no `Register.tsx`, que saiu da main nesta rodada.
- **Carregando.** Os spinners de tela inteira (a raiz, a rota protegida, o vínculo do aluno, o convite) não se anunciavam. `<CarregandoTela />` tem `role="status"`.
- `acessibilidade.guarda.test.ts` confere as contas de contraste lendo `index.css`, o `textColor`, o zoom, os rótulos (com o compilador) e os spinners.

**Defeitos do caminho.**
- As guardas novas pegaram os comentários do próprio conserto: "o `.limit(2000)` que havia aqui" e "lida com `new Date(a.data)`" casavam com o padrão. Os comentários foram reescritos.
- A primeira versão da tela mostrava o aviso de erro mesmo com a lista anterior na tela, numa atualização em segundo plano que falhava. O aviso passou a aparecer só sem dado.
- A cor da academia sobrescreve `--primary` na hora: sem o `--primary-texto` dela, o texto ficaria no dourado da ArkeFit numa academia de marca azul. A conta entrou em `marcaAcademia.ts`, com teste.
- Ler e montar a árvore de cerca de 300 telas passa dos 5 s numa máquina lenta: a guarda filtra antes as telas que têm botão ou spinner e ganhou prazo de 60 s.
- Na volta sobre a main, o `Register.tsx` tinha saído (a outra frente), e a guarda de rótulos acusou a exceção que sobrou; a tela de entrar ganhou os dois rótulos que faltavam.

**Conferido:** `npx vitest run`: 1.176 testes em 158 arquivos, todos passando (46 novos: as guardas de estado vazio, de acessibilidade e as brechas, `semanaBrasilia`, o tom de texto da marca, o componente de erro e o erro nas cobranças avulsas). `npm run check` sem erro (27 avisos, de arquivos anteriores), com as 56 funções no `deno check` e nenhuma vulnerabilidade alta. **Defeitos plantados**, um por achado, no código e nunca no banco, todos pegos pelo teste certo: a lista de alunos sem tomar o erro (`estadoVazio.guarda`); o `.limit(2000)` de volta (`paginar.guarda`) e a data pura em UTC no resumo da dieta (`dataBrasilia.guarda`); o cinza em 45%, o `user-scalable=no`, o tema sem rótulo e o carregando sem `role` (`acessibilidade.guarda`, 4 testes). **A tela em produção** (06/10, conta temporária da homologação, apagada no fim):
- no computador, a lista de alunos com o banco sem resposta mostrou "Não foi possível carregar…" e não "nenhum aluno", e **Tentar de novo** carregou a lista quando o banco voltou;
- no celular, a caixa de texto tem 16px, a página não trava a pinça, e o tema escuro e o claro estão legíveis.

Dois defeitos apareceram no caminho e foram corrigidos no fechamento, abaixo: o aviso de erro levava 53 segundos para aparecer, e o e-mail longo passava da borda do Perfil no celular.

## Rodada 3 do app, fechamento: as telas que faltavam, o feed e as cores fixas (06/10/2026)

As três sobras da rodada 3 do app que ficaram listadas nas guardas. As de banco da mesma frente estão em `seguranca-e-acesso.md` ("as últimas sobras de banco").

**1. Erro de consulta não é estado vazio, nas telas que faltavam.** As 16 da lista de `estadoVazio.guarda`: 15 tratadas, e a lista `PENDENTES` está vazia. *Ampliado em 07/10/2026: a guarda passou a pegar o vazio da lista filtrada, e achou mais 5 telas (ver "As sobras da frente B" em [seguranca-e-acesso.md](seguranca-e-acesso.md)).*
- **Gestão:**
  - a ficha do aluno (a ficha inteira, e os planos ao matricular);
  - a ficha do funcionário (a ficha e os horários);
  - as competições (a lista e o ranking de cada uma);
  - a Fila de atendimento (a fila e a anamnese);
  - as assinaturas da Organização;
  - a implantação (os planos e a situação da conta Asaas).
- **Aluno:** o compromisso da semana e os objetivos.
- **Visão Master:** a fila de chamados e a operação do mentor (os números e a carga por mentor), a atividade da organização, a configuração da plataforma, a visão global e as conversas de mentoria.
- **Onde "vazio" levava a uma ação errada, a tela agora não a oferece sem a leitura:**
  - a situação da conta Asaas falhando parecia "sem conta" e convidava a abrir uma segunda;
  - o compromisso da semana falhando dizia "você ainda não definiu" e, ao salvar por cima, apagava as metas da semana;
  - os objetivos falhando ofereciam definir do zero;
  - a fila caída dizia "Nenhuma pendência encontrada", e a equipe achava que estava em dia.
- **A ficha do aluno e a do funcionário engoliam o erro de cada parte** (`const [{ data }] = await Promise.all(...)`): uma leitura que caía virava "sem treino", "sem pendência" ou, na matrícula, o convite para matricular de novo. Agora uma parte que falha derruba a ficha, com **Tentar de novo**; o que o RLS esconde de um papel continua voltando vazio, sem erro. As duas tabelas lidas com `maybeSingle` sem limite (`aluno_assinaturas` e `anamnese_acolhimento`) têm um registro por aluno (`unique (aluno_id)`), então o erro de "mais de uma linha" não aparece por aí.
- **A porta do aceite dos documentos** (`AceiteDocumentosGate`) ficou fora, numa lista própria, `NAO_E_ESTADO_VAZIO`: não é uma lista, é a porta. Com a consulta falhando, ela deixa entrar de propósito (um soluço não tranca a academia inteira fora do app), registra o código do erro e pede o aceite de novo no próximo carregamento. A lista também só diminui.
- De quebra: a etapa de planos da implantação tinha `= []` literal num dado que é dependência de efeito, e carregar ou falhar virava um laço de renders. O vazio passou a ser uma constante fora do componente.

**2. O feed passa de mil posts.** O feed lia com `.limit(limite)`, e cada "Carregar mais" somava 15. Passando de mil, a API devolvia mil com status 200, e o feed parava sem aviso, com o botão na tela. As curtidas e os comentários iam num `.in()` com todos os ids carregados, que passa de 600 e volta 400.
- Agora o feed pagina por cursor (`src/lib/cursorFeed.ts`): cada página traz 15 posts a partir do último da anterior (a data e, para os do mesmo instante, o id), e nenhuma consulta pede mais que 15. O valor vai entre aspas no filtro, porque a data tem `:`, `.` e `+`.
- As curtidas e os comentários vão em lotes de 200 ids (`porLotes`) e em páginas de mil (`todasAsLinhas`).
- O feed passou a filtrar pela academia aberta. Antes, quem está em duas academias via as duas misturadas, e o post novo ia só para a aberta.
- A página seguinte que falha mostra o aviso no fim da lista, sem trocar os posts que já estão na tela.
- `paginar.guarda` ganhou a regra 4: nenhum `.limit()` nem `.range(0, …)` com valor tirado de um `useState`. A janela fixa (`.range(pagina * N, pagina * N + N - 1)`) passa.

**3. Cores fixas de texto pelos tokens de contraste.** `text-amber-600`, `text-red-500`, `text-emerald-600` e parecidas, como texto, não sabem o tema nem o fundo, e davam de 3:1 a 3,8:1. Os tokens `text-destructive`, `text-warning`, `text-success` e `text-primary` leem `--*-texto`, que a guarda confere em 4,5:1 nos dois temas.
- **Em 49 telas:**
  - o vermelho e o rosa viraram `text-destructive`;
  - o âmbar, o laranja e o amarelo viraram `text-warning`;
  - o verde virou `text-success`;
  - o par `text-X-700 dark:text-X-400` virou uma classe só, porque o token muda com o tema.
- **O fundo, a borda e o ícone decorativo ficaram com a cor.** A cor de categoria (as modalidades do calendário; doces, álcool e água no controle da dieta; o acolhimento Elite e a instrução presencial na fila; o "humano" do Vigia) manteve o fundo e a borda, e o texto passou a `text-foreground`. Fica a cor no fundo, que é o que distingue uma da outra.
- **A faixa da simulação** tem fundo âmbar sólido, igual nos dois temas, e o texto passou a preto e branco neutros (9,8:1 e 15:1). O token, que muda com o tema, ficaria ruim sobre um fundo que não muda.
- **A bolha do aluno no chat** mantém o fundo verde, e o texto passou a `text-foreground`.
- `acessibilidade.guarda` ganhou `coresFixasDeTexto()`, com o compilador do TypeScript. A cor fixa de matiz em qualquer texto do arquivo conta, inclusive num mapa de cores fora do JSX. A classe de um ícone (o componente do `lucide-react`, o `<svg>`, o ícone por variável) não conta. A lista de exceções nasceu com as 49 telas e está vazia.

**Defeitos do caminho.**
- O detector de estado vazio contava `if (lista.length === 0) return {};` (dentro de uma consulta) como estado vazio: o `\b` depois de `{}` não casa. Não atrapalhou, porque tratar o erro da tela tira a acusação de qualquer jeito, e ficou como está.
- O detector também não vê a lista filtrada: a Fila de atendimento testava `tarefasFiltradas.length === 0`, e não o dado da consulta, e passava sem tratar o erro. Foi tratada junto; a guarda segue sem pegar esse caso.
**Travas:** `estadoVazio.guarda` (a lista vazia e a exceção da porta), `paginar.guarda` (a regra 4, com o feed de antes como caso) e `acessibilidade.guarda` (a cor fixa de texto, com 8 casos do detector). E `cursorFeed.test.ts`: três posts por segundo, para o desempate pelo id contar, e 1.234 posts lidos em páginas de 15, sem repetir nem pular nenhum.

**Conferido:**
- **3 defeitos plantados, os 3 pegos:**
  - a conversa de mentoria sem tomar o erro (`estadoVazio.guarda`);
  - o feed de antes, de volta como arquivo (`paginar.guarda`, na linha do `.limit(limite)`);
  - `text-amber-700` de volta na etiqueta de anamnese da fila (`acessibilidade.guarda`).
- **Testes:** `npx vitest run` com 1.298 testes em 173 arquivos, todos passando. Desta frente inteira (estas três e as de banco) são 16 novos:
  - 5 em `caixaDeMensagens.guarda`, 3 em `tarefasPorDono.guarda`, 3 em `cursorFeed`, 2 em `acessibilidade.guarda`;
  - 1 em `paginar.guarda`, 1 em `perfilSimulado.guarda` e 1 em `canaisDoPapel`.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 56 funções e nenhuma vulnerabilidade.
- As 43 telas da troca de cor mais simples foram feitas por um agente auxiliar, com as regras acima e a guarda como critério; as 6 que tinham também o estado vazio, e a conferência do conjunto, ficaram nesta frente.
- **Falta, porque esta frente não toca produção:** a tela no computador e no celular. As telas com erro se provocam com o banco sem resposta, como na rodada 3. O feed com mais de mil posts se confere numa academia de homologação. As cores se conferem nos dois temas.

## O treino publicado do zero, sem modelo (09/10/2026)

**O pedido**, tirado de um vídeo de uso: o treinador monta e publica o treino do aluno sem escolher antes um modelo da biblioteca. Até aqui, `publicar_treino` só publicava a partir de um modelo. Para um treino sob medida, o professor criava um modelo, montava, publicava e deixava na biblioteca da academia um modelo de um aluno só. O artigo da Central já dizia "monte do zero", e a tela não deixava.

**A decisão: uma função que publica a partir dos itens, e não um modelo escondido por baixo.** Um modelo "do aluno" criado em silêncio pediria coluna nova, filtro em toda leitura da biblioteca e limpeza. A função nova recebe a lista e grava o mesmo snapshot.

- **Banco (`20261440010000`):** `publicar_treino_do_zero(_aluno_id, _titulo, _itens jsonb, _validade_inicio, _validade_fim)`, com o treino gravado com `modelo_id` nulo.
  - **O snapshot** tem as mesmas chaves, na mesma ordem, do `publicar_treino`, e continua imutável (`trg_treinos_imutavel`).
  - **Cada item vem do acervo**, global ou da academia do aluno, pelo `exercicio_id`, e o banco recusa item sem ele. Nome, grupos, equipamento, vídeo e GIF o banco copia do acervo. Assim o nome e o vínculo nunca divergem, e o app acha os GIFs por modelo pelo id (`useGifsDoAcervo`). Da tela vêm só a divisão (A a J), as séries (1 a 10, com o detalhe série a série), a descrição de execução (vazia: a do acervo) e a observação.
  - **Por que exigir o acervo.** O editor de modelos aceita nome livre, mas o pedido era o treino com GIF. Exercício que ainda não está no acervo se cadastra antes, na aba ao lado.
- **Quem publica.** A função roda com a permissão de quem chama, como `publicar_treino`. O RLS de `treinos` e o gatilho do dono (`definir_dono_da_prescricao`) valem do mesmo jeito. Por cima, ela confere quem chama, mais estrito que o RLS, que deixa qualquer pessoa da equipe incluir:
  - aluno fora do Método: o gestor ou o professor da academia do aluno, ou a ArkeFit com as duas etapas;
  - aluno do Método: `pode_prescrever_treino_metodo()`, a regra de hoje (o Mentor com CREF; o sócio sem CREF só com a exigência desligada).

  A função não tem EXECUTE para `anon` nem para o PUBLIC.
- **Tela (`PrescricaoTreino`, aba Publicar para Aluno):** **Como montar o treino** tem **Usar um modelo** (o caminho de antes, sem mudança) e **Começar do zero**.
  - **`TreinoDoZero`:** divisão, seletor do acervo, séries, como executar e observação, com a lista por divisão e a miniatura pelo GIF escolhido.
  - **A regra pura (`src/lib/treinoDoZero.ts`):** o formato do banco e a conferência antes de mandar.
  - **Rascunho:** a lista fica na sessão (`useRascunho`), e a tela oferece restaurar, nunca sozinha.
  - **O mentor da ArkeFit** tem o mesmo caminho na ficha do aluno do Método, e a chamada está em `CHAMADAS_DA_VISAO_MASTER`.
- **A trava (`treinoDoZero.guarda`)** confere na definição vigente:
  - sem `security definer`;
  - a conferência de quem chama;
  - o acervo só global ou da academia;
  - as chaves do snapshot iguais às de `publicar_treino`;
  - o `revoke` do PUBLIC e do `anon`;
  - que a tela continua chamando os dois caminhos.

**Conferido:**
- **Banco, em transação desfeita, em produção (Ponto Alto):** a função criada e 24 casos, depois desfeitos (a função não ficou, nem treino, exercício ou membro de prova).
  - **O gestor publicou:** `modelo_id` nulo, dono `academia`, título sem espaços, 2 itens na ordem A, B, os 2 com o `exercicio_id`, o nome do acervo, as 14 chaves de `publicar_treino`, o detalhe série a série, a descrição da tela num item e a do acervo no outro.
  - **O snapshot recusou alteração.** O professor publicou.
  - **A recepção e a nutricionista receberam 42501.**
  - **Itens errados, todos 22023:** exercício de outra academia, id que não é id, sem exercício, divisão Z, 0 séries, 2,5 séries, repetições vazias, lista vazia, objeto em vez de lista, item que não é objeto e título vazio.
  - **Exercício próprio da academia:** publicou.
  - **Aluno do Método:**
    - o gestor recebeu 42501;
    - o sócio sem as duas etapas não achou o aluno;
    - o sócio com as duas etapas publicou (dono `arkefit`);
    - o Mentor contratado sem CREF recebeu 42501;
    - com CREF, publicou com o registro gravado.
  - **O `anon` não tem EXECUTE**, e `publicar_treino` pelo modelo seguiu igual (6 itens).
  - **Depois de subir o limite das repetições para 200 caracteres:** 10 séries de "8 a 12" (69 caracteres) publicaram, e 201 caracteres foram recusados.
- **3 defeitos plantados, os 3 pegos pela trava:** a função como `security definer`, a conferência sem o professor e as chaves do snapshot fora de ordem.
- **Testes:** `npx vitest run` com 1.639 testes em 206 arquivos, 14 novos:
  - 5 da regra (`treinoDoZero.test`);
  - 2 da tela (`TreinoDoZero.test`: o item entra pelo acervo com o `exercicio_id` e as séries padrão, e sai pelo botão com o nome);
  - 7 na trava.

  Com o `npm run check` rodando ao mesmo tempo, 1 teste alheio (`SuperAdminEquipamentos`) passou do prazo de 5 s; rodado de novo, passou.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- **Falta, porque esta frente não toca produção:**
  - aplicar a migration;
  - gerar o `types.ts` de novo (a função foi escrita à mão, na ordem do gerador);
  - renovar o `supabase/historico/`;
  - conferir a tela no computador e no celular.


**Em produção, em 09/10:** a migration `20261440010000` foi aplicada antes do merge, porque a tela nova chama a função; o `types.ts` gerado de novo não teve diferença. Na academia de demonstração (Ponto Alto), no computador e no celular, o professor Diego vê "Usar um modelo" e "Começar do zero" em Treinos → Publicar para Aluno. Pela função, ele publicou dois treinos do zero, para a Isabela e para a Marina, com as divisões A e B e 4 exercícios, todos com o `exercicio_id`. No app da Marina, o "Treino do zero — Marina" aparece com os GIFs. Os dois treinos ficaram como histórico da demonstração.

**O texto de Publicar (09/10):** o alto da aba Publicar, no treino e na dieta, dizia "cria uma cópia congelada (snapshot) do modelo", o que não vale para o treino do zero e usa um termo técnico. Passou a dizer que o aluno recebe o treino (ou a dieta) como está na hora de publicar, e que mudar o modelo depois não muda o que ele já recebeu.
## O GIF do exercício com modelo masculino ou feminino (09/10/2026)

O acervo global (105 exercícios, `organization_id` nulo) vai ganhar os GIFs de um pacote que traz cada exercício com um modelo masculino e um feminino. Até aqui cada exercício tinha uma mídia só (`gif_url`, `video_url`), e o app não guarda o sexo de ninguém.

**A decisão: quem vê escolhe o modelo, e o app não coleta sexo.** Perguntar o sexo para escolher um GIF seria coletar dado pessoal sem necessidade, mexer na matrícula e na Política. O que a tela precisa é só de uma preferência de exibição: "Ver os exercícios com modelo masculino ou feminino?". Ela é perguntada na primeira vez que o aluno vê um exercício que tem os dois GIFs, em linha e sem bloquear o treino; **Agora não** deixa o masculino e fica só naquele navegador (não é escolha, então não vai ao banco). A troca fica embaixo do GIF, em qualquer exercício que tenha os dois.

- **Banco (`20261438010000`):** `exercicios_biblioteca.gif_masculino_url` e `gif_feminino_url`, ao lado do `gif_url`, que continua a mídia única. As regras do acervo são por linha e não mudaram: a linha global só a ArkeFit (superadmin, com as duas etapas) grava. A preferência é `profiles.modelo_exercicio` (`masculino` ou `feminino`, nula até escolher, com `check`). A pessoa grava a própria linha pelo RLS de `profiles` que já existia, então não houve função nova; a tela confere a linha devolvida (`exigirGravacao`). A sessão simulada é sessão da própria pessoa e grava normalmente: escolher o modelo não é autorização. A anonimização não limpa a preferência: sem nome nem CPF, ela não identifica ninguém.
- **A regra (`src/lib/modeloExercicio.ts`):** o GIF do modelo escolhido; sem ele, o do outro modelo; sem os dois, o `gif_url`; sem escolha, o masculino. O vídeo segue como antes.
- **De onde o aluno lê os GIFs:** o snapshot do treino congela a prescrição, mas os GIFs por modelo vêm do acervo, pelo `exercicio_id` do snapshot (`useGifsDoAcervo`). Assim, o GIF novo aparece em todas as fichas publicadas sem republicar nenhuma. Ficha publicada antes da rodada 2 do acervo (`20261207010000`, sem `exercicio_id` no snapshot) segue com o `gif_url` do snapshot, e o mesmo vale se a leitura do acervo falhar.
- **Telas:** no aluno, a lista do treino do dia e a execução série a série. Na equipe, o acervo da academia e o da Visão Master mostram a miniatura pelo modelo escolhido e a troca no detalhe; o formulário ganhou **GIFs por modelo** (o `CampoMidia` no modo só imagem). A cópia que a academia faz de um padrão leva os dois GIFs junto. Na prescrição, a busca do acervo tem a troca e a ficha mostra a miniatura pelo `exercicio_id`.

**Conferido:**
- **Banco, em transação desfeita, em produção:** a migration rodou inteira e foi desfeita. O aluno gravou a própria preferência (1 linha) e não gravou a de outra pessoa (0). O `check` recusou `outro`. O aluno leu os dois GIFs do acervo global e não os gravou (0). O gestor de academia também não gravou a linha global (0). O superadmin gravou com as duas etapas (1) e não gravou sem elas (0), e o `anon` ficou sem privilégio.
- **2 defeitos plantados, os 2 pegos:** a regra ignorando a escolha (`modeloExercicio.test`) e uma coluna inexistente na leitura dos GIFs do acervo (`colunasConsultas.guarda`, que também confere as colunas novas escritas no `types.ts`).
- **Testes:** `npx vitest run` com 1.599 testes em 199 arquivos; 8 novos em `modeloExercicio.test`. Na máquina local, carregada, 5 testes de 3 arquivos (`colunasConsultas.guarda`, `subcontaBaas.guarda`, `PublicMatricula`) passaram do prazo de 5 s; rodados de novo, com prazo maior, passaram todos.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- **Falta, porque esta frente não toca produção:** aplicar a migration, gerar o `types.ts` de novo (as colunas foram escritas à mão, na ordem do gerador), subir os GIFs e conferir a tela no computador e no celular.


**Em produção, em 09/10:**
- **De onde vieram os GIFs:** de um pacote de livre uso com 6.304 GIFs (masculino e feminino), numa pasta pública do Google Drive. Um script fez o índice da pasta e baixou só os escolhidos, sem passar pelo disco de ninguém.
- **A associação:** pelo nome em inglês, revisada caso a caso. São 69 exercícios com os dois modelos, 22 só com o masculino e 14 só com o feminino; quando falta um, a tela mostra o outro, em vez de trocar o exercício por uma variação.
- **O arquivo:** cada GIF virou WebP animado de 480 px (de 463 MB para 31 MB no total, média de 182 KB), no bucket público `exercicio-imagens`, em `acervo-global/<exercício>-<m|f>-<hash>.webp`, com cache de um ano.
- **A ordem:** a migration `20261438010000` foi aplicada antes do merge, porque a tela nova lê as colunas; depois, as colunas dos 105 exercícios globais foram preenchidas. O `types.ts` gerado de novo não teve diferença.
- **Conferido** com uma aluna e uma academia temporárias, apagadas no fim, no computador e no celular: a pergunta apareceu, a escolha gravou `feminino`, e o supino (dois modelos) mostrou o feminino, a flexão (só o feminino) o feminino e o voador (só o masculino) o masculino. Os 174 GIFs abrem pelo endereço público.
## Os modelos de treino com vínculo ao acervo, e o GIF nos treinos já publicados (09/10/2026)

**O defeito.** Com os GIFs no acervo, o responsável ainda via exercícios sem GIF. O acervo global estava completo (os 105 exercícios com pelo menos um dos dois modelos); faltava o caminho até ele. Os modelos de treino que toda academia recebe (Adaptação A/B, Hipertrofia A/B, Metabólico) tinham **93 dos 102 itens sem `exercicio_id`**, 31 em cada academia (Ponto Alto, ARKE Homologação e Methodos Vitae). O `publicar_treino` leva o `exercicio_id` do item para o snapshot, e o app lê os GIFs por modelo pelo id: o treino publicado de um modelo sem vínculo ficava sem GIF. Na Ponto Alto, os **1.048 itens dos treinos ativos** estavam assim.

**A causa.** `seed_templates_treino_padrao()` (`20261005010000`, e o backfill `20261007010000` copiado dela) juntava o acervo pelo nome e pelo grupo só para copiar séries, repetições e descanso, e não gravava o vínculo. A junção tinha mais dois defeitos: comparava o grupo antigo do roteiro (`Core`, `Braços`, `Quadríceps`, `Isquiotibiais`) com o do acervo, que desde a rodada 3 (`20261209010000`) é `Abdômen`, `Bíceps`, `Tríceps`, `Pernas`, `Glúteos` — 19 dos 31 itens não achavam o exercício nem para as séries —; e não se limitava ao acervo global, então um exercício próprio de outra academia com o mesmo nome e grupo entraria no modelo da academia nova (e duplicaria o item, se houvesse dois).

**O conserto:**
- **A função (`20261439010000`):** o exercício do modelo é o global de mesmo nome, só quando o nome é único entre os globais, e o item grava o `exercicio_id`. Com o vínculo, copia do acervo o que o prescritor copiaria ao escolher o exercício na tela (grupos, equipamento, vídeo, descrição e GIF).
- **O backfill:** cada item sem vínculo ganha o exercício global de mesmo nome; se o nome se repetir entre os globais, o único de mesmo grupo; sem exatamente um candidato, fica como está. Com o vínculo, os grupos passam a ser os do exercício (a regra da rodada 3) e o vazio de mídia, equipamento e descrição vem do acervo; o que a academia preencheu não muda.
- **O snapshot publicado não muda** (é imutável). Para ele, a tela casa pelo nome na leitura: em `useGifsDoAcervo` (o treino do dia e a execução), o item sem `exercicio_id` usa o exercício **global** de nome exato e único (`exercicioDoAcervo` e `globaisPorNome`, em `src/lib/modeloExercicio.ts`). A leitura vai em lotes de 200 nomes (`porLotes`), só no acervo global. Nome sem par exato, ou repetido entre os globais, fica como antes, com o `gif_url` do snapshot; o item com vínculo nunca casa pelo nome. Na prescrição, a miniatura da ficha segue a mesma regra, com o acervo que a tela já tem.
- **O de-para do acervo** (trocar um nome antigo por um exercício nas fichas da academia) mudava o nome do item do modelo sem o vínculo: agora grava o `exercicio_id` junto.
- **A trava:** `modelosComVinculo.guarda` confere a última definição, nas migrations, de toda função que inclui item de modelo (a lista de colunas leva `exercicio_id`), que a função dos modelos busca só no acervo global e sem comparar o grupo antigo, e que toda gravação do app que muda o nome do item grava o vínculo junto.

**Conferido:**
- **Banco, em transação desfeita, em produção:** a migration rodou inteira e foi desfeita (depois, 93 itens sem vínculo de novo e a função antiga no ar). O backfill vinculou **93** itens; ficaram 0 sem vínculo, 0 vinculados a exercício que não é global, 0 com nome diferente do exercício e 0 com grupo antigo. Uma academia criada na mesma transação recebeu 5 modelos e 31 itens, **31 com vínculo**, 31 com GIF no acervo e 31 com séries, repetições e descanso do acervo. A função segue sem EXECUTE para a API (`{postgres=X/postgres}`).
- **Os treinos já publicados:** os 1.048 itens dos treinos ativos sem `exercicio_id` têm, todos, um único exercício global de nome exato; é o que a tela casa.
- **2 defeitos plantados, os 2 pegos pela trava:** a função sem `exercicio_id` na lista de colunas e o de-para sem o vínculo.
- **Testes:** `npx vitest run` com 1.610 testes em 200 arquivos; 11 novos (8 da regra de casamento em `modeloExercicio.test`: exato, só global, nome repetido, sem par, item com vínculo; e 3 na trava).
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- **Falta, porque esta frente não toca produção:** aplicar a migration, renovar o `supabase/historico/` e conferir a tela no computador e no celular (o treino da Ponto Alto com GIF).


**Em produção, em 09/10:** a migration `20261439010000` foi aplicada antes do merge, e os 102 itens de modelo ficaram com vínculo (0 sem). Na Ponto Alto, o treino da Marina mostrou os GIFs dos 6 exercícios no computador e no celular; antes, nenhum. A imagem só carrega quando chega à tela (`loading="lazy"`), o que poupa dados no celular.

## Quem da equipe escreveu cada mensagem do chat (09/10/2026)

**O defeito**, visto na prova da fila em produção: na Ponto Alto, a gestora Renata e o professor Diego mandaram "Teste" para a aluna Isabela, e o Diego via as duas mensagens como "Você". O `ChatPanel` decidia "Você" pelo `remetente_tipo`: do lado da equipe, toda mensagem `treinador` (ou `nutricionista`) era "minha". O banco já guardava quem enviou (`remetente_id`); a tela não lia.

**A decisão:** a regra foi para `remetenteDaMensagem()` em `src/lib/remetenteDoChat.ts`, que lê o `remetente_id`.
- **Equipe (ficha, diálogo da fila, caixa de Mensagens):** a própria mensagem continua "Você", à direita, na cor primária. A de outra pessoa da equipe fica do mesmo lado (é a academia falando), num balão cinza com borda, e leva o nome completo em cima ("Renata Albuquerque"). O nome sem o papel: o nome já identifica a pessoa, e o papel junto não cabe no rótulo de 10 px sem cortar no celular. A do aluno continua "Aluno".
- **Os nomes** saem de `profiles` por `nomesDosUsuarios()` (`src/lib/perfis.ts`): só `user_id` e `full_name`, em lotes de 200 (`porLotes`), pelo RLS de quem pede, sem `security definer` e sem função nova. Só os ids das outras pessoas da equipe que escreveram são pedidos (`colegasNaConversa()`), numa chave de cache própria (`chat-nomes-da-equipe`).
- **O nome que não volta** (a leitura falhou, ou a pessoa saiu da academia e o RLS não entrega mais o perfil) vira "Equipe da academia", e a conversa segue: o erro dos nomes não troca a conversa por `<ErroAoCarregar>`, porque as mensagens carregaram. A conversa sem carregar continua com o `<ErroAoCarregar>` de antes.
- **Aluno: nada muda.** Ele continua vendo "Treinador(a)" no treino e "Nutricionista" na nutrição. A regra de leitura de `profiles` só entrega o perfil de quem é da equipe a quem é da equipe da mesma academia (`is_org_staff`) ou à ArkeFit; o aluno não é equipe, e o app do aluno não mostra o nome de ninguém da academia (o `PrescritoPor` só nomeia o prescritor da ArkeFit, pelo `useMeuAcompanhamento`). Mostrar o nome ao aluno pediria acesso novo, e esta frente não abre nenhum.
- **Fora desta frente:** a prévia da caixa de Mensagens continua "Você/equipe:" na última mensagem, porque a `get_caixa_mensagens` devolve só o tipo de quem escreveu; trocar pediria migration. O chat do mentor (`ChatMentor`, `mensagens_mentor`) é outro componente e ficou como estava: do lado da ArkeFit, toda mensagem de mentor é "minha" e leva "Mentor ARKE ·".

**Conferido:**
- **Testes:** `npx vitest run` com 1.653 testes em 208 arquivos, 14 novos: 8 da regra (`remetenteDoChat.test`: a própria como "Você", a do colega com o nome, o nome ausente ou em branco no rótulo neutro, sem saber quem lê nada vira "Você", o aluno com a função por canal, e os colegas sem repetir e nunca do lado do aluno) e 6 da tela (`ChatPanel.test`: a conversa da Ponto Alto vista pelo Diego e pela Renata, a leitura dos nomes com erro e vazia, a nutrição, e o aluno sem nenhuma leitura de `profiles`).
- **1 defeito plantado, pego:** a regra de antes (toda mensagem da equipe como "minha") de volta; 8 testes falharam.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- A Central de Ajuda (`mensagens.md`, seção "Quem escreveu cada mensagem") e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Falta, porque esta frente não toca produção:** na Ponto Alto, a conversa da Isabela aberta pelo Diego (a dele como "Você", a da Renata com o nome) e pela Renata (o contrário), no computador e no celular, e o app da Isabela com as duas como "Treinador(a)".


**Em produção, em 09/10:** na Ponto Alto, na conversa de treino da Isabela, a gestora Renata vê o próprio "Teste" como "Você" e o do professor Diego com o nome dele, e o Diego vê o contrário, no computador (tema claro e escuro) e no celular. A mensagem de outra pessoa da equipe fica num balão cinza com o nome em cima.
## "Mensagem" direto do cartão da fila de atendimento (09/10/2026)

**O pedido**, tirado de um vídeo de uso: abrir a conversa com o aluno a partir da fila, sem dar a volta pela ficha. Até aqui, o cartão da tarefa tinha Assumir, Ver Anamnese, Prescrever e o desfecho; para escrever ao aluno, era abrir Alunos, achar a ficha e clicar no chat.

**A decisão: o botão não dá acesso novo.** Ele aparece só para quem a ficha já deixava conversar com aquele aluno, e abre o canal que essa pessoa já via. A regra, que estava espalhada entre a ficha (Método sem chat, nutrição só para quem atende a saúde e com nutricionista na equipe) e a caixa de Mensagens (o canal pelo papel, `canaisDoPapel`), foi para um lugar só: `canaisDaConversaComAluno()` em `src/lib/conversaComAluno.ts`. A caixa passou a ler `canaisDoPapel` de lá. Nada mudou no banco: as regras de `mensagens_treino`, `mensagens_dieta` e `mensagens_mentor` continuam as de `20261400010000` e `20261423010000`.

- **Fila da academia (`AdminDashboard`, a tela Atendimento):** cada cartão com aluno ganha **Mensagem** (rótulo acessível "Mensagem para <nome>"), que abre o mesmo `ChatPanel` da ficha num diálogo. O professor e a recepção abrem o chat de treino; a nutricionista, o da nutrição; a gestão, os dois, com a troca no próprio diálogo (a nutrição só quando a academia tem nutricionista). Aluno do Método fica sem botão: a conversa dele é com o mentor da ArkeFit. O plano e o nome de cada aluno da fila vêm numa leitura em lotes de 200 (`porLotes`), com o `planoDoAluno()` de sempre; enquanto ela não volta, o botão não aparece, em vez de aparecer errado.
- **Fila do Mentor (Mentoria → Chamados):** cada chamado ganha **Mensagem**, que abre o `ChatMentor` da aba Conversa da ficha. O Mentor contratado só recebe chamado de aluno do Método (`get_fila_mentor`), e o RLS de `mensagens_mentor` diz o mesmo.
- **A trava (`conversaDaFila.guarda`):** a lista fechada das telas que montam o chat do lado da equipe (`viewerType="staff"` ou `"mentor"`), cada uma com o motivo; a fila decide o botão por `canaisDaConversaComAluno()`; e a `get_fila_mentor` vigente filtra o aluno do Método para quem não é sócio.

**Conferido:**
- **Testes:** `npx vitest run` com 1.625 testes em 203 arquivos, 15 novos: 6 da regra (`conversaComAluno.test`: o professor só no treino, a recepção nunca na nutrição, a nutricionista na nutrição, a gestão nos dois, sem nutricionista sem nutrição, o Método sem conversa para nenhum papel), 5 do diálogo (`ConversaDaFila.test`: o rótulo acessível, o canal único, a troca de canal com `aria-pressed`) e 4 na trava.
- **1 defeito plantado, pego:** a regra sem conferir a saúde e sem barrar o Método (2 testes falharam).
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- **Falta, porque esta frente não toca produção:** conferir a tela no computador e no celular, na academia de demonstração, com o gestor, o professor e a recepção, e no Mentor.


**Em produção, em 09/10:** na Ponto Alto, como a gestora Renata e o professor Diego, no computador e no celular, o botão nos 163 cartões da fila abriu a conversa do aluno. A gestora vê o chat de treino e o da nutrição; o professor, só o de treino (a "Minha Fila" dele está vazia, e os cartões estão na "Fila da Organização"). As duas mensagens "Teste" ficaram em `mensagens_treino`, com `remetente_tipo` `treinador` e não lidas, como histórico da demonstração. **Observação:** na conversa de treino, a mensagem de qualquer pessoa da equipe aparece como "Você"; o banco guarda quem enviou, mas a tela não mostra o nome.
## O contador de não lidas baixa na hora (06/10/2026)

Na tela em produção, depois da `20261400` (a mensagem lida passou a gravar), o professor abriu a conversa do aluno. A mensagem ficou lida no banco, mas o número do menu continuou em 1. O chat (`ChatPanel`) recarregava só as próprias mensagens depois de marcar como lida. O contador do menu e da caixa (`useCaixaMensagens`, chave `caixa-mensagens`) só baixava na próxima atualização, até 30 s depois, ou ao fechar a conversa pelo botão da tela de Mensagens. Agora o chat recarrega o contador também, onde quer que esteja aberto, inclusive na ficha do aluno.

**Conferido:** a tela, de novo, depois do deploy (abaixo, no PR).

## Aviso de mensagem nova: na tela inicial do aluno e no celular, dos dois lados (10/10/2026)

**O pedido** (Jean, 09/10): aviso visível de mensagem nova do treinador na tela inicial e por notificação push; o responsável acrescentou que o push vale para o mentor e para o aluno.

**O que já existia:** o `ChatPanel` (treino e nutrição) chamava `send-chat-push` depois de gravar, nos dois sentidos: a equipe avisa o aluno (o `user_id` dele), e o aluno avisa a equipe da academia por papel (treino: professor, gestor, admin_arke; nutrição: nutricionista, gestor, admin_arke; a recepção nunca recebe a nutrição). O aviso leva o trecho da mensagem (140 caracteres no app, cortado em 180 no servidor), agrupa por conversa e some em 12 h. O "Sair" apaga a inscrição do aparelho (`avisosDoAparelho.ts`), e a sessão simulada não registra o aparelho.

**O que faltava, e foi feito:**
- **A conversa com o mentor (`ChatMentor`, `mensagens_mentor`) não avisava ninguém.** `send-chat-push` ganhou o canal `mentor`: o app manda só o `alunoId`, e o servidor procura a mensagem que quem chama gravou nos últimos 2 minutos, **lida com a sessão dele** (o RLS de `mensagens_mentor` já decide quem fala ali: o próprio aluno, os sócios e o nível Mentor com as duas etapas e só com o aluno do Método). Mensagem do mentor avisa o aluno; do aluno, avisa o mentor atribuído (`alunos.mentor_id`), se ainda é da equipe da Mentoria (sócio ou `equipe_arkefit` ativo com o nível `mentor`); sem mentor, a equipe inteira da Mentoria. Aluno fora do Método não avisa ninguém. Regra pura em `send-chat-push/regras.ts` (`destinoNoCanalMentor`, `mensagemRecente`).
- **O aviso do mentor não leva trecho.** É o canal em que o aluno fala da dor e do que não contaria à academia, e a tela bloqueada do celular é pública. O texto é fixo (`AVISO_DO_MENTOR`): "Nova mensagem do seu mentor ARKE" para o aluno, "Nova mensagem de aluno do Método" para o mentor. Treino e nutrição continuam com o trecho, como antes (o padrão de hoje, mantido).
- **Nenhuma tela pedia a permissão do navegador.** `requestPushPermission()` existia desde o porte do chat e ninguém chamava: o aviso só chegava a quem tinha liberado as notificações do site por conta própria. `AtivarAvisosCelular` aparece embaixo de cada conversa que aceita mensagem (`ChatPanel` e `ChatMentor`, no app, na ficha, na caixa de Mensagens, na fila e na Mentoria), só enquanto a pessoa não respondeu ao navegador, e some na sessão simulada e onde o navegador não oferece push (o iPhone sem o app na tela de início).
- **A tela inicial do aluno:** mensagem não lida da equipe ou do mentor **vira a Próxima Ação** (`mensagem_nova`, em `definirProximaAcao()`), com "Nova mensagem do seu treinador" (ou da nutrição, ou do seu mentor ARKE) e o botão **Ler mensagem**, que abre a tela da conversa (treino; dieta para a nutrição). Ordem: mentor, treino, nutrição (`canalDaMensagemNova`).

**Por que Próxima Ação, e não um cartão a mais:** a regra da home é uma ação só. Um cartão próprio acima dela criaria duas chamadas disputando o topo; abaixo, a mensagem ficaria escondida, que é o contrário do pedido. Ler é um toque, a resposta costuma mudar o resto (o ajuste do treino de hoje, a dúvida da dieta), e aberta a conversa ela fica lida e a home volta sozinha ao treino. Ela vem depois do "carregando" e antes de tudo o mais, inclusive "ficha sendo preparada" e "em dia". A consulta não segura a Próxima Ação: enquanto não volta, a home segue pelo resto. Falha da consulta também cai no resto (não há estado vazio dela para trocar por `<ErroAoCarregar>`); a mensagem continua no chat e no push.

**O que ficou de fora:** a nutrição conta só a conversa da dieta mais recente, a mesma que o chat abre e marca como lida; as das dietas antigas ficariam "não lidas" para sempre. Nada no banco mudou: sem migration, e a função é a mesma `send-chat-push`.

**A trava (`avisoDeMensagem.guarda`):** as três conversas avisam o outro lado depois de gravar; a do mentor não chama `sendChatPush(` (que leva texto) e o ramo do servidor usa o texto fixo e lê a mensagem com a sessão de quem chama; e cada conversa que aceita mensagem tem o `AtivarAvisosCelular`. `send-chat-push` e `vapid-public-key` entraram em `CHAMADAS_DA_VISAO_MASTER`.

**Conferido:**
- **Testes:** `npx vitest run` com 1.665 testes em 209 arquivos, todos verdes. Novos: 4 da home (`proximaAcao.test`: a mensagem antes do treino, com ficha esperando e em dia, sem mensagem ou sem saber segue igual, a ordem mentor-treino-nutrição), 5 do canal do mentor (`avisoCelular.test`: quem recebe em cada sentido, mentor que saiu, fora do Método, a janela de 2 minutos, o texto fixo dentro dos limites), o agrupamento `mentor:` (`avisoPush.test`) e 3 na trava.
- **1 defeito plantado, pego:** a regra da mensagem desligada em `definirProximaAcao`; 2 testes falharam.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- A Central de Ajuda (`app-tela-inicial.md`, `mensagens.md`, `vm-mentoria.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Publicado em 10/10:** `send-chat-push` (v35) e `assistente-academia` (v56).
- **Na Ponto Alto, no computador e no celular:**
  - O professor Diego grava "Teste" no chat de treino da Marina com a sessão dele (201), e `send-chat-push` aceita o aviso (200, sem aparelho inscrito).
  - A home da Marina mostra "Nova mensagem do seu treinador", e "Ler mensagem" abre `/app/treinos`.
  - A conversa mostra "Ativar avisos", e a mensagem fica lida.
  - O canal do mentor chamado por aluna fora do Método é recusado (403).
  - A Marina aceitou antes, pela tela, a Política de 09/10.2.
- **Defeito que a prova achou:** lida a mensagem, a home continuava com o cartão. O chat atualizava o próprio cache e o contador do menu, mas não o do cartão, que fica guardado por 30 s e é relido a cada minuto. Agora os dois chats atualizam `aluno-mensagem-nova` ao marcar como lida, e a trava ganhou o quarto caso. O defeito plantado (a linha tirada do `ChatMentor`) fez 1 teste falhar.
- **Ainda falta:** o push chegando de verdade num celular com os avisos ligados, nos dois sentidos, e a conversa do mentor com um aluno do Método. A Ponto Alto não tem aluno do Método com a senha da demonstração.
- **Falta, porque esta frente não toca produção:** publicar `send-chat-push` e conferir na Ponto Alto: o aluno vê "Nova mensagem do seu treinador" na home depois de o professor escrever, e o aviso chega ao celular nos dois sentidos, também na conversa do mentor.

## O cartão "Próximo Evento de Acompanhamento" leva a algum lugar, e o atalho para o mentor (10/10/2026)

**O pedido** (Jean, 10/10): o cartão de evento da tela inicial do aluno não levava a lugar nenhum. Que ele abra a tela onde o aluno vê ou faz aquilo, e que tenha um atalho direto para falar com o mentor.

**O que existia:** o cartão mostra **um tipo de evento só**, o encontro de Acolhimento M.A.P.A.®. Ele vem de `obter_proximo_evento_aluno()` (`20261010020000`), que devolve a última tarefa `anamnese` aberta do próprio aluno (motivo, `data_agendada`, prazo). Essa tarefa nasce no acolhimento do Método (`Onboarding.tsx`, `agendar_acolhimento:<aluno>`), e a data entra pelo **Agendar** da fila (`AdminDashboard`), o único lugar que grava `data_agendada`. Não há avaliação, consulta ou aula no cartão. A conversa com o mentor (`CanalMentor`/`ChatMentor`) fica nas telas de treino e de dieta; a da academia, no fim da tela de treino.

**A decisão: o destino** (`destinoDoEvento()`, `src/lib/eventoAcompanhamento.ts`):
- o acolhimento não tem tela própria e não aparece em calendário nenhum do app: a **Agenda** é a das aulas da academia (e só existe quando ela tem turmas), e o **Calendário** do treino é o dos treinos feitos. Mandar o aluno para lá seria mandá-lo procurar o que não existe;
- **no Método**, o cartão abre a **Jornada**, que começa no M.A.P.A.®: lá ficam os objetivos de que o encontro trata;
- **no Free**, a Jornada é só o convite do Método; o cartão abre a conversa com a academia, que é quem marcou e com quem se remarca. Quase não acontece: a tarefa nasce do acolhimento do Método, então o Free só tem evento se saiu do Método com ela aberta.

**A decisão: o atalho** (`atalhoDeConversa()`): **Falar com o mentor**, só no Método, abre a tela de treino e desce até a conversa com o mentor. **No Free, nenhum**: o chat da academia já está a um toque (o atalho Treino de Hoje), a resposta nova da equipe vira a Próxima Ação, e um botão de conversa num cartão que no Free quase sempre está vazio seria uma segunda chamada disputando com a Próxima Ação. O atalho é do cartão (um botão secundário, `outline`), não uma segunda Próxima Ação.

**Como desce até a conversa:** a navegação é por `HashRouter`, então a âncora não cabe na URL; ela vai no estado da rota (`rolarPara`), e a tela de treino rola até o bloco (`conversa-mentor` ou `conversa-academia`) depois que o treino carregou, senão o bloco de cima cresce e empurra a conversa.

**De passagem:** a data do cartão saía pelo fuso do aparelho (`new Date().toLocaleString`); passou a sair por `formatarDataBR`, no fuso de Brasília. E o texto do cartão vazio no Free dizia "Em breve — sua equipe vai agendar os próximos passos", promessa que no Free não existe (não há acolhimento); agora diz "Nenhum encontro marcado. Quando a equipe marcar, a data aparece aqui." No Método o texto ficou.

**O que ficou de fora:**
- (superado em 13/10/2026: o cartão mostra um texto para o aluno) o motivo que o cartão mostra é o texto da tarefa, escrito para a equipe ("Acolhimento M.A.P.A.®: ler a anamnese e prescrever o primeiro treino"); trocar por um texto para o aluno pede mexer na RPC, numa migration — fica para quando houver outro tipo de evento;
- outros tipos de evento (avaliação, consulta): não existem no banco; a regra por tipo nasce com o primeiro deles;
- a Próxima Ação "mensagem nova" do mentor continua abrindo a tela de treino no topo; dá para usar o mesmo `rolarPara` depois.

Sem migration. A única publicação é a do `assistente-academia`, pelo índice dos artigos da Central.

**Conferido:**
- **Testes:** `npx vitest run` com 1.669 testes em 210 arquivos, todos verdes; 4 novos (`eventoAcompanhamento.test`: o Método vai à Jornada, o Free não, o atalho do mentor só no Método).
- **1 defeito plantado, pego:** as duas regras sem o ramo do Free (o Free ia à Jornada e ganhava o atalho do mentor); 2 testes falharam.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das funções e nenhuma vulnerabilidade.
- A Central de Ajuda (`app-tela-inicial.md`, `app-checkin-do-dia.md`, `fila-de-atendimento.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Falta, porque esta frente não toca produção:** conferir a tela no computador e no celular, na Ponto Alto: a aluna do Free sem evento vê o texto novo e nenhum botão; com o Método, o atalho abre a conversa do mentor e o cartão com data abre a Jornada.

## Dieta do aluno: o calendário de adesão no topo e o guia de alimentos recolhível (10/10/2026)

**O pedido** (Jean, 10/10): na tela de dieta do aluno (`/app/dieta`), o guia de alimentos fica recolhível, para a tela não ficar comprida demais; o calendário de adesão ganha destaque; e o check dos alimentos e das refeições continua, porque é engajamento no objetivo.

**O que existia:** `AlunoDieta.tsx` mostrava, nesta ordem, os macros do dia, o guia de alimentos (cada refeição e cada alimento com a sua caixa, gravadas em `registro_habito.refeicoes_concluidas` e `itens_consumidos`) e, no fim, o "Controle da Dieta" (`ControleDieta.tsx`): o calendário de adesão (`dieta_adesao`, o Sim/Não por refeição de cada dia), o resumo da semana e o do mês. O calendário ficava abaixo da lista inteira, com branco sobre verde, laranja e vermelho fixos (`bg-emerald-500`, `bg-orange-400`, `bg-red-400`), abaixo de 3:1 no número de 10px. Não havia preferência salva de nada na tela.

**As decisões:**
- **O calendário sobe e vira o destaque.** `ControleDieta` ganhou o encaixe `depoisDoCalendario`: a tela fica calendário → macros e guia → resumos da semana e do mês, sem duplicar o estado do diálogo de registro. O cartão tem a borda da marca (`border-primary/50`), título maior e uma linha com os dias registrados no mês e a média.
- **Só tokens no calendário.** O dia registrado tem o fundo claro da faixa (`bg-success/15`, `bg-primary/15`, `bg-warning/15`, `bg-destructive/15`), um contorno da mesma cor e o número no `--*-texto`, que tem 4,5:1 nos dois temas. O corte das faixas (80, 50, 30) saiu para `faixaDeAdesao()` em `src/lib/adesaoDieta.ts`, e a legenda lê o mesmo mapa, para não divergir.
- **O guia recolhe com o `Collapsible` do shadcn**, o mesmo das substituições logo abaixo: o botão "Recolher"/"Ver alimentos" no título do cartão, com `aria-expanded` e `aria-controls` dados pelo Radix. Recolhido, o título ainda diz "N de M refeições marcadas hoje", para o engajamento continuar à vista.
- **Abre por padrão e lembra a escolha no aparelho** (`localStorage`, chave `arke:dieta:guia-aberto`, leitura e gravação com try/catch em `guiaDietaAberto()` e `gravarGuiaDietaAberto()`). Lembrar porque quem recolhe uma vez quer a tela curta toda vez; no aparelho e não no banco porque é conveniência de quem vê, não dado do aluno. Sem armazenamento (aba privada), o guia abre: o check continua a um toque, como antes. Nenhum check foi tirado.
- **De passagem:** o "hoje" e o "futuro" do calendário saíam de `isToday` e `day > new Date()`, no fuso do aparelho; agora o dia é comparado como texto com `hojeBrasilia()`. A consulta do calendário tratava erro como mês vazio; agora mostra `<ErroAoCarregar>`. Cada dia ganhou `aria-label` ("10 de outubro: 80% de adesão") e `aria-current="date"`, e as caixas do guia, rótulo ("Fiz a refeição: Almoço", "Comi: Arroz").

**O que ficou de fora:**
- (superado em 13/10/2026) as cores fixas do diálogo de registro (o Sim em `bg-emerald-600`, o Não em `bg-orange-500`) e os ícones coloridos dos resumos (doce, álcool, água): fora do pedido, ficam para uma passada de tokens na tela inteira;
- (superado em 13/10/2026) o mês do calendário ainda parte de `new Date()` do aparelho (só na virada do mês, perto da meia-noite, pode abrir no mês vizinho);
- (superado em 13/10/2026) a imagem da Central (`app-dieta.jpg`) mostra a ordem antiga; trocar na próxima captura.

Sem migration. A única publicação é a do `assistente-academia`, pelo índice dos artigos da Central.

**Conferido:**
- **Testes:** `npx vitest run` com 1.674 testes em 210 arquivos, todos verdes; 4 novos em `adesaoDieta.test` (os cortes da faixa; o guia abre por padrão; lembra a escolha; sem armazenamento não quebra e abre).
- **2 defeitos plantados, pegos:** o corte de 80 virou `> 80` e o guia passou a abrir só com "1" gravado (fechado por padrão); 2 testes falharam.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- A Central de Ajuda (`app-dieta-e-agua.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Falta, porque esta frente não toca produção:** conferir a tela no computador e no celular, nos dois temas, na Ponto Alto com a aluna Marina Costa Ribeiro (o roteiro da demonstração dá a ela dieta e duas semanas de adesão): o calendário no topo, o guia recolhendo e abrindo, a escolha lembrada ao voltar, e as caixas marcando como antes.

## Evolução do aluno: os gráficos dos hábitos das últimas 8 semanas (10/10/2026)

**O pedido** (Jean, 10/10): na tela Evolução do aluno (`/app/evolucao`), mais gráficos: sono, energia etc.

**O levantamento, antes de desenhar** (princípio "sem dado inventado": só entra gráfico de dado que existe e é coletado de verdade):

| Dado | Tabela e coluna | Escala | Quem grava, quando |
|---|---|---|---|
| Treino concluído | `registro_treino.concluido`, `data` | um por dia | o aluno, ao concluir o treino da ficha |
| Esforço percebido | `registro_treino.esforco_percebido` | 1 a 10, opcional | o aluno, no fim do treino (`AvaliacaoTreinoDialog`) |
| Sensação do treino | `registro_treino.sensacao` | ótimo, bom, regular, difícil, dor | idem |
| Duração do treino | `registro_treino.duracao_min` | minutos | o app, pelo cronômetro |
| Treino lançado à mão | `treino_calendario` (`tipos`, `duracao_min`, `distancia_km`, `intensidade`) | livre | o aluno, no calendário |
| Adesão à dieta | `dieta_adesao.adesao_percentual` | 0 a 100%, por dia | o aluno, ao marcar as refeições do dia |
| Saciedade, fome | `dieta_adesao.nivel_saciedade`, `fome_manha/tarde/noite` | 4 níveis; sim/não | idem |
| Doce, álcool | `dieta_adesao.consumiu_doce`, `consumiu_alcool` | sim/não | idem |
| Água | `registro_habito.agua_ml` (a fonte das métricas; `dieta_adesao.agua_ml` é cópia) | ml por dia | o aluno |
| Check-in | `checkins.status`, `motivo_dificuldade` | 4 estados | o aluno, quando quer |
| Presença | `presencas` | um por dia | catraca ou QR |
| Avaliação física | `avaliacoes_fisicas`, `metrica_valores` | kg, %, cm; métrica livre de 0 a 10 | a equipe, na avaliação |
| Sono, estresse | `anamnese_acolhimento.qualidade_sono`, `nivel_estresse` | **texto livre, uma vez**, no acolhimento | o aluno, no Método |

**Sono e energia não são coletados por dia.** O que existe é a resposta de texto livre do acolhimento, uma vez só, e só de quem está no Método: não dá curva. Energia e humor não existem em tabela nenhuma. Esta frente não criou coleta nova; fica a decisão para o responsável (abaixo).

**O que a Evolução mostrava:** as avaliações físicas (peso, gordura e músculo em gráfico; perímetros e métricas da avaliação no histórico) e, no Elite, a pontuação de engajamento do mês.

**As decisões:**
- **Quatro gráficos, um por dado que já se coleta com data**, numa seção "Seus hábitos nas últimas 8 semanas", acima da avaliação física (`src/components/aluno/EvolucaoHabitos.tsx`): dias de treino por semana, esforço percebido médio, adesão média à dieta e água média por dia. Com recharts, que a tela já usava (a página é preguiçosa; nada novo no pacote inicial).
- **Constância contra a meta do próprio aluno:** o gráfico de treino tem a linha da `meta_semanal_dias` e diz em quantas semanas fechadas ele chegou nela; a semana atual, que ainda corre, fica fora da conta. A água tem a linha da `meta_agua_ml`.
- **Dias de treino somam a ficha e o calendário**, como o "esta semana" do calendário de treinos: o mesmo dia nos dois conta uma vez.
- **Semana sem registro fica em branco**, nunca zero inventado: média de nada é `null`. O dia com 0 ml de água é o registro de quem só marcou refeição, e não entra na média.
- **Para todo aluno, não só o Elite:** treino, dieta e água são do plano Free. É a evolução privada dele; não há comparação com ninguém.
- A regra (semana de Brasília, de domingo a sábado; médias; semanas na meta) mora em `src/lib/evolucaoHabitos.ts`, com teste ao lado. Uma consulta só, com as cinco leituras em paralelo e `<ErroAoCarregar>` no erro; até 8 semanas por aluno é no máximo um registro por dia, longe do corte de mil linhas.

**O que ficou de fora:**
- **Sono, energia, humor e estresse por dia** (superado em 10/10/2026 para sono e energia, na seção seguinte): precisam de coleta nova (por exemplo, duas perguntas de 1 a 5 no check-in ou no fim do treino, numa coluna com data). É decisão do responsável: o que perguntar, com que frequência, se é dado de saúde para o consentimento e quem da equipe vê.
- Saciedade, doce e álcool: já têm o resumo da semana e do mês na tela da Dieta; repetir aqui só alongaria a Evolução.
- Sensação do treino e check-ins: são categorias, e a "dor" e o "preciso de ajuda" não devem virar curva de desempenho (dor não tira ponto).
- A imagem da Central (`app-evolucao.jpg`) mostra a tela antiga; trocar na próxima captura.

Sem migration. A única publicação é a do `assistente-academia`, pelo índice dos artigos da Central.

**Conferido:**
- **Testes:** `npx vitest run` com 1.680 testes em 211 arquivos, todos verdes; 6 novos em `evolucaoHabitos.test` (a semana de domingo a sábado; as semanas atravessando o mês; a média por semana; o dia repetido conta uma vez; o 0 ml fora da média; as semanas na meta só entre as fechadas).
- **Defeito plantado, pego:** sem tirar a repetição dos dias de treino, o teste "o mesmo dia na ficha e no calendário conta uma vez" falhou.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- A Central de Ajuda (`app-evolucao-e-desafios.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Falta, porque esta frente não toca produção:** conferir a tela no computador e no celular, nos dois temas, na Ponto Alto com a aluna Marina Costa Ribeiro (o roteiro da demonstração dá a ela 8 semanas de treino com esforço de 5 a 9, meta de 3 dias, e duas semanas de dieta e água).

## Sono e energia no fim do treino, com as curvas na Evolução (10/10/2026)

**A decisão do responsável** (10/10): sono e energia passam a ser perguntados com **duas perguntas de 1 a 5 no fim do treino**, junto do esforço percebido: um toque a mais, sem tela nova. As curvas entram na Evolução por semana, como as outras. A equipe da academia vê; a recepção não.

**Por quê no fim do treino:** é a única tela que o aluno já responde a cada treino, de pé, ainda na academia. Um check-in diário separado seria tela nova e pergunta a mais todo dia; no fim do treino a resposta vem com a data do treino e entra na semana certa.

**O levantamento:**
- O fim do treino é o `AvaliacaoTreinoDialog`, aberto pela `TreinoExecucao`: um `update` direto em `registro_treino` (esforço, sensação, duração, observação), sem RPC, conferido por `exigirGravacao`.
- A leitura de `registro_treino` é do aluno, de `is_org_staff` (gestão, professor, nutricionista **e recepção**), da ArkeFit (`admin_arke`) e da mentoria no Método. Ou seja: a recepção lê o registro do treino.
- A saúde do aluno, desde 06/10 (`20261360010000`), é lida por `atende_saude()` (gestão, professor e nutricionista, sem a recepção), e a ArkeFit a lê só no Método (`equipe_metodo()` e `aluno_no_metodo()`); `acessoPainel.guarda` trava a lista.

**As decisões:**
- **Sono e energia autorrelatados são tratados como dado de saúde para quem vê**, como o relato de dor e a adesão à dieta: dizem do corpo e do descanso da pessoa, e não servem ao balcão.
- **Tabela própria, `registro_treino_bem_estar`, e não duas colunas em `registro_treino`.** Coluna não tem regra própria no RLS, e o GRANT por coluna não separa a recepção do aluno (os dois são `authenticated`). A tabela é a mais simples que cumpre a regra: uma linha por treino, chave `registro_treino_id` (como `registro_serie`), `sono` e `energia` `smallint` de 1 a 5, opcionais, com `check`. Sem `aluno_id`: sai em cascata com o treino na exclusão e na anonimização do aluno, sem mexer nas funções de saída.
- **Quem lê:** o aluno, a equipe que atende a saúde (`atende_saude`) e a mentoria no Método (`(select equipe_metodo())` com `aluno_no_metodo`), como `dieta_adesao`. **Quem grava:** só o aluno, sobre o próprio treino e com a academia do treino (o `with check` confere as duas coisas); sem exclusão pela API. A regra restritiva "duas etapas" vale aqui também. `registro_treino_bem_estar` entrou na lista da saúde de `acessoPainel.guarda`.
- **A tela:** duas escalas de 1 a 5 entre o esforço e a sensação, "Como você dormiu esta noite?" e "Como está sua energia hoje?", com "Ruim" e "Ótimo" nos extremos; cada uma é um `radiogroup` com rótulo, cada número um `radio` com o extremo no nome; cor só por token. Opcionais, tocar de novo desmarca, e a linha só é gravada se houver ao menos uma resposta (`upsert` pelo treino). A mutação passou a receber as respostas no `mutate`, não pelo fechamento. Quem retirou o consentimento de saúde não recebe as duas perguntas.
- **A Evolução:** dois gráficos de linha, "Sono" e "Energia", média semanal de 1 a 5; semana sem resposta fica **em branco** (sem ligar os pontos por cima dela). Vale também o treino encerrado pela metade: a resposta conta pela data do treino. Estado vazio próprio: "Ao concluir um treino, diga como dormiu, de 1 a 5…". A regra continua em `evolucaoHabitos.ts`, com teste ao lado.
- **Meus dados:** a exportação do aluno leva o sono e a energia junto de cada treino.

**O que ficou de fora:**
- Nenhuma tela da equipe mostra sono e energia ainda (como o esforço percebido, que também não aparece na ficha da academia); o RLS já deixa a gestão, o professor e a nutricionista lerem.
- **A Política de Privacidade ganhou a versão de 10/10, no mesmo PR.** Decisão do responsável em 10/10/2026: sono e energia são dado de saúde, e a lista de "Dados de saúde (dados sensíveis)" da seção 2 passa a citar "como você dormiu e a sua energia, que você marca no fim do treino", ao lado de "relatos de dor ou dificuldade". A versão entra no banco depois do deploy (`20261443010000`), e todo usuário aceita de novo na próxima entrada.
- Sono e energia não pedem o consentimento de saúde para serem coletados, como o relato de dor de hoje; só somem para quem o retirou. Decisão do responsável em 10/10/2026: igual ao relato de dor, e as respostas são opcionais.

**Antes do merge:** aplicar a migration `20261442010000_sono_e_energia_no_fim_do_treino.sql`. A Evolução lê a tabela nova e cai em "Não foi possível carregar" sem ela, e o fim do treino com resposta falha ao gravar. Depois, gerar o `types.ts` de novo e publicar `assistente-academia` (índice dos artigos).

**Conferido:**
- **O banco, em transação desfeita** (a migration inteira num bloco que termina em exceção): a aluna gravou e regravou pelo `upsert` (1 linha, com o valor novo); a recepção da mesma academia leu **0** linhas; o professor leu **1**; trocar a academia da linha foi recusado (42501); sono 6 foi recusado pelo `check`.
- **Testes:** `npx vitest run` com 1.680 testes em 211 arquivos, todos verdes; `evolucaoHabitos.test` cobre a média semanal do sono e da energia e a semana sem resposta nula.
- **Defeitos plantados, pegos:** o sono lendo a lista da energia fez "agrupa cada registro na sua semana" falhar (`sonoMedio` null em vez de 3,5); a leitura por `is_org_staff` em vez de `atende_saude` fez `acessoPainel.guarda` falhar.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 57 funções e nenhuma vulnerabilidade.
- A Central (`app-treino.md`, `app-evolucao-e-desafios.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados.
- **Falta, porque esta frente não toca produção:** depois de aplicar a migration, concluir um treino na Ponto Alto com a aluna Marina Costa Ribeiro respondendo sono e energia, ver os dois gráficos na Evolução (computador e celular, nos dois temas), e confirmar com um login da recepção que a tabela volta vazia.

## As sobras de 10/10: as cores da dieta, o texto do cartão de evento e as imagens da Central (13/10/2026)

**O que sobrou** das entregas de 10/10 (seções acima): o diálogo de registro da dieta e os ícones dos resumos com cor fixa; o mês inicial do calendário pelo relógio do aparelho; o cartão "Próximo Evento de Acompanhamento" mostrando ao aluno o motivo da tarefa, escrito para a equipe; e as imagens `app-dieta.jpg` e `app-evolucao.jpg` da Central com as telas antigas.

**As decisões:**
- **O Sim e o Não do registro seguem o calendário.** Marcados, eram branco sobre `bg-emerald-600` (3,8:1) e sobre `bg-orange-500` (2,8:1), abaixo de 4,5:1. Agora o botão fica no contorno, com o fundo claro da cor (`bg-success/15`, `bg-warning/15`), a borda e o texto no `--*-texto`: 5,2:1 e 5,8:1 no claro, 7,0:1 e 6,9:1 no escuro. O `aria-pressed` continua dizendo qual está marcado.
- **Os ícones dos resumos vão pelos tokens:** doce em `text-warning`, álcool em `text-destructive`, água em `text-info`, o "Este Mês" em `text-success`, e os fundos da saciedade em `bg-success/10`, `bg-info/10`, `bg-warning/10` e `bg-destructive/10`. Ícone é decoração ao lado do texto, então a cor só precisa acompanhar o tema.
- **O mês inicial do calendário sai de `hojeBrasilia()`** (`parseISO(hojeBrasilia())`), como o "hoje" e o "futuro" já saíam. Antes, perto da meia-noite da virada do mês, o aparelho noutro fuso abria o mês vizinho.
- **O cartão de evento diz "Seu encontro de acolhimento M.A.P.A.®"** (`TITULO_DO_EVENTO`, `src/lib/eventoAcompanhamento.ts`), e não o `motivo` da tarefa. O texto vem do app, sem mexer no banco, porque `obter_proximo_evento_aluno()` só devolve a tarefa `anamnese`: o evento é sempre o mesmo, e um texto por tipo no banco seria regra para tipos que não existem. Quando nascer outro tipo de evento, o título passa a ser por tipo, e aí vale levar o texto para a RPC. A RPC continua devolvendo o `motivo` (ela é de 10/10 e já o tratava como seguro de mostrar); a tela só deixou de usá-lo. Sem migration.
- **As imagens da Central foram tiradas de novo** com `scripts/ajuda/capturar-telas.mjs`: `app-dieta` (o calendário no topo), `app-evolucao` (os gráficos dos hábitos) e `app-home` (o cartão de evento com o texto do Free). O roteiro estava quebrado em dois pontos, consertados aqui:
  - `demonstracao.mjs semear` parava em `publicar_treino`, porque com o Método ativo só a equipe da ArkeFit com registro prescreve (`definir_dono_da_prescricao`), e o roteiro não tem pessoa na sessão. As alunas do Método nascem sem adesão e o Método liga depois do treino e da dieta. O Pedro ganhou uma semana de adesão à dieta, para o calendário ter cor;
  - a dieta saía rolada até o fim (o chat desce até a última mensagem) e a Evolução, carregando. As duas esperam o título da tela e voltam ao topo antes da foto.
  As imagens são do app publicado: os ícones dos resumos ficam com a cor de antes até o deploy deste PR, e estão abaixo da dobra da foto da dieta.

**Conferido:**
- **Testes:** `npx vitest run` com 1.696 testes em 214 arquivos, todos verdes. `eventoAcompanhamento.test` ganhou 1 teste: o título não fala de anamnese nem de prescrição, e a home usa o título e não lê `proximoEvento.motivo`.
- **1 defeito plantado, pego:** o cartão voltou a mostrar `{proximoEvento.motivo}`; o teste novo falhou.
- **Contraste**, pela mesma conta de `acessibilidade.guarda`, nos dois temas: os números acima.
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das funções e nenhuma vulnerabilidade.
- A Central (`app-tela-inicial.md`) e o índice do assistente (`npm run ajuda:indice`) foram atualizados; falta publicar `assistente-academia`.
- **Roteiro das imagens, em produção:** `semear` com a academia fictícia "Academia Horizonte" (trial), as capturas e `limpar` no fim, sem linha órfã. A primeira tentativa parou no `publicar_treino` e foi limpa na hora (`limpar`: organização e 12 contas apagadas, nenhuma linha órfã).
- **Falta, porque esta frente não publica:** depois do deploy, na Ponto Alto com a aluna Marina Costa Ribeiro, no celular e no computador, nos dois temas: o registro de um dia com Sim e Não legíveis, os ícones dos resumos e, com o acolhimento agendado pela fila, o cartão dizendo "Seu encontro de acolhimento M.A.P.A.®".

## Dois alunos da Ponto Alto no Método, com valor R$ 0,00 (13/10/2026)

**O pedido:** dois alunos da academia de demonstração no Método, um masculino e uma feminina, com valor R$ 0,00, para servirem de exemplo nas demonstrações e nos testes. A Marina Costa Ribeiro e o Pedro Henrique Almeida continuam no Free.

**Os dois** (logins de `scripts/demonstracao/academia.mjs`, com a senha da apresentação, que fica fora do repositório):
- **Juliana Marques Santana**, `aluno180@demonstracao.arkefit.com.br`: Método **Integrado**, modelo dos exercícios feminino.
- **Hugo Souza**, `aluno152@demonstracao.arkefit.com.br`: Método **Elite**, modelo dos exercícios masculino.

Os dois já eram alunos da Ponto Alto, em dia, com treino, dieta, duas avaliações físicas e treinos registrados; foram escolhidos por isso, e não criados.

**As decisões:**
- **O valor zero é o caminho que o produto já tem:** o trial do Método que o Super Admin dá (`iniciar_trial_metodo_arke`). Ele deixa o aluno `ativo` no nível e a assinatura `trial` com `valor_cobrado = 0`, sem Asaas. O roteiro faz o mesmo pelo SQL, porque a função confere o Sócio na sessão e o roteiro não tem pessoa. O `valor_repasse_arke` fica 0 e o fim do trial acompanha o da academia (`trial_vencimento`, 31/12/2030): com os 15 dias padrão, a ficha diria "vencido" daqui a duas semanas. A academia já é de homologação (trial), então o trial do aluno não é oferta. Sem `metodo_arke_ativado_por`, nenhuma comissão de adesão nasce.
- **Os gatilhos de `alunos` fazem a passagem:** o chamado de boas-vindas da ArkeFit (`passar_bastao_do_metodo`), a dieta e a anamnese fora da vista da academia (`aluno_no_metodo` no RLS), e o treino ainda visível para ela. O treino e a dieta que a academia publicou seguem valendo até o mentor publicar os dele.
- **Sem mentor atribuído** (`mentor_id` nulo): nenhuma pessoa da equipe ArkeFit está marcada como mentor hoje, então a conversa vai à equipe da Mentoria.
- **O acolhimento M.A.P.A.® feito pelo próprio aluno.** Aluno novo no Método cai no acolhimento até mandar a anamnese, e o consentimento de saúde só o titular dá (`consentimento_saude_so_do_titular`). O roteiro entra com a conta de cada um e faz o que a tela faz (`Onboarding.tsx`): a anamnese com o consentimento (o banco carimba a data, o hash e o navegador) e a tarefa `anamnese` para o mentor. Depois marca o encontro para daqui a três dias, como o mentor marcaria, para o cartão "Próximo Evento de Acompanhamento" ter data.
- **No roteiro:** `NO_METODO` fixa os dois nomes (o sorteio corre igual, para o resto da academia não mudar), e `semear`/`recriar` ligam o Método neles no fim, depois do treino e da dieta. O subcomando novo `metodo` faz só isso na academia que já existe, sem recriar: dá a senha da apresentação, o aceite dos documentos, liga o Método e acrescenta os dois logins ao arquivo de acessos. Rodar de novo só remarca o encontro.

**O defeito do caminho:** a gravação da anamnese pela API voltava 500 "Something went wrong" com o `User-Agent` "academia de demonstração": cabeçalho com acento não passa pelo gateway. Ficou "ArkeFit academia de demonstracao".

**Conferido:**
- **Em produção, só na Ponto Alto:** `academia.mjs metodo` rodou e os dois ficaram com `plano_do_aluno()` = `integrado` e `elite`, a assinatura `trial` com R$ 0,00, repasse 0 e sem id do Asaas, e `mentor_id` nulo. Nenhuma mensalidade nem cobrança avulsa nova para os dois. A anamnese está concluída, com a versão `2026-09-23` do consentimento e o hash carimbado, e cada um tem duas tarefas abertas da ArkeFit: a de boas-vindas e a do acolhimento, marcada para 16/10 às 10h.
- **O RLS pelo lado da academia**, em transação desfeita com a sessão da gestão, da nutricionista e da recepção: o treino dos dois aparece (1 cada), a dieta, a anamnese e a tarefa de acolhimento não (0). A dieta da Marina, no Free, continua aparecendo para a gestão e a nutricionista.
- **A tela**, no app publicado, no computador e no celular, entrando como cada um: a home abre direto, com o cartão "Seu encontro de acolhimento M.A.P.A.®" de sexta-feira, 16/10, 10:00, e o botão "Falar com o mentor"; o toque leva ao Treino com a conversa "Meu Mentor ARKE" aberta.
- Antes de rodar em produção, a ligação do Método foi provada em transação desfeita.
- Uma primeira versão marcava o encontro numa tarefa própria (`demo:acolhimento:`), que duplicaria a do acolhimento; as duas linhas foram apagadas antes da versão final.
- `npm run check` sem erro (tipos, lint com 0 erros e os 27 avisos de antes, o `deno check` das 57 funções e nenhuma vulnerabilidade) e `npx vitest run` com 1.696 testes em 214 arquivos, todos verdes.

## O realce da home do aluno e o botão do questionário de saúde (13/10/2026)

As capturas dos dois alunos do Método (#389) mostraram dois defeitos de tela:
- **O realce ao passar o mouse era o azul da academia.** O cartão do próximo evento (#382) e os quatro atalhos da home usavam `hover:bg-accent/50`, e o tema da academia troca o `--accent` pela cor da marca. Com o mouse em cima, a data em `text-primary` ficava azul sobre azul. Os cinco passam a `hover:bg-muted`, neutro em qualquer tema, e o cartão de evento ganhou o respiro lateral que faltava.
- **O texto do botão saía da borda no celular.** "Responder o questionário de saúde (1 min)" não cabia em 390 px, e o botão não quebrava a linha. Os botões de documentos da matrícula passam a quebrar a linha.

**Conferido** na Ponto Alto, com a Juliana (computador, temas claro e escuro) e o Hugo (celular), medindo o contraste com o mouse em cima do cartão:
- **Título:** 13,3 a 15,0:1.
- **Data:** 4,53:1 no tema claro. No escuro deu 4,48:1 com o `hover:bg-muted` cheio, e o realce do cartão de evento passou a `hover:bg-muted/60` (#391). Medido de novo depois do deploy: 4,81:1 no claro e 4,64:1 no escuro.
- **O texto do questionário de saúde** cabe no botão nos três.

## Pesquisa de satisfação (NPS) no app do aluno, com a nota baixa na fila (16/10/2026)

**O pedido** (decisão do responsável de 15/10/2026, depois de comparar com o concorrente, que vende "Pesquisas e feedbacks" como módulo pago): o segundo recurso para nivelar o ArkeFit. A pergunta "De 0 a 10, quanto você recomendaria a [academia] a um amigo?" no app do aluno, com um comentário opcional, e a nota baixa virando pendência na fila, no ciclo que a fila já cobra (motivo, responsável, prazo, ação, desfecho, próxima checagem). A gestão vê o NPS.

**As decisões:**
- **Um cartão abaixo da Próxima Ação, e não a Próxima Ação.** A Próxima Ação é única e fica com o que o aluno precisa fazer; responder pesquisa não é obrigação dele. O cartão só aparece quando é a hora e some depois da resposta (`PesquisaSatisfacao.tsx`). A escala é um grupo de rádio de 0 a 10 (o do Radix, com as setas do teclado), com "0: nada provável" e "10: muito provável" ligados a ele, em duas linhas no celular e uma no computador, e as cores pelos tokens.
- **Quando perguntar mora numa regra pura** (`devePerguntar`, `src/lib/pesquisaSatisfacao.ts`, com o teste ao lado): a primeira vez 30 dias depois da matrícula, depois a cada 90 dias, e o "Agora não" esconde por 7. O banco confere de novo ao gravar (`responder_pesquisa_satisfacao`), com os mesmos 30 e 90 dias, e recusa a segunda resposta na mesma janela; o teste da regra lê a função da migration e falha se os números dos dois lados divergirem. A linha do aluno fica travada durante a resposta, então duas respostas ao mesmo tempo viram uma.
- **Quem não é perguntado** é o que a plataforma já chama de bloqueado: `situacao_permite_app()` (o pausado na hora, o inadimplente depois dos 5 dias de tolerância), e a matrícula sem nenhuma ativa (pausada ou encerrada). O inadimplente ainda dentro da tolerância continua sendo perguntado: ele usa o app, e a opinião dele conta. Quem não tem matrícula no ARKE (a academia que cobra por fora) não é barrado por isso, como na catraca.
- **Uma tabela só, `pesquisa_satisfacao`**: a resposta (nota e comentário) e o "Agora não" (nota nula, um por dia), com `organization_id` e RLS desde o primeiro script. Uma regra, a de leitura, e só da gestão (`has_org_role(..., 'gestor')`); a recepção, o professor e a nutricionista não leem, porque o comentário é texto livre e pode falar de alguém da equipe. O aluno lê e grava a dele só pelas três funções `security definer` que conferem quem chama (`pesquisa_satisfacao_do_aluno`, `responder_pesquisa_satisfacao`, `adiar_pesquisa_satisfacao`). Inclusão, alteração e exclusão pela API são recusadas sem permissão (42501). A regra restritiva "duas etapas" vale aqui, como em toda tabela com dado de aluno.
- **A nota de 0 a 6 abre a tarefa "Avaliação baixa do aluno"** (tipo novo `avaliacao_baixa`), dentro da própria função de resposta: prioridade alta, prazo de 2 dias úteis (sábado e domingo não contam; feriado fica de fora até alguma academia pedir) e o desfecho obrigatório de toda tarefa. Ela é só da gestão na fila: o termo da equipe da academia nas regras de `tarefas` ganhou a condição `not tarefa_da_gestao(tipo) or has_org_role(..., 'gestor')`, ao lado da condição da saúde, na leitura, nas duas metades da alteração e na exclusão (`tarefasPorDono.guarda` cobra). Nenhum gatilho novo em `tarefas`: a ordem dos `before insert` não muda.
- **A tarefa é da academia mesmo com o aluno no Método**: a nota é sobre ela. `dono_da_tarefa()` ganhou `avaliacao_baixa` entre os tipos que são sempre da academia; sem isso, o gatilho de dono mandaria a tarefa para o mentor da ArkeFit.
- **O comentário não vai no motivo da tarefa.** O motivo diz só "Nota 4 de 10 para a academia na pesquisa de satisfação", e a fila lê o comentário da resposta, pela origem (`avaliacao_baixa:<id>`). Assim a saída do aluno (`anonimizar_dados_do_aluno`) apaga o comentário de um lugar só e deixa a nota no NPS, sem nome: a regra da sugestão ao mentor, o texto sai e o número fica.
- **A fila mostra o nome do aluno** no cartão, ao lado do prazo, em toda tarefa. A avaliação baixa precisa disso para ser atendida, e as outras também estavam sem.
- **O NPS fica no Gestão 360°** (`SatisfacaoDosAlunos.tsx`), que já é só da gestão: a nota dos últimos 90 dias (uma janela da pesquisa, em que cada aluno responde no máximo uma vez), o número de respostas, promotores (9 e 10), neutros (7 e 8) e detratores (0 a 6), e a evolução mês a mês dos últimos 12. A conta (`resumoNps`, `npsPorMes`, de Brasília) tem teste. Sem resposta, o quadro diz "Ainda sem respostas: a pesquisa aparece para o aluno 30 dias depois da matrícula", e não zero; com a consulta falhando, `<ErroAoCarregar>`.
- **Em perfil simulado, a pesquisa fica para o próprio aluno:** o cartão não aparece e o banco recusa a resposta e o "Agora não". A opinião é da pessoa, e a ArkeFit respondendo por ela entraria no NPS da academia.
- **Privacidade:** a resposta é dado pessoal comum, não sensível. A Política não muda agora; a frase para a próxima versão está abaixo.

**Os defeitos do caminho:**
- **O tipo novo de tarefa não pode ser usado na transação em que nasce** (55P04, "unsafe use of new value"). Por isso o tipo mora numa migration própria (20261448010000), como o `equipamento`, e a 20261450010000 roda depois dela. Na prova em transação desfeita, nem a tarefa da dor podia ser aberta depois da `dono_da_tarefa` nova: a função SQL cita o tipo novo e é lida ao rodar. A prova roda a migration com o tipo `outro` no lugar do `avaliacao_baixa` antes de a 20261448010000 ir ao ar; depois dela, o mesmo roteiro usa o tipo de verdade.
- **A primeira versão perguntava só a quem estava "em dia".** A Marina Costa Ribeiro, da Ponto Alto, está inadimplente desde 11/10 e bloqueada; o critério passou a ser o bloqueio da plataforma (`situacao_permite_app`), que é o que o pedido diz ("nunca para aluno pausado, bloqueado ou com a matrícula encerrada").
- **A primeira tentativa da prova parou no `lock_timeout` de 5 s** (as regras de `tarefas` pedem a trava da tabela, e o app estava em uso). A segunda rodou.

**A frase proposta para a próxima versão da Política** (na parte do que a academia recebe do aluno): "Pesquisa de satisfação: de tempos em tempos, o app pergunta de 0 a 10 quanto você recomendaria a academia e, se quiser, o porquê. A nota e o comentário vão só para a gestão da academia, que os usa para melhorar o atendimento; uma nota baixa pode levar a academia a falar com você. Na exclusão dos seus dados, o comentário é apagado e a nota fica só como número, sem identificar você."

**Ordem para ir ao ar:** a migration 20261448010000 (o tipo novo), depois a 20261450010000, depois o deploy do app. Nenhuma edge function nova nem alterada; o índice da Central mudou, então publicar `assistente-academia`.

**Conferido:**
- **O banco, em transação desfeita** (as duas migrations e os casos num bloco que termina com erro de propósito, com as contas da Ponto Alto; antes da 20261448010000, com o tipo `outro` no lugar do novo). Depois, a tabela, as funções e o tipo não existiam, e a saída do aluno era a de antes. Os casos:
  - o Pedro Henrique Almeida (Free, em dia, matrícula de 07/06) aparece liberado, sem resposta; o estado de outra pessoa volta vazio;
  - responder pela Marina é recusado (42501); nota 11 e comentário de 501 caracteres são recusados (P0001);
  - a nota 9 grava, com o comentário sem os espaços das pontas, e não abre tarefa; a segunda resposta na mesma janela é recusada ("A pesquisa não está aberta para você agora.");
  - dois "Agora não" no mesmo dia gravam uma linha só;
  - o aluno não lê a tabela (0 linhas) e não inclui, altera nem exclui nela (42501 nas três); o anônimo também não lê (42501);
  - a Marina, bloqueada, não é liberada, e a resposta dela é recusada;
  - com a matrícula de 29 dias, recusada; com a matrícula pausada, não liberada; com 30 dias, gravada;
  - as respostas da academia: a gestão lê 1, a recepção, o professor e a nutricionista 0;
  - o prazo de 2 dias úteis: sexta, sábado e domingo vão a terça; segunda a quarta; quinta a segunda;
  - a nota 3 da Juliana Marques Santana (Método Integrado) abre a tarefa com dono `academia` (a dor dela segue `arkefit`); a saída dela deixa a nota 3 e apaga o comentário;
  - a nota 4 do Pedro, 90 dias depois da anterior, abre a tarefa de prioridade alta, aberta, com prazo de terça 20 às 10:00 (aberta na sexta 16 às 10:00), o motivo "Nota 4 de 10 para a academia na pesquisa de satisfação", e o comentário achado pela origem;
  - a gestão vê a tarefa, não a fecha sem desfecho (P0001) e fecha com ele; a recepção, o professor e a nutricionista não a veem, e a recepção não a altera (0 linhas).
- **Os testes:** a regra de quando perguntar (a primeira vez, a janela de 90 dias, o "Agora não", o bloqueio, a virada de mês e de ano), a conta do NPS (os três grupos, a nota sem resposta, o mês de Brasília às 23h) e a conferência dos números da tela contra a função do banco; na guarda da fila, a condição da gestão nas quatro metades das regras e a avaliação baixa na lista de `tarefa_da_gestao` e entre os tipos da academia em `dono_da_tarefa`.
- **Os defeitos plantados:** a leitura de `tarefas` sem a condição da gestão, a janela da tela em 60 dias e a nota 6 fora dos detratores. Os três fizeram 4 testes falhar (a guarda da fila, a janela, a conferência com o banco e a conta do NPS); desfeitos, voltaram a passar.
- `npm run check` sem erro (tipos, lint com 0 erros e os 27 avisos de antes, o `deno check` das 60 funções e nenhuma vulnerabilidade). `npx vitest run`: antes de juntar a main, 1.751 testes em 219 arquivos, todos verdes; depois, 1.768 em 221, com 6 que passaram dos 5 s nesta máquina (duas guardas que leem o histórico do banco e quatro telas da Visão Master), e que passam sozinhos ou com mais prazo. No CI, todos verdes.
- **Em produção (16/10):** as duas migrations na ordem, o roteiro de novo com o tipo de verdade (os mesmos casos, com a recepção, o professor e a nutricionista vendo 0 tarefas) e `assistente-academia` publicado.
- **A tela, na Ponto Alto:**
  - o Pedro Henrique Almeida (Free), no computador e no tema claro, vê o cartão abaixo da Próxima Ação, dá 8 com o comentário e o cartão some; ao recarregar, não volta;
  - a Juliana Marques Santana (Método Integrado), no celular e no tema escuro, vê a escala em duas linhas (6 e 5), dá 4 com o comentário e o cartão some;
  - o Hugo Souza (Elite), no celular e no tema claro: com o foco no 8, a seta à direita marca o 9 e duas à esquerda marcam o 7; o "Agora não" tira o cartão, e ao recarregar ele não volta;
  - a gestora Renata, no computador e no celular escuro, vê na fila "Nota 4 de 10 para a academia na pesquisa de satisfação", prioridade alta, o comentário entre aspas, o nome da Juliana e o prazo de terça 20/10 (aberta na sexta 16, 2 dias úteis); o Gestão 360° mostra NPS −50 com 2 respostas (1 neutro, 1 detrator);
  - a recepção abre a mesma fila e não vê a tarefa nem o comentário.
- **O defeito da prova:** o mês do quadro saía "Outubro De 2026", porque a classe `capitalize` sobe a inicial de cada palavra. Passou a `first-letter:uppercase` ("Outubro de 2026").
- **O que a prova deixou na demonstração**, como histórico: as duas respostas (8 do Pedro, 4 da Juliana), o "Agora não" do Hugo e a tarefa aberta da Juliana. As contas do Pedro, da Juliana, do Hugo, da gestora e da recepção deram o aceite da Política de 16/10. A mensalidade de outubro da Marina Costa Ribeiro, fictícia e sem cobrança no Asaas, foi marcada como paga, porque ela é o exemplo do Free e estava bloqueada; a sincronização da situação a libera na próxima passada.

## Sugestão de progressão do treino, para quem prescreve (16/10/2026)

**O pedido** (decisão do responsável de 15/10/2026): o terceiro item que nivela o sistema antes de qualquer ERP, depois da recuperação da mensalidade (#404) e da pesquisa de satisfação (#415). Pelas séries feitas, pelo esforço, pelo sono, pela energia e pela dor que o aluno informa, o sistema **sugere** a quem prescreve o treino subir, manter ou segurar a carga. A sugestão sai por regra, sem IA, e a decisão continua com o professor (CREF). Nada muda no treino sozinho: o treino é um snapshot imutável, e só muda quando o professor publica uma versão nova.

**O levantamento:**
- O aluno anota cada série na execução do treino (`TreinoExecucao`), na hora: `registro_serie`, com carga, repetições, concluída e o `exercicio_id`. No fim do treino (`AvaliacaoTreinoDialog`) vão o esforço (1 a 10, **do treino inteiro**) e a sensação, com "Senti dor", em `registro_treino`; o sono e a energia (1 a 5), em `registro_treino_bem_estar`. O "Meu Treino" grava só uma carga por exercício (`detalhes_execucao`), sem repetições.
- A dor chega por três caminhos: "Senti dor" no fim do treino (`sensacao = 'dor'`, que abre a tarefa crítica e carimba `alunos.progressao_bloqueada_em` até alguém liberar, `20261225010000`), "desconforto ou dor" no check-in (`checkins.motivo_dificuldade = 'desconforto_dor'`, que abre a tarefa) e o próprio carimbo.
- A faixa de repetições está no snapshot do treino, série a série (`series_detalhe`) ou no resumo (`repeticoes`): "10-12", "12", "30-45s".
- **A carga não é prescrita:** a ficha tem séries, repetições, descanso e técnica, e é o aluno quem escolhe e anota a carga. "Subir a carga" é uma orientação do professor, na observação do exercício da versão nova ou na conversa.
- A leitura de `registro_serie` é do aluno, da equipe da academia (`is_org_staff`, inclusive a recepção) e do Admin ARKE, e **não do Mentor contratado**: a regra é de 23/09 (`20261218010000`), de antes do Método. `registro_treino` e `registro_treino_bem_estar` já têm o termo do Método.
- O editor de treino (`PrescricaoTreino`) é o mesmo para a academia (Prescrever Treinos) e para o mentor (a ficha do aluno do Método, aba Treino).

**As decisões:**
- **A regra, por exercício, em `src/lib/sugestaoProgressao.ts`**, com teste ao lado, na ordem que o responsável definiu (a primeira que casar vence):
  1. **sem dado suficiente**, "Ainda sem dados para sugerir": menos de 2 sessões do exercício com carga e repetições nos últimos 21 dias, ou uma série sem faixa em número;
  2. **segurar**, e a segurança vem antes: dor ("Segurar e conversar com o aluno sobre a dor"); sono ou energia até 2 na última sessão ("Segurar: o aluno chegou cansado"); mais de 14 dias sem o exercício ("Retomar com a mesma carga");
  3. **rever a carga**: nas 2 últimas sessões, alguma série prescrita sem concluir ou abaixo do mínimo da faixa ("Rever a carga: o aluno não está completando"), ou esforço 9 ou 10 nas duas ("Rever a carga: esforço no limite em 2 treinos seguidos"). Só a referência de 5 a 10%, de meio em meio quilo, sem número imposto;
  4. **subir** (dupla progressão): nas 2 últimas, a mesma carga série a série, todas as séries prescritas feitas no topo da faixa ou acima, e esforço até 7 nas duas ("Pode subir a carga: completou o topo da faixa com folga em 2 treinos"). A referência é o menor incremento: cerca de 2 a 5% da série mais pesada, arredondado para cima no passo do equipamento (1 kg em halter e cabo, 2,5 kg em barra e máquina, pelo nome do acervo), nunca menos que um passo; sem passo conhecido, "o menor incremento disponível";
  5. **manter**, todo o resto ("Manter: ainda progredindo dentro da faixa").

  Os limiares moram em `LIMIARES`, cada um com o motivo no comentário: janela de 21 dias, 2 sessões, dor de 7 dias, bem-estar baixo até 2, pausa de 14 dias, esforço no limite a partir de 9, folga até 7. Um passo por vez: subir pede 2 sessões na mesma carga, então depois de uma troca a regra espera de novo.
- **O que foi adaptado ao que o banco tem** (o pedido mandava dizer):
  - **O esforço é do treino inteiro**, não do exercício: a sessão de cada exercício herda o esforço do dia. É por isso que a folga fica em 7, e não mais alto.
  - **"Rever" tem duas frases.** "O aluno não está completando" seria falso para quem completa tudo com esforço 10.
  - **A pausa conta também da última sessão até hoje**, além do intervalo entre as duas últimas: quem parou há 15 dias volta com a mesma carga.
  - **A dor tem três fontes**: o fim do treino (na última sessão do exercício, de qualquer data, ou em qualquer treino dos últimos 7 dias), o check-in dos últimos 7 dias e a progressão suspensa, que segura até alguém liberar, como já vale para a fase. A dor recente segura todos os exercícios, de qualquer divisão, e a tela avisa no alto ("Converse com ele antes de mexer na carga").
  - **"O mesmo exercício"** é o mesmo `exercicio_id`, que sobrevive à republicação da ficha, como a "carga da última vez" da execução; republicar com a mesma faixa não zera a história. Sem `exercicio_id` (ficha antiga), ou com o mesmo exercício duas vezes na ficha (em divisões com faixas diferentes), vale a ordem dentro do mesmo treino publicado. A faixa comparada é sempre a da ficha atual.
  - **"12" é a faixa de 12 a 12.** Tempo ("30-45s"), "até a falha", "12 cada perna" e a pirâmide escrita numa linha só não são faixa em número, e não há sugestão.
  - **Série marcada como feita sem as repetições anotadas** não prova o topo da faixa: não sobe.
  - **O aluno que retirou o consentimento de saúde não tem sugestão** ("Sem sugestão: o aluno retirou a autorização de uso dos dados de saúde, e ela depende deles"): a base do acompanhamento com dado de saúde é o consentimento.
- **Calculada na leitura, sem tabela nova e sem função no banco**, como o plano do aluno. A tela lê as tabelas pela API, com o RLS de quem olha, e a regra roda no navegador. Uma função `security definer` entregaria o que o RLS esconde; gravar a sugestão pediria decidir quando recalcular e criaria mais uma tabela de saúde para proteger. Não achei motivo forte para gravar.
- **Onde aparece: num lugar só**, o editor de treino, na aba Publicar para Aluno, logo abaixo do aluno escolhido e acima de "Como montar o treino", que é o caminho que já existe para mudar o treino (publicar a versão nova). O mesmo componente (`SugestaoProgressao.tsx`) serve à academia e ao mentor. Segurar, rever e subir aparecem um a um, com a referência; manter e sem dados, numa linha cada. O texto diz "Sugestão", que a decisão é de quem prescreve, que nada muda até a versão nova e que o aluno não a vê. Cor só pelos tokens (`text-warning` para segurar e rever, `text-success` para subir), o carregando com `role="status"` e o erro com `<ErroAoCarregar>`.
- **Quem vê: quem atende a saúde e é dono do treino** (`papelVeSugestao` e `veSugestaoDeProgressao`):
  - na academia, a gestão e o professor (`atende_saude` e prescreve treino; no autônomo, quem é da parte do treino), no aluno do Free. A recepção e a nutricionista não veem, e a tela nem pede os dados. O Admin ARKE não entra pelo atalho da tela: o `atende_saude()` do banco é de quem é da equipe da academia, e sem ele o sono e a energia voltariam vazios e a sugestão sairia sem o cansaço;
  - no Método, o mentor, na ficha do aluno do Método; a academia não vê a do aluno do Método;
  - o aluno não vê: nenhuma tela do app do aluno importa a regra ou a tela;
  - a recepção também não vê pela API: a sugestão não existe no banco, e o sono e a energia continuam só com quem atende a saúde e com a mentoria no Método.
- **A migration `20261451010000`**: a leitura de `registro_serie` ganha o termo do Método, igual ao do bem-estar (`(select equipe_metodo())` uma vez por consulta, com `aluno_no_metodo` pelo treino). Sem ela, o Mentor contratado leria zero séries e a sugestão diria "Ainda sem dados" para quem anota as séries todo dia: um vazio que não é verdade. Uma regra de leitura só, o resto dela igual; inclusão, alteração e exclusão não mudam. Nenhuma função nova.
- **A Visão Master**: `from:registro_treino` e `from:checkins` entraram no mapa de chamadas da mentoria (`CHAMADAS_DA_VISAO_MASTER`), porque o editor de treino faz parte da ficha do Método.
- **A Política não muda.** Sono, energia, dor e esforço já constam da versão de 10/10 como dado de saúde para o acompanhamento, com acesso só de quem atende. A sugestão é por regra fixa, sem IA, e quem decide é uma pessoa: não é decisão automatizada sobre o aluno. Frase proposta para a próxima versão, na seção 3: "Sugestão de progressão do treino: com os treinos que você anota (séries, esforço, sono, energia e dor), a plataforma calcula, por uma regra fixa e sem inteligência artificial, uma sugestão de subir, manter ou segurar a carga, que só o profissional que prescreve o seu treino vê. A decisão é sempre dele, e o seu treino só muda quando ele publica uma versão nova."
- **A Central:** `prescrever-treino.md` ganhou a seção da sugestão (como ela decide e quem vê), `vm-mentoria.md` a frase na aba Treino da ficha, e o catálogo o resumo; o índice do assistente foi gerado de novo (`npm run ajuda:indice`).

**O que achei no caminho e ficou de fora:**
- **A dor do fim do treino e o esforço moram em `registro_treino`, que a recepção lê** (`is_org_staff`); o carimbo `progressao_bloqueada_em`, em `alunos`, também. Sono e energia saíram dali em 10/10 exatamente por isso; a sensação "dor" e o esforço ficaram. Não mudei aqui: mexe no gatilho da dor, no calendário e no Meu Treino do aluno, em Meus dados e na ficha do mentor, e é frente própria. Proposta: levar `sensacao` e `esforco_percebido` para `registro_treino_bem_estar` (ou uma tabela irmã), com a leitura de `atende_saude`. **Feito em 16/10/2026:** ver *A dor e o esforço do fim do treino só com quem atende a saúde* em `seguranca-e-acesso.md`.
- **A Ponto Alto não tem séries anotadas.** O roteiro da demonstração grava os treinos com uma carga por exercício (`detalhes_execucao`), sem séries, sem repetições e sem sono e energia; lá, a sugestão vai dizer "Ainda sem dados para sugerir" para todo aluno, que é a verdade. Para mostrar na apresentação, o roteiro teria de gravar séries (e algumas respostas de sono e energia) nos treinos das últimas 3 semanas. Não mudei o roteiro: não há banco local para provar o SQL dele, e um erro ali quebraria o `demo:recriar` na véspera de uma apresentação. O roteiro de prova da migration conta as séries e as respostas de sono e energia da Ponto Alto, para confirmar.

**Os defeitos do caminho:**
- **O Mentor contratado não lia as séries** (acima): achado ao conferir quem lê cada tabela que a regra usa; virou a migration.
- **A referência saía "de 30 kg para 31 kg"**, com a unidade repetida; o teste pegou e o primeiro número ficou sem a unidade.
- **O teste "só as duas últimas sessões contam"** usava uma terceira sessão sem nenhuma série feita, que a regra descarta antes; o teste passava sem provar nada. A terceira sessão passou a ter série feita.

**Ordem para ir ao ar:** a migration `20261451010000`, depois o deploy do app. Sem a migration, o mentor contratado vê "Ainda sem dados" (não quebra nada). Nenhuma edge function nova nem alterada; o índice da Central mudou, então publicar `assistente-academia`.

**Conferido:**
- **A regra:** `sugestaoProgressao.test.ts` com 53 testes: cada ramo e cada limiar na borda (21 dias, 14 dias, sono 2 e 3, esforço 7, 8 e 9), a precedência (dor com esforço baixo e topo da faixa segura; dor segura quem não completa; cansaço com esforço no limite segura), sem dado (nenhuma sessão, uma sessão, sessão sem carga ou sem repetição, sem faixa), séries incompletas, a pirâmide, a faixa de um número, a troca de carga, a referência por equipamento (40 kg na barra vai a 42,5; 12 kg no halter, a 13; 200 kg, a 205), o treino inteiro (o `exercicio_id` entre versões, a ordem sem ele, o mesmo exercício em duas divisões, a dor em outra divisão, no check-in e suspensa, o consentimento retirado) e quem vê (Free contra Método, a recepção, a nutricionista, o autônomo).
- **A tela:** `SugestaoProgressao.test.tsx` com 6 testes: o professor vê, com a frase da decisão e a de que o aluno não vê; a recepção e a nutricionista não veem e a tela não faz nenhuma consulta; a academia não vê a do aluno do Método e o mentor vê; a dor segura e avisa no alto; a consulta que falha diz que falhou.
- **A guarda:** `sugestaoProgressao.guarda.test.ts` com 8 testes: a tela e a regra não gravam nem chamam função; a tela pergunta o papel antes de ler e o dono antes de mostrar; aparece só no editor de treino; o app do aluno não a importa; a leitura de sono e energia continua com `atende_saude` e sem `is_org_staff`; a de séries tem um termo do Método só, com o `(select ...)` e o aluno do Método.
- **Os defeitos plantados, pegos e desfeitos:** a folga em 9 em vez de 7 (2 testes falharam); a dor depois da subida, a precedência invertida (7); o termo do Método na migration sem o aluno do Método (a guarda); a tela lendo antes de perguntar o papel (a guarda); o papel liberando qualquer pessoa da equipe (5, na regra e na tela).
- `npm run check` sem erro: tipos, lint (0 erros, os 27 avisos de antes), o `deno check` das 60 funções e nenhuma vulnerabilidade.
- `npx vitest run`: 1.835 testes em 224 arquivos. Na primeira rodada, um teste de tela de outra frente (`NotasFiscaisPainel`, "só liga a emissão quando o Asaas diz que está pronta") passou do prazo de 5 s nesta máquina, que levou 29 minutos para a suíte; com `--testTimeout=60000`, os 1.835 passaram.
- **O roteiro de prova da migration** (transação desfeita, termina com `RESULTADO`), em produção, antes de aplicar: lê como o Mentor (com e sem as duas etapas), a recepção, o professor e o próprio aluno, antes e depois do texto da migration, e conta as regras de leitura de `registro_serie`. Precisou de dois acertos para rodar: o Mentor temporário vinha de `profiles.id`, que não é o id da conta (o certo é `profiles.user_id`; o banco recusou pela chave estrangeira de `equipe_arkefit`), e produção não tem conta sem papel nenhum, então o roteiro cria uma em `auth.users`, que some com o erro do fim. Os números: o Mentor com as duas etapas foi de 0 a 1 na série do aluno do Método; ficou em 0 na do Free e em 0 só com a senha; a recepção (1, Free), o professor (1, Método) e o aluno (1) iguais antes e depois; uma regra de leitura. A Ponto Alto tem 1 série anotada e 1 resposta de sono e energia. Depois, nada ficou gravado.
- **Em produção (16/10):** a `20261451010000` aplicada; a regra de leitura de `registro_serie` tem o termo do Método.
- **Depois do deploy (16/10):** `assistente-academia` publicado. Na Ponto Alto:
  - o professor, no computador (tema claro) e no celular (tema escuro), em Prescrever Treinos, Publicar para Aluno, escolhe o Pedro Henrique Almeida e vê a sugestão logo abaixo do aluno, com a frase da decisão e "Ainda sem dados para sugerir", que é a verdade: a demonstração não anota séries (a única série da academia, da Marina, não tem carga nem repetições);
  - no mesmo editor, a Juliana Marques Santana vem desabilitada, com "Método ARKE (treino com o mentor)";
  - a nutricionista e a recepção não abrem o editor (a recepção vê "Esta página não faz parte do seu acesso").
- **Fica para depois:** os estados com dado (segurar, rever, subir, manter) na tela de produção, quando um aluno anotar as séries em 2 treinos de dias diferentes; e a visão do mentor, porque a demonstração não tem conta de Mentor (os dois estão nos testes de tela).

**Liberar a progressão na academia (16/10/2026, achado na prova do #420):**
- **O defeito:** o "Senti dor" suspende a progressão até alguém liberar (`liberar_progressao_aluno`), e a sugestão segura todos os exercícios enquanto ela estiver suspensa. Só que o único botão de liberar fica na Visão Master, para o mentor. Na academia não havia onde: o aluno do Free que marcasse dor uma vez ficaria com a sugestão em "Segurar" para sempre. Apareceu na prova de tela do #420, quando o Pedro Henrique Almeida marcou dor e ninguém na Ponto Alto tinha como liberar.
- **A correção:** o aviso da dor na sugestão ganha **"Já conversei: liberar a progressão"**, só no escopo da academia (aluno do Free). No Método, o mentor continua liberando na Visão Master. Quem pode liberar é decisão do banco (desde o #420, quem atende a saúde do aluno do Free; a recepção recebe 42501), e a liberação fica nas observações do aluno. A dor dos últimos 7 dias segue segurando até passar a semana, como a regra manda.
- **O botão mora em `LiberarProgressao.tsx`, fora de `SugestaoProgressao.tsx`:** a sugestão continua só lendo, como a guarda (`sugestaoProgressao.guarda`) exige, e liberar é outra decisão, sobre o relato de dor, não sobre a carga.
- **A Central:** `prescrever-treino.md` explica a suspensão e o botão; o índice do assistente foi gerado de novo.
- **Conferido:** `SugestaoProgressao.test.tsx` com 2 testes novos (na academia, com a suspensão, o botão chama `liberar_progressao_aluno` com o aluno; com só a dor da semana, ou no Método, não há botão), 9 testes; com a guarda da sugestão e a da saúde do fim do treino, 28 testes em 4 arquivos, verdes. O defeito plantado (o botão sem a condição da academia) fez o teste do Método falhar; desfeito, voltou a passar.
- **Depois do deploy (16/10), na Ponto Alto:** o professor, no celular e no tema escuro, abre a sugestão do Pedro Henrique Almeida com "A progressão está suspensa por relato de dor" e o botão; ao tocar, "Progressão liberada", o botão some e o aviso da dor da semana fica. No banco, a suspensão do Pedro foi a 0 e a observação "Progressão liberada após avaliação do relato de dor." entrou. Em seguida, o professor encerrou a tarefa da dor com o desfecho ("Conversei com o Pedro: dor leve no ombro, sem lesão..."), e ela saiu da fila. O cartão da tarefa mostra o nome do aluno: na foto anterior, a falta dele era só a lista de nomes ainda carregando. `assistente-academia` publicado.

## Avisos automáticos de retenção ao aluno (26/10/2026)

**O pedido** (decisão do responsável, 26/10/2026): os casos da fila (ativação, faltas, atestado) só avisavam a equipe, e o aluno não recebia nada até alguém falar com ele. O objetivo é reduzir a evasão avisando o aluno sozinho, no padrão da recuperação da mensalidade (`cobranca.md`, 15/10/2026).

**Os quatro avisos** (rotina `arke-aviso-retencao`, todo dia às 13h30 GMT, 10h30 de Brasília; a função `aviso-retencao-aluno` confere de novo a janela das 8h às 20h):

| Caso | Canal | Texto |
| --- | --- | --- |
| Matriculado há 48 h sem o primeiro acesso | E-mail | "Seu acesso à <academia> está pronto", com o botão **Criar minha senha** (o mesmo link de `convidar-membro`) |
| 3 dias sem treinar | Aviso no celular; sem ele, e-mail | "Como está sendo seguir seu plano? / Seu treino está no app quando você quiser. Toque para abrir." (abre os treinos) |
| 5 dias sem treinar | Aviso no celular e e-mail | "Sentimos sua falta / Seu treino está te esperando. Toque para abrir o treino do dia." (abre os treinos) |
| Atestado vencendo em até 15 dias | Aviso no celular e e-mail | No celular: "Um lembrete da sua academia / Tem um recado sobre a sua matrícula no app. Toque para ver." No e-mail, o assunto "Um lembrete da <academia> sobre a sua matrícula", e no corpo a data e o pedido do atestado novo na recepção |

**As decisões:**
- **Quem pode receber mora no banco** (`alunos_para_avisos_de_retencao()`, só a service role): não anonimizado, com o vínculo ativo, numa academia viva (ativa, em trial, ou inadimplente no B2B, que bloqueia só a equipe), **em dia** e com o app liberado (`situacao_permite_app`), com a matrícula ativa ou sem matrícula nenhuma (a academia que cobra por fora). O inadimplente, mesmo dentro dos 5 dias de tolerância, fica de fora: ele recebe só o aviso de cobrança, que já existe. Quem não fez o primeiro acesso recebe só o convite.
- **Qual aviso sai mora numa regra pura** (`aviso-retencao-aluno/regras.ts`, `avisosDoDia`, com o teste ao lado). "Sem treinar" conta só o treino concluído no app (`registro_treino`) e a passagem pela academia (`presencas`, que a catraca e o QR gravam): abrir o app não é treinar. Quem nunca treinou conta do primeiro acesso.
- **A sequência:** o 1º aviso no 3º dia, o 2º no 5º, cada um uma vez por período parado, sem teto semanal. O período é o dia do último treino: o aluno que treina muda o período, e a sequência recomeça. O 2º nunca cai no mesmo dia do 1º (o aluno parado há 5 dias sem o 1º recebe o 1º hoje e o 2º num dia seguinte).
- **Passados 14 dias parado, o aviso automático não sai.** Não estava no pedido; é decisão minha, para o responsável confirmar. Com a rodada diária, o caso normal recebe os dois avisos no 3º e no 5º dia, e o limite só muda a estreia e a rotina que ficou dias parada: sem ele, toda a base parada há meses receberia, em dois dias, um aviso no celular e um e-mail. Parado há mais de duas semanas é caso de conversa (a tarefa de risco de evasão e a de barreira de rotina seguem com a equipe).
- **O convite:** só para quem nunca entrou (`last_sign_in_at` vazio), matriculado há 48 h a 7 dias, uma vez por matrícula, e com o mesmo recorte da tarefa de ativação: o importado fora do Método fica de fora, porque na importação a academia decide quando convidar (e pode ter importado sem e-mail de propósito). O limite de 7 dias também evita que a estreia mande o convite à base antiga.
- **A academia fictícia (a Ponto Alto) não manda e-mail:** os endereços são do domínio da demonstração, que não recebe e-mail, e cada devolução pesa na reputação do remetente. O aviso no celular sai e fica registrado, para a prova de tela.
- **Dor e nota baixa ficam fora**, como decidido: quem fala com o aluno é uma pessoa.
- **A tela bloqueada não leva dado de saúde nem o nome da academia:** o aviso do atestado diz só que há um recado sobre a matrícula, e o assunto do e-mail também é genérico, porque ele aparece na tela bloqueada como o aviso. O detalhe fica no corpo do e-mail e no cartão **Documentos da matrícula**, que passou a mostrar o atestado que vence em 15 dias ("Seu atestado médico vence em ... Leve o atestado novo à recepção"). O toque abre só tela do app, nunca um link de fora. O tom é de pergunta construtiva, sem culpa e sem ponto: o teste cobra que nenhum texto fale em faltar, perder ou ponto.
- **Onde ficam os avisos enviados: uma tabela nova, `avisos_ao_aluno`**, uma linha por aviso (aluno, tipo, período, canais, quando), com `unique (aluno_id, tipo, referencia)`. A linha é a reserva: a função reserva (`reservar_aviso_ao_aluno`, só a service role) antes de mandar, e a mesma linha não entra duas vezes. Uma tabela, e não colunas em `alunos` como as da mensalidade, porque a sequência se repete a cada período parado e a academia lê o histórico. O RLS tem uma regra só, a de leitura, da equipe da academia, mais a restritiva das duas etapas (tabela com `aluno_id`); inclusão, alteração e exclusão pela API estão revogadas. O id é `uuid`, sem sequência para conceder. Menos um aviso é melhor que dois: o reservado que não chegou não sai de novo.
- **A marca na fila:** `tarefas.aviso_automatico_em`, gravada pela reserva nas tarefas abertas do mesmo caso (o convite na de ativação, a inatividade nas de barreira de rotina e de risco de evasão, o atestado na do atestado). O cartão da fila mostra "Aviso automático enviado ao aluno em <data>". Só a rotina grava: `trg_aviso_automatico_so_da_rotina` recusa com 42501 quem tem sessão, o critério de `aviso_de_cobranca_so_da_rotina`. Sem a trava, a equipe diria pela API que o aluno foi avisado sem ter sido. A marca entra só na tarefa que já está aberta quando o aviso sai; a barreira que nasce depois fica sem ela.
- **A tarefa de faltas fecha quando o aluno volta a treinar, só se o aviso saiu:** `trg_fechar_tarefa_de_faltas_ao_treinar` (`after insert or update of concluido` em `registro_treino` e `after insert` em `presencas`) fecha a barreira de rotina e o risco de evasão abertos com a marca, com o desfecho "Voltou a treinar depois do aviso automático (treino registrado no app)" ou "(passagem na academia)". Sem o aviso, a tarefa fica para a equipe, como antes: fechar sozinho o caso em que ninguém falou com o aluno tiraria da fila uma conversa que a equipe ia ter. É diferente da mensalidade, em que o pagamento fecha sempre; o responsável pode preferir fechar sempre.
- **Desligar os lembretes:** não havia preferência de avisos (o push é por aparelho, ligado no chat). Um interruptor no Perfil do app, **Lembretes de treino**, grava `profiles.lembretes_de_treino` (a regra de alteração de `profiles` já é da própria pessoa, e o app confere a linha gravada). É da pessoa e vale para todas as academias dela. Desliga só os dois lembretes de treino; o convite e o atestado são do serviço e continuam. Os e-mails dos lembretes dizem onde desligar.
- **Os e-mails saem em lotes de 100** (`/emails/batch` do Resend, como o encerramento), com a chave de idempotência feita do resumo das reservas do lote: o Resend aceita poucas chamadas por segundo, e um envio por aluno estouraria. Remetente `EMAIL_ACESSO_FROM`. Sem a chave do Resend ou a VAPID, a rodada para antes de reservar.

**A Política de Privacidade:** a seção de finalidades já tem "Comunicações sobre o serviço (convite de acesso, redefinição de senha, avisos da Academia): execução de contrato", e a de transferência cobre o Resend para os e-mails do serviço. O convite e o atestado cabem aí. Os lembretes de treino usam a frequência (o treino no app e a passagem na catraca) para decidir quando avisar, e a Política não diz isso com todas as letras. O texto legal não mudou. A frase proposta, para a próxima versão, na lista de finalidades:

> - **Lembretes de treino:** quando o app e a catraca não registram treino seu há 3 e 5 dias, a plataforma manda um lembrete no celular ou por e-mail, em nome da Academia, e avisa também quando o seu atestado médico está perto de vencer. A base é a execução do contrato. Os lembretes de treino podem ser desligados no Perfil do app.

**Os defeitos do caminho:**
- **A guarda nova rodava a da cobrança junto.** Ela importava `horaEmBrasilia` de `avisoCobranca.guarda.test.ts`, e o vitest executa os testes do arquivo importado dentro do que importa: os 4 testes da cobrança apareciam duas vezes. A função foi copiada para a guarda nova.
- **O primeiro defeito plantado na migration não plantou.** O `sed` que tirava a condição da marca não casou com a linha, a guarda passou, e o `git diff` vazio mostrou que nada tinha mudado. Plantado de novo pelo texto exato, a guarda falhou.
- **Duas guardas antigas pegaram o que eu esqueci, na suíte inteira:** o teste novo fatiava `toISOString()` para montar as datas (`dataBrasilia.guarda`), e a tabela nova não estava na conta da saída do aluno (`saidaDoAluno.guarda`). O teste passou a usar `dataBrasilia()`, e `avisos_ao_aluno` entrou na lista do que fica na anonimização, com o motivo: guarda só o tipo, a data de referência e os canais, sem texto nem contato, e a exclusão apaga pela cascata.
- **Não há um tipo "faltas" na fila.** A tarefa do aluno do Free é a barreira de rotina (`gerar_tarefas_barreira_rotina`, 2 dias previstos sem registro na semana) e a do Método é o risco de evasão (`gerar_tarefas_inercia`, da fila do mentor). As duas recebem a marca e fecham com o treino.

**Fica de fora:**
- O engajamento baixo do mês não tem aviso ao aluno (não estava na tabela da decisão).
- A academia não tem uma tela com o histórico de `avisos_ao_aluno`; a marca aparece na tarefa, e a tabela já se lê pela regra da equipe.

**Ordem para ir ao ar** (falta, porque esta frente não aplica migration nem publica):
1. rodar o roteiro de prova (abaixo) em produção, antes de aplicar, para ver que ele falha só por faltar a migration; aplicar a migration `20261454010000`; rodar o roteiro de novo e conferir o `RESULTADO`. A migration cria a rotina, que chama a função às 10h30; até a função existir, a chamada volta 404 e o alerta de rotinas acusa a falta do desfecho, então o passo 2 vem no mesmo dia;
2. publicar `aviso-retencao-aluno` (o `verify_jwt = false` já está em `supabase/config.toml`) e chamá-la uma vez com o token do alerta de rotinas, como o cron;
3. o deploy do app: o Perfil lê `profiles.lembretes_de_treino` (sem a migration, o interruptor só não aparece) e a fila lê `tarefas.aviso_automatico_em`;
4. publicar `assistente-academia` (o índice da Central mudou).

**O roteiro de prova** (transação desfeita, termina com `RESULTADO`, fora do repositório): usa dez alunos da Ponto Alto e mexe neles só dentro da transação. Deve mostrar: o parado há 3 dias e o parado há 5 com o 1º aviso no histórico entram; quem passou ontem pela catraca, o bloqueado (inadimplente há 10 dias) e o pausado ficam fora; quem já recebeu tem a segunda reserva do mesmo período nula; quem não fez o primeiro acesso entra só para o convite; o atestado entra com a validade em hoje+10; quem desligou os lembretes entra com `lembretes = false`; a sequência recomeça (1º aviso reservado, a barreira marcada, o treino fecha a tarefa com o desfecho, o período novo aceita o 1º aviso de novo); a barreira sem aviso continua aberta depois da passagem; e a equipe, com sessão, é recusada com 42501 ao apagar a marca.

**Conferido:**
- **A regra:** `avisoRetencao.test.ts` com 21 testes: o 1º no 3º dia e o e-mail sem aviso no celular; o 2º no 5º e nunca no dia do 1º; uma vez por período; a sequência que recomeça depois do treino; o limite de 14 dias; os lembretes desligados; o convite só sem o primeiro acesso, uma vez, e nada do importado; o atestado nos 15 dias, uma vez por validade, mesmo com os lembretes desligados; a fictícia sem e-mail; a janela das 8h às 20h; o toque só para tela do app; a tela bloqueada sem saúde nem academia; o tom sem culpa; o rodapé de desligar; o nome escapado.
- **A guarda:** `avisoRetencao.guarda.test.ts` com 6 testes: a reserva antes de qualquer envio; uma reserva por aluno, tipo e período; a rotina dentro da janela em Brasília; a trava da marca; os dois gatilhos de fechar a tarefa, só com a marca; quem pode receber e as concessões.
- **Os defeitos plantados, pegos e desfeitos:** o 2º aviso sem esperar o dia seguinte e o atestado com 15 dias em vez de 14 (2 testes da regra falharam); o fechamento da tarefa sem a condição da marca (a guarda falhou).
- `npm run check`: tipos sem erro, lint com 0 erros (os 27 avisos de antes) e o `deno check` das 61 funções sem erro. **A auditoria das dependências reprovou**, com 2 avisos que não são desta frente: `dompurify` (crítico, dependência indireta, com correção pelo `npm audit fix`) e `zod` (alto, dependência direta em `^3.25.76`; a correção é a versão 4, que quebra a compatibilidade). O `package.json` e o lock não mudaram aqui; a `main` reprova igual, e a correção fica para uma frente própria.
- `npx vitest run`: 1.874 testes em 227 arquivos, numa rodada de 22 minutos. Falharam 3: as duas guardas acima (corrigidas) e `provaDoConsentimento.guarda` só por prazo (5 s). Os 4 arquivos de novo, com `--testTimeout=60000`: 52 testes passando.
- `node scripts/migracao/rotinas.mjs --escrever`: 36 rotinas no roteiro de reconstrução. `npm run ajuda:indice` regerou o índice (artigos `fila-de-atendimento`, `app-documentos` e `app-tela-inicial`).
- **Não rodou:** o roteiro de prova, a corrente real e a tela, que dependem da migration e da função publicadas. Na Ponto Alto, depois de ir ao ar: a Marina ou o Pedro (Free, com login) sem treinar há 3 dias e com os avisos ativados num aparelho; o cartão da fila com "Aviso automático enviado ao aluno em"; o interruptor no Perfil, no computador e no celular; o cartão do atestado vencendo; e, no Resend, que nenhum e-mail saiu para o domínio da demonstração.

## Lote 1 da reunião com o Jean: implantação a R$ 350, aviso de mensagem, histórico da fila, filtro de treino e cabeçalho fixo (10/11/2026)

Da reunião de 10/11, os cinco itens pequenos. Os lotes 2 a 4 (editar treino, avaliação física pela Visão Master, filtros da mentoria, relatórios do financeiro, histórico clicável e kanban das fases, loja) ficam na fila do workspace; aulas avulsas e gamificação viraram decisões com o Jean.

- **Implantação oficial de R$ 350** (`20261455010000`). Muda só a referência em `plataforma_config`, que o site lê por `planos_b2b_site()` e a Visão Master sugere ao emitir. O valor de cada academia continua livre (`TaxaImplantacaoOrganizacao`), para desconto ou abono, como o responsável pediu.
- **O sinal de mensagem nova no app do aluno e no celular da equipe.** O painel já mostrava o número no menu, mas no celular o menu fica fechado, e o botão que o abre não avisava nada. No app do aluno não havia sinal fora da Próxima Ação da home. Agora há um número em **Treino** (treinador e mentor, cuja conversa fica na tela de treino) e em **Dieta**, e um ponto no botão do menu do celular, nos dois lados. A consulta das não lidas do aluno saiu da home para `useMensagensNaoLidasAluno`, na mesma chave (`aluno-mensagem-nova`) que os chats já invalidam ao marcar como lida: a home e o menu leem a mesma consulta, e o sinal some na hora.
- **O histórico da fila.** A fila lia só o aberto. A aba nova **Histórico** lê o concluído e o cancelado, em consulta e chave próprias (`tarefas-historico`), com período, situação e quem tratou; cada linha abre o detalhe (aberta, prazo, escalada, aviso ao aluno, agendamento, responsável, encerramento, ação e desfecho). O período conta pelo `updated_at`, porque a cancelada não tem `concluida_em`. Só leitura.
- **O filtro de treino na lista de alunos:** com treino em dia, vencido ou sem treino, pela regra pura `situacaoDoTreino` (o ativo mais recente; vencido é a validade antes de hoje, comparada como texto com a data de Brasília). Soma-se ao filtro de situação.
- **O cabeçalho fixo.** O `sticky` não pegava porque a caixa da tabela rola só na horizontal e quem rola na vertical é a página (e o `main` tem `overflow-x-hidden`). A tabela ganhou `cabecalhoFixo`: rola dentro da própria caixa, da altura da tela, com o cabeçalho parado. Ligado na lista de alunos, nas três tabelas do financeiro e na importação. A barra lateral o responsável confere depois de pronto.

**Defeitos no caminho:**
- O primeiro script de edição quebrou nas aspas do terminal e não aplicou nada; o segundo foi escrito em arquivo.
- O tipo da linha de aluno (`AlunoRow`) não tinha o treino ativo; o `tsc` acusou e ele entrou no tipo.

**Conferido:**
- **O banco, em transação desfeita:** com a migration, `planos_b2b_site()` devolveu `implantacao = 350`; depois do desfazer, a referência seguia em 500.
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro.
- `npx vitest run` nos 13 arquivos que tocam o que mudou (a regra nova, o aviso de mensagem, as chaves de cache, o estado vazio, a paginação, as datas, a acessibilidade, as colunas, as migrations, os planos do site, a caixa de mensagens, a Próxima Ação e a Central): 72 testes passando. A suíte inteira roda no CI.
- **O defeito plantado:** `<=` no lugar de `<` na validade fez falhar 1 dos 3 testes de `situacaoDoTreino`; desfeito.
- `npm run ajuda:indice` regerou o índice (artigos `fila-de-atendimento`, `mensagens`, `cadastrar-aluno` e `app-tela-inicial`).

**No ar (10/11/2026):** #429 com os três jobs verdes; a migration `20261455010000` aplicada (o site lê `implantacao = 350`); `assistente-academia` publicado; o deploy de produção da Vercel com sucesso.

**A tela, na Ponto Alto** (no computador e no celular; as duas mensagens de treino ao Pedro ficam como histórico da demonstração):
- **O histórico da fila:** 57 tarefas encerradas nos últimos 30 dias; o detalhe da dor do Pedro mostra o tipo, a prioridade, a abertura, o prazo, o encerramento e o desfecho. O rótulo "Concluídas e canceladas" saía cortado no filtro: a caixa passou de 200 para 230 px.
- **O filtro de treino** recorta a lista (60 com o treino vencido e 13 sem treino, entre os 100 na tela), e o cabeçalho fica parado no alto da caixa depois de rolar 600 px (distância 0).
- **O sinal de mensagem:** no celular da gestora, o botão do menu diz "Abrir menu, 9 mensagens não lidas". No app do Pedro, com uma mensagem do treinador, o menu do computador mostra **1** em Treino, ao lado da Próxima Ação "Nova mensagem do seu treinador", e o botão do menu do celular diz "há mensagem nova". Aberta a tela de treino, o sinal some (0). Na primeira tentativa no celular, a conferência foi feita antes de a home terminar de carregar e não viu o sinal; esperando o carregamento, ele estava lá.

## Lote 2 da reunião com o Jean: editar o treino, a avaliação física pela mentoria e os filtros da carteira por módulo (10/11/2026)

- **Editar o treino já criado.** O publicado continua imutável (`bloquear_edicao_conteudo_publicado`). O botão **Editar**, no treino ativo do histórico de versões, leva o conteúdo ao editor do zero (`itensDoSnapshot`, com teste), com o título e a validade; publicar gera a versão nova por `publicar_treino_do_zero`, e a anterior passa a **inativa**. Antes, cada publicação deixava a anterior também ativa (o app abre a mais recente); na edição, a substituição fica explícita. As duas gravações não são uma transação: se a segunda falhar, ficam duas ativas e o app abre a nova, que é o certo. O item de treino antigo, publicado de um modelo sem `exercicio_id`, entra vazio, e a tela pede o exercício do acervo. Vale para a academia e para o mentor, que usam o mesmo editor.
- **A avaliação física do aluno do Método também pela mentoria** (`20261456010000`). Decidido em 10/11: quando o aluno compra o Método, a avaliação acompanha, e a mentoria faz sem depender da academia; a academia continua lançando e vendo, porque o aluno treina nela; sem texto legal novo, porque a matrícula já cobre. A inclusão e a alteração somam `equipe_metodo()` com `aluno_no_metodo()`, e a linha do mentor tem de estar na academia do próprio aluno; a exclusão segue só com a academia. Na ficha da Visão Master, **Nova avaliação** abre o mesmo formulário, com a academia do aluno; as métricas personalizadas, que são da academia, ficam de fora. O CLAUDE.md ganhou a linha da avaliação, que é dos dois.
- **Os filtros da carteira do mentor por módulo:** treino (em dia, vencido, sem), dieta (com ou sem) e avaliação física (em dia, atrasada, sem), somados aos de antes, e o cartão diz em amarelo o que está pendente. A dieta não tem validade no banco, então é só com ou sem. A avaliação atrasada é a data da próxima, marcada na última, antes de hoje (`situacaoDaAvaliacao`, com teste). Os dados vêm das tabelas, pelo RLS da mentoria, em lotes.

**Defeitos no caminho:**
- A guarda da Visão Master pegou as três tabelas novas que a mentoria passou a chamar (`avaliacoes_fisicas`, e as métricas do formulário): entraram no mapa com a área.

**Conferido:**
- **O banco, em transação desfeita, com a sessão de um Sócio:** com a migration, a avaliação do aluno do Método na academia dele gravou; na academia errada, no aluno Free e sem as duas etapas, recusou (42501). Sem a migration, as quatro recusaram.
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro. `eslint` nos arquivos alterados: sem aviso.
- `npx vitest run` nos 15 arquivos que tocam o que mudou (a conversão do treino, a carteira, a situação do treino, as guardas de acesso do painel e da Visão Master, das chaves, do estado vazio, da paginação, das colunas, das migrations, das datas e da acessibilidade, a Central e a prescrição): 119 testes passando, depois de a guarda da Visão Master pegar o mapa.
- **O defeito plantado:** a divisão padrão "B" no lugar de "A" fez falhar 1 dos 9 testes da conversão; desfeito.
- `npm run ajuda:indice` regerou o índice (`prescrever-treino`, `avaliacao-fisica`, `metodo-arke-academia`, `vm-mentoria`).

**No ar (10/11/2026):** #431 com os três jobs verdes; a migration `20261456010000` aplicada (a inclusão e a alteração da avaliação com `equipe_metodo()`); `assistente-academia` publicado; o deploy de produção da Vercel com sucesso. O merge, a migration e a publicação foram um passo por vez, depois de a checagem automática barrar os três juntos num comando só.

**A tela, na Ponto Alto** (no computador e no celular): a gestora abriu **Editar** no "Treino do zero — Marina"; o editor veio com os 4 exercícios e o título, e o aviso da edição apareceu. Publicada com o título "(ajustado)", o aviso foi "Treino atualizado!", e no banco a versão nova ficou ativa, com os mesmos 4 exercícios, e a anterior, inativa. A versão nova fica como histórico da demonstração. A "Adaptação A — Marina", de 05/10, continua ativa, de antes, quando cada publicação deixava a anterior ativa.

**Sem prova de tela:** a **Nova avaliação** na ficha e os filtros da carteira, que são da Visão Master e pedem a conta da ArkeFit com as duas etapas. A regra da avaliação pela mentoria está provada no banco, acima.

## Lote 3 da reunião com o Jean: relatórios do financeiro, histórico do aluno clicável e o quadro das fases (10/11/2026)

- **Relatórios de gestão do financeiro, em planilha.** O fechamento do contador segue a competência; o gestor pedia outra pergunta. O botão **Relatórios de gestão** gera, para o mês, o resumo (recebido, a receber, em atraso, e o recebido por forma de pagamento), as recebidas pela data do pagamento, o que está a receber, a inadimplência com os dias de atraso (do mais atrasado ao mais recente) e as mensalidades do mês por plano. A montagem é pura (`montarRelatorios`, com teste); dívida é a lista de inclusão do bloqueio (pendente ou atrasado, vencido antes de hoje), e pago é pago ou confirmado. A tela lê as cobranças da competência, as pagas no mês e todas as em aberto, em páginas, sem repetir a que vem de duas consultas.
- **O histórico do aluno com eventos clicáveis** (`20261457010000`). A função do histórico não dizia de que linha vinha cada evento. Agora devolve o `ref_id`, e o atendimento (aberto ou resolvido) abre o chamado inteiro: tipo, prioridade, abertura, prazo, escalada, aviso ao aluno, agendamento, responsável, encerramento, ação e desfecho. O resto da função não mudou (security invoker, cada parte pelo RLS, a saúde com `atende_saude()`); mudar as colunas de saída pede `drop` antes do `create`. O chamado é lido de `tarefas` pelo RLS de quem pede. O detalhe virou um componente só (`DetalheDaTarefa`), o mesmo do histórico da fila, e os nomes das tarefas saíram da tela da fila para `rotulosTarefa.ts`.
- **O quadro das fases do Método**, na carteira do mentor (**Quadro das fases**, ao lado de Lista): uma coluna por fase, com os mesmos filtros. Arrastar o cartão para outra coluna, ou **Mover fase** (para o celular e o teclado), pede a fase e o motivo e chama `mover_fase_jornada`, a mesma função da ficha, que grava quem moveu, quando e o motivo no histórico de fases: a passagem manual vale por cima do avanço automático e fica registrada. Sem biblioteca nova: o arrastar é o do navegador.

**Defeitos no caminho:**
- O primeiro teste do relatório por plano esperava 3 mensalidades do plano Mensal; eram 4, com a cancelada de novembro, e havia a do plano Anual. O código estava certo; o esperado foi corrigido.
- A guarda da paginação não enxergava as consultas montadas por uma função auxiliar e acusou as duas tabelas; as cinco consultas foram escritas por inteiro dentro de `todasAsLinhas`.

**Conferido:**
- **O banco, em transação desfeita:** com a migration, na sessão da gestora da Ponto Alto, os 12 eventos do Pedro vieram com o `ref_id`, e os 10 de atendimento apontam para uma tarefa; a gestora vê os 4 de dor, e a recepção, nenhum (como antes).
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro. `eslint` nos arquivos alterados: sem aviso.
- `npx vitest run` nos arquivos que tocam o que mudou (os relatórios, a carteira, a guarda do histórico do aluno, as guardas de acesso, chaves, estado vazio, paginação, colunas, migrations, datas, acessibilidade, números, pacote inicial e a Central): 118 testes passando, depois da correção da paginação.
- **O defeito plantado:** "a receber" a partir de amanhã, e não de hoje, fez falhar 2 dos 6 testes dos relatórios; desfeito.
- `npm run ajuda:indice` regerou o índice (`financeiro`, `ficha-do-aluno`, `vm-mentoria`).

**No ar (10/11/2026):** #433 com os três jobs verdes; a migration `20261457010000` aplicada (a função devolve o `ref_id`, segue `security invoker` e fechada ao `anon`); `assistente-academia` publicado. Um passo por vez: a migration foi barrada pela checagem automática como deploy em produção e rodou depois da autorização do responsável.

**A tela, na Ponto Alto:**
- **O histórico clicável:** na ficha do Pedro, o evento "Pendência aberta: … barreira de rotina" abriu o chamado com tipo, situação, prioridade, abertura, prazo, escalada, responsável e desfecho.
- **Os relatórios de gestão:** o botão baixou `relatorios-ponto-alto-2026-11.xlsx`, com as abas Resumo, Recebidas, A receber, Inadimplência (53 cobranças vencidas, com os dias de atraso) e Por plano.

**Sem prova de tela:** o quadro das fases, que é da Visão Master e pede a conta da ArkeFit com as duas etapas; ele chama a mesma `mover_fase_jornada` da ficha.

## Lote 4 da reunião com o Jean: a loja da academia (10/11/2026)

Decidido em 10/11: a estrutura para cadastrar e vender produtos, sem nota fiscal por enquanto.

- **O banco** (`20261458010000`). `produtos_loja` (nome, preço, estoque opcional, ativo; sem exclusão, para as vendas não perderem o produto) e `vendas_loja` (só pelas funções). Quem cuida do dinheiro (gestão e recepção, `cuida_do_dinheiro`) cadastra e vende; a equipe vê o catálogo; as duas tabelas têm a regra restritiva das duas etapas.
  - `registrar_venda_loja` confere quem chama, trava a linha do produto (`for update`) para o estoque não vender o que não tem, e grava a venda. A do balcão (dinheiro, PIX, cartão) nasce paga e lança a receita em **Loja (automático)**; a de cobrança nasce pendente e exige o aluno.
  - A cobrança sai pela edge function da cobrança avulsa, de tipo "produto"; `vincular_cobranca_venda_loja` liga as duas, conferindo academia, aluno e tipo. Se a emissão falha, a tela cancela a venda e o estoque volta.
  - `venda_loja_segue_cobranca` (`after insert or update` em `cobrancas_avulsas`): paga no Asaas, a venda fica paga (a receita entra pelo gatilho da avulsa, como já era); cancelada, a venda cancela e devolve o estoque.
  - `cancelar_venda_loja` devolve o estoque e, no balcão, cancela a receita; a de cobrança paga não cancela aqui (o estorno é pelo Asaas).
- **Produto fora da fila da nota de serviço.** `enfileirar_nota_fiscal` não enfileira a avulsa de tipo "produto", da loja ou lançada à mão: mercadoria pede NF-e, e a NFS-e de um produto sairia errada. A conferência é um `if` aninhado, porque a função roda também em mensalidades e pagamentos, que não têm `tipo`, e o plpgsql não garante parar no primeiro lado do `and`.
- **A tela** `/admin/loja` (**Loja** no menu de quem cuida do dinheiro): Vender (produto, quantidade, forma, aluno e o total), Produtos (cadastro e edição) e Vendas do mês (com a fatura da cobrança aberta e o cancelar). Pausada no modo essencial, como as vendas; com o selo do Asaas, porque a venda por cobrança é pagamento. O artigo **Loja: produtos e vendas** entrou na Central, e o da nota fiscal diz que produto fica de fora.

**Defeitos no caminho:**
- A primeira versão da conferência do produto na função da nota usava `and`, e quebraria a nota de toda mensalidade; virou `if` aninhado antes da prova.
- Os tipos das tabelas novas caíram no bloco `graphql_public` do `types.ts`; refeitos no `public`.
- A guarda do prestador dos pagamentos pegou a tela sem o selo do Asaas.

**Conferido:**
- **O banco, em transação desfeita, com as sessões da gestora e do professor da Ponto Alto:** a gestora cadastrou; o balcão de 2 unidades baixou o estoque de 3 para 1 e lançou a receita paga; vender 5 com 1 em estoque e cobrança sem aluno foram recusados; cancelar o balcão devolveu o estoque (3) e cancelou a receita; a venda por cobrança, com a cobrança confirmada e a nota ligada na academia, ficou paga e não pôs nota na fila; o professor não vendeu nem cadastrou (42501). E a mensalidade confirmada continuou indo para a fila da nota (1).
- **O defeito plantado:** sem a trava do estoque na função, vender além do estoque foi recusado pela regra da tabela (`estoque >= 0`, 23514): duas camadas.
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro. `eslint` nos arquivos alterados: sem aviso.
- `npx vitest run` nas 75 guardas e nos testes do menu, do modo essencial, do acesso e da Central: 526 testes, com 1 falha (o selo do prestador), corrigida; a guarda de novo, 8 passando.
- `npm run ajuda:indice` regerou o índice (`loja`, `notas-fiscais`).

**No ar (10/11/2026):** a migration `20261458010000` aplicada antes do merge, para a tela nova já achar as tabelas (6 regras nas duas tabelas; `registrar_venda_loja` fechada ao `anon`; o gatilho sem EXECUTE para a API; a nota sem produto); #435 com os três jobs verdes; `assistente-academia` publicado; o deploy de produção da Vercel com sucesso. A migration esperou a autorização do responsável, depois de a checagem automática barrar como deploy em produção.

**A tela, na Ponto Alto** (no computador e no celular): a gestora cadastrou a "Garrafa ArkeFit 750 ml" (R$ 39,90, 10 em estoque) e vendeu 2 no balcão, em dinheiro; a tela mostrou o total de R$ 79,80, e a venda apareceu paga em Vendas, como Balcão. No banco, o estoque ficou em 8 e a receita de R$ 79,80 entrou paga no financeiro. O produto e a venda ficam como histórico da demonstração. A venda por cobrança não foi feita na tela, porque gera uma cobrança de verdade no Asaas; ela está provada no banco, acima.

## A venda do Método ARKE pela Visão Master (11/11/2026)

Pedido do Jean, decidido no mesmo dia: os dois caminhos. O aluno direto não tem vínculo com academia (treina onde quiser) e fica sem repasse; o aluno com academia segue com o repasse dela. O preço não tem tabela por enquanto: o valor mensal é digitado na venda. Os termos são os mesmos já aplicados (os primeiros alunos devem vir com academia); a nota fiscal no CNPJ da ArkeFit continua pendente, com o cadastro fiscal dela no Asaas.

- **A organização do Método direto** (`20261459010000`). Todo aluno mora numa organização (multitenancy): o direto mora na "ArkeFit — Método online", marcada com `organizations.metodo_direto` (uma só, índice parcial único), sem mensalidade B2B (valor 0) e sem catraca.
- **O repasse.** Nos três lugares que mudam juntos: `repasse_arke()` devolve o valor inteiro quando a organização é a do Método direto; `src/lib/repasse.ts` ganhou `direto` (a exceção de nível não vale nele); e `asaas-create-subscription`, nessa organização, dispensa a carteira e o onboarding da academia e cria a assinatura sem split (`criarOuAdotarAssinatura` só manda o split com carteira e líquido maior que zero). A taxa do Asaas sai da parte da ArkeFit.
- **A adesão pela ArkeFit.** `aderir_metodo_pela_arkefit(organização, CPF, nível)` confere a área Comercial (`acesso_arkefit('comercial')`: o Sócio, ou o nível Comercial com as duas etapas), acha o aluno pelo CPF na organização, recusa a academia sem repasse negociado e o Essencial, e registra a adesão; quem já está no Método volta igual, para a assinatura ser tentada de novo. `organizacoes_para_venda_metodo()` entrega à área Comercial só o nome, o direto e o repasse negociado (ela não lê `organizations` pelo RLS).
- **As funções.** `convidar-membro` aceita a área Comercial cadastrando aluno, com a unidade dita; `asaas-create-subscription` lê o aluno com a service role só para achar a academia e confere quem cobra logo depois (a academia, o Sócio, ou a área Comercial). As duas conferem a sessão verificada e perguntam a área ao banco.
- **A tela:** o cartão **Vender o Método ARKE** na página Comercial da Visão Master: para onde vai o aluno (o Método online ou a academia, com a sem repasse desabilitada), CPF, nível e valor, e os dados de cadastro de quem ainda não está na academia; com o selo do Asaas. Os artigos `vm-comercial` e `metodo-arke-academia` contam.

**Defeitos no caminho:**
- A guarda do CPF pegou a comparação do CPF sem `cpf_sem_mascara` na função nova, e a da verificação pegou as duas funções sem `verificada(claims)` escrito nelas (estava só dentro de `acessoArkefit`). As duas foram corrigidas.
- O roteiro do sandbox da assinatura para no primeiro passo, porque o sandbox não abre mais subconta (403), o esperado desde a decisão de não usar subcontas. O Método direto não precisa de subconta e ganhou roteiro próprio, `npm run sandbox:metodo-direto`.

**Conferido:**
- **O banco, em transação desfeita, com as sessões de um Sócio e do professor da Ponto Alto:** a organização do direto existe e o repasse dela é o valor inteiro (200 de 200); o repasse da parceira não mudou; a parceira sem repasse foi recusada; com o repasse, o Sócio registrou a adesão do Pedro pelo CPF (Integrado, ativo), e de novo voltou igual; CPF de fora e o direto sem o aluno deram "não encontrado"; o Essencial, o professor e o Sócio sem as duas etapas foram recusados.
- **O sandbox do Asaas**, com o código real de `fluxo.ts`: a assinatura do direto nasceu sem split e com os R$ 180 inteiros, e a segunda chamada adotou a mesma.
- **O defeito plantado:** sem o caso direto na conta do app, 1 dos 16 testes do repasse falhou; desfeito.
- `npx tsc --noEmit -p tsconfig.app.json` e o `deno check` das duas funções: sem erro. `eslint` nos arquivos alterados: sem aviso.
- `npx vitest run` nas 75 guardas, no repasse e na Central: 517 testes, com 2 falhas (o CPF e a verificação), corrigidas; as duas guardas de novo, 6 passando.
- **Sem prova de tela:** o cartão é da Visão Master, que pede a conta da ArkeFit com as duas etapas.

**No ar (11/11/2026)**, um passo por vez, com a autorização do responsável: a migration `20261459010000` aplicada antes do merge ("ArkeFit — Método online" ativa, mensalidade 0, repasse de 150 em 150; as funções novas fechadas ao `anon`); #437 com os três jobs verdes (o primeiro CI reprovou no teste da página Comercial, que conferia nenhuma chamada do nível Comercial: o cartão novo entrou simulado nele, como os outros cartões); `asaas-create-subscription`, `convidar-membro` e `assistente-academia` publicados.

**A corrente real, pelas funções publicadas, sem criar nada:** sem sessão, a assinatura deu 401; com a sessão da gestora da Ponto Alto, o aluno inexistente deu 404 e o Pedro, sem adesão, 422 (a gestora passa pela autorização como antes, e a regra do Método segue); no cadastro, o e-mail inválido deu 400. A venda pela Visão Master, que pede a conta da ArkeFit com as duas etapas, fica para a primeira venda de verdade; a sugestão é começar por um aluno da Ponto Alto, que está em homologação e cobra no sandbox.

## Aulas avulsas: o visitante sem cadastro (11/11/2026)

Decidido em 10/11: também para visitante, num sistema simples. A recepção lança a aula avulsa e libera a catraca à mão, sem cadastrar aluno; fica só o registro do acesso.

- **O banco** (`20261462010000`). O registro de acessos ganhou o resultado `liberado_avulso`. `registrar_visitante_avulso(catraca, nome, aula, valor, forma)` confere quem pede (quem cuida do dinheiro, a gestão e a recepção, ou a ArkeFit), com as duas etapas, e a catraca ativa; grava o acesso com o nome do visitante e sem aluno; com valor, lança a receita paga em **Aulas avulsas (automático)** (sem valor, a cortesia, só o acesso). É o caminho do check-in de parceiro: se a catraca aceita ordem pelo ARKE e o Gateway tem sinal, manda a ordem de liberar com a marca `checkin: avulso` (a conclusão não grava um segundo acesso); senão, diz para liberar no botão ou no equipamento.
- **A tela:** o cartão **Visitante avulso** na página de Catracas, para a gestão e a recepção, com o nome, a aula, o valor e a forma, e o acompanhamento da liberação (o mesmo do parceiro). O acesso aparece como **Visitante avulso** na lista, no painel e na Visão Master. O artigo de catracas conta.

**Conferido:**
- **O banco, em transação desfeita, com uma catraca criada na Ponto Alto** (não há catraca ativa em produção): a recepção registrou a "Carla Visitante" (acesso `liberado_avulso`, sem aluno, e a receita paga de R$ 40 por PIX); a cortesia não gerou receita; sem nome, valor sem forma e o professor foram recusados; com o Gateway simulado com sinal, a ordem saiu com a marca `avulso`.
- **O defeito plantado:** sem a trava de quem pode registrar, o professor registrou; desfeito.
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro. `npx vitest run` nas 75 guardas, na Central e nos testes do painel e da catraca: 499 passando e 2 que estouraram o prazo de 10 s com o notebook carregado (`acessosArkefit.guarda`); rodada sozinha, 36 de 36.

## A dor no ar (11/11/2026)

Com a autorização do responsável, um passo por vez: `20261460010000` aplicada; #439 com os três jobs verdes; `mentor-sugerir-resposta` e `assistente-academia` publicados (o CLI do Supabase passou a pedir `--yes` para publicar em modo agente); o deploy da Vercel com sucesso; `20261461010000` aplicada depois do deploy: `registro_treino.observacao` e `alunos.progressao_bloqueada_motivo` saíram, e o bem-estar tem a observação.
## Gamificação: a Pontuação ARKE (11/11/2026)

Decidido em 10/11: pontos pela constância contra a meta do próprio aluno, pelo check-in e pelos desafios cumpridos; ranking da academia só por pontos, nunca por corpo; dor, pedido de ajuda e falta justificada nunca tiram ponto.

- **A conta, num lugar só** (`20261463010000`, `pontos_arke_calcular`, sem EXECUTE para a API): em cada semana (domingo a sábado) que toca o período, os dias distintos com treino (o registro concluído no app ou a presença na catraca e no QR) valem até 20 pontos, na proporção da meta semanal do aluno (o teto é a meta: quem treina 2 com meta de 2 pontua igual a quem treina 5 com meta de 5); cada dia com check-in respondido vale 2, seja qual for a resposta; cada desafio concluído vale os pontos dele. Só soma.
- **Para o app,** `pontos_arke(aluno, de, até)` confere quem pede (o próprio aluno ou a equipe da academia) e limita o período a um ano. O cartão **Seus pontos ARKE no mês** fica no alto de Desafios, com a constância, os check-ins e os desafios.
- **Nas competições,** a métrica nova **Pontuação ARKE** (`competicao_metrica` ganhou `pontos_arke`, e o ranking compara a métrica como texto, porque o valor novo do enum não se usa na mesma transação que o cria).

**Conferido:**
- **O banco, em transação desfeita, num período sem dado (março de 2025), com o Pedro de meta 2:** a semana com 3 dias (o treino e a presença no mesmo dia contam um) deu 20, a de 1 dia deu 10, os 2 check-ins (um deles "com dificuldade") deram 4 e o desafio deu 15: total 49, o esperado. O aluno leu os dele, a gestora também, outro aluno e a conta interna pela API foram recusados (42501).
- **O defeito plantado:** sem o teto da meta, a constância deu 40 em vez de 30; desfeito.
- `npx tsc --noEmit -p tsconfig.app.json`: sem erro. `npx vitest run` nas 75 guardas, na Central e nos testes do app, do painel e do aluno: 557 passando.

**Aulas avulsas e gamificação no ar (11/11/2026)**, com a autorização do responsável, um passo por vez em cada uma: a migration aplicada (`20261462010000`: o resultado novo e a função fechada ao `anon`; `20261463010000`: a métrica `pontos_arke` e a conta interna sem EXECUTE para a API); o merge (#440 e #441, os dois com os três jobs verdes, depois de trazer a `main`: o índice da Central em conflito nos dois, regerado; o registro e os tipos com acréscimos dos dois lados, mantidos, e uma chave que faltou nos tipos, recolocada); `assistente-academia` publicado; o deploy da Vercel com sucesso.

**A tela, na Ponto Alto:** no app do Pedro (celular e computador), o cartão "Seus pontos ARKE no mês" mostra 0, o certo: ele não treinou nem respondeu check-in em novembro (a conta com dados está provada no banco, 49 do esperado). No painel da gestora, o cartão "Visitante avulso" aparece em Catracas; a Ponto Alto não tem catraca ativa, e o cartão diz que o visitante passa pela catraca da academia. O registro e a liberação estão provados no banco, com a catraca criada na transação.

## O engajamento na Visão Master (12/11/2026)

O Jean pediu para acompanhar pela Visão Master o engajamento e a Pontuação ARKE das academias.

- **Os números de cada academia** (`20261464010000`, `get_superadmin_engajamento(de, até)`): os alunos, quantos treinaram, quantos fizeram check-in, os desafios concluídos, os pontos no total e a média de pontos por aluno, que ordena a lista. A função usa a mesma conta das competições e do app (`pontos_arke_calcular`). São números sem nome de aluno, então ficam na **carteira**, como a lista de academias.
- **O ranking dos alunos de uma academia** (`get_superadmin_pontos_alunos`) mostra o nome do aluno, que é dado de aluno, então é **só do Sócio** (`has_role … 'superadmin'`, com as duas etapas).
- **O pausado fica fora da conta**, porque não treina por combinação com a academia; contá-lo derrubaria a média sem motivo. O anonimizado também fica fora. O período vai até um ano, como em `pontos_arke`.
- **A conta roda aluno por aluno.** Com os alunos de hoje isso basta (as cinco academias responderam na hora); com dezenas de milhares, a conta passa a ser em lote ou num resumo diário (`ponytail:` na função).
- A tela [Engajamento](/superadmin/engajamento) fica no menu Operação, com o artigo `vm-engajamento` na Central.

**Conferido:**
- **O banco, em transação desfeita:**
  - o Sócio, com as duas etapas, leu as 5 academias; nos últimos 90 dias, a Ponto Alto ficou em primeiro, com 84,9 pontos por aluno (169 alunos), e o ranking dela trouxe os 169 alunos, com 147 pontos no topo;
  - o período de mais de um ano foi recusado;
  - o ranking foi recusado ao Sócio sem as duas etapas;
  - as duas funções foram recusadas ao aluno (42501).
- **O defeito plantado:** com o ranking marcado como da área carteira, `acessosArkefit.guarda` falhou ("não confere a área carteira"); desfeito.
- **Os testes:** `npx tsc --noEmit -p tsconfig.app.json` sem erro; as 75 guardas, com 492 testes, passando; os testes da Visão Master e da Central, 150 passando. Na rodada completa, que levou 41 minutos com a máquina carregada, 5 testes de tela esgotaram o tempo; a Auditoria, que estava entre eles, passou sozinha.

## Leitura Postural ARKE: triagem de postura por foto (25/11/2026)

A segunda peça da primeira etapa da nossa versão do EcoMQV, depois do Mapeamento ARKE. Especificação em `docs/superpowers/specs/2026-11-25-leitura-postural-design.md`; plano em `docs/superpowers/plans/2026-11-25-leitura-postural.md`. Feito no branch `leitura-postural`, sem nada aplicado em produção.

- **A leitura roda no aparelho.** O MediaPipe Pose Landmarker 1.2.2 (Apache 2.0, o modelo completo em float16, versão 1) é carregado por `import()` só quando a captura começa (`motorPostural.ts`), com o modelo e o WASM servidos de `public/modelos/pose/`, a versão no caminho e cache de 1 ano. O `script-src` ganhou `'wasm-unsafe-eval'`, que o navegador exige para compilar WASM. O SHA-256 do modelo baixado de `storage.googleapis.com/mediapipe-models` é `5134a3aa…11b1`.
- **A regra pura** (`src/lib/leituraPostural.ts`, versão `"1"`): doze medidas das quatro fotos, em graus ou em % do tronco, com a correção de proporção da imagem e os lados sempre pelos pontos anatômicos (de frente o lado esquerdo do aluno aparece à direita da imagem, e de costas, à esquerda). Ponto com visibilidade abaixo de 0,7 deixa a medida "não medida", com o motivo; frente e costas que divergem mais de 3 saem como "conferir". Os textos da equipe e do aluno são modelos, sem IA; a comparação conta até 2 como igual. A checagem de cada foto (uma pessoa, a cabeça e os pés no quadro, a vista certa, os pontos visíveis) e as medidas da silhueta da fase 1b (larguras e profundidades em px e cm, só para calibrar) também estão lá.
- **O banco** (`20261470010000_leitura_postural.sql`, pronta, **não aplicada**): `leituras_posturais` com a leitura e a inclusão de `avaliacoes_fisicas`, sem alteração nem exclusão pela API, e o gatilho que carimba quem e quando, recusa o menor sem a liberação de saúde e as fotos sem autorização; o propósito `fotos_postural` (versão `2026-11-25`, com a linha do hash), gravado só por `consentir_fotos_postural` e `revogar_fotos_postural`; o bucket privado `avaliacao-postural`; e a saída do aluno.
- **As telas:** a aba **Leitura postural** na avaliação física (o protocolo, as quatro fotos, a revisão com os pontos desenhados e o descarte com motivo, a gravação, a comparação com o que piorou para a equipe); o cartão em **Evolução** (os achados na linguagem do aluno, só o que melhorou e o que ficou igual, o rodapé de triagem); a autorização das fotos em **Perfil → Privacidade**; e o arquivo "Baixar os meus dados", que leva as leituras e a autorização.

**Desvios e decisões do plano, com o porquê:**
- **O modelo tem 9,4 MB**, e não 6 MB: é o tamanho do `pose_landmarker_full.task` publicado. Somado ao WASM de 14,6 MB, são cerca de 23 MB na primeira leitura, uma vez por aparelho, e a tela avisa.
- **A 1.2.2 não tem mais o WASM sem SIMD**: vai só `vision_wasm_internal.{js,wasm}`.
- **O pacote manda ao Google, de minuto em minuto, uma contagem de uso** (`odml.pa.googleapis.com`: o nome da tarefa e tempos, sem foto nem ponto). O `connect-src` não libera o Google, então a chamada é recusada pelo navegador; a guarda trava. Pode gerar um relato de CSP no Sentry por sessão de leitura.
- **Rosto pixelado, e não borrado:** o `filter: blur` do canvas não existe no Safari de todos os iPhones; reduzir a região e ampliar sem suavizar funciona em todo navegador.
- **O menor não guarda fotos nesta versão:** a autorização chama `exigir_liberacao_consentimento(aluno, 'fotos_postural')`, e o fluxo do responsável ainda não tem esse propósito. A leitura em si exige a liberação de `saude`. Quando o propósito entrar no fluxo do responsável, a trava já está no lugar.
- **"Pelo termo na hora" ficou para depois:** o aluno autoriza pelo app dele, que ele tem na mão na avaliação. O termo impresso pede o anexo assinado, como o da digital.
- **Retirar a autorização:** o banco retira, desmarca as fotos e devolve os caminhos; o app do aluno apaga os arquivos. A equipe só vê foto com a autorização vigente, então um arquivo que fique por falha de rede não aparece para ninguém além do aluno, e a saída apaga a pasta.
- **Quem fez a leitura** é carimbado pelo gatilho, que roda antes da regra de inclusão: gravar "em nome de outro" grava quem gravou.
- **Divergência frente × costas em %:** o limite de 3 vale nas duas unidades.
- **O aluno do Método:** a leitura segue a regra da avaliação física (o mentor lê e lança, a academia continua lendo e lançando), pela mesma `equipe_metodo()` com as duas etapas.
- **Os tipos novos em `types.ts`** foram escritos à mão no formato do gerado; regenerar depois de aplicar a migration.

**Conferido:**
- **O banco, em transação desfeita** (a migration inteira e os cenários num só pedido, terminando em `raise exception`; a conferência depois mostrou que nem a tabela, nem as funções, nem o bucket ficaram), na Ponto Alto:
  - o professor gravou, e o `feita_em` mandado pelo cliente (2020) virou a hora do banco;
  - fotos sem autorização: recusado (P0001);
  - a recepção leu 0 e não gravou (42501); o aluno leu a dele (1), e outro aluno, 0;
  - a gestora não editou nem apagou (42501 nos dois);
  - o mentor, com as duas etapas, gravou e leu a do aluno do Método (1) e não a de aluno fora do Método (0); sem as duas etapas, leu 0;
  - o aluno com 12 anos sem o aceite do responsável: a leitura recusada (P0001) e a autorização das fotos também;
  - o professor autorizando pelo aluno e o insert direto na autorização: recusados (42501); o aluno autorizou, com a versão `2026-11-25` e o hash `6c5e0caf…` carimbados pelo banco;
  - com a autorização, o professor pôde enviar a foto da leitura dele; caminho torto e outro aluno no caminho, não; a gestora viu a foto e não pôde enviar; a recepção não viu nem apagou;
  - retirar devolveu os 4 caminhos, desmarcou as fotos, e a gestora deixou de ver; o aluno continuou vendo e apagando as dele;
  - `anonimizar_dados_do_aluno` apagou as leituras e retirou a autorização; a função de gatilho e `consentir_fotos_postural` não são alcançáveis por `authenticated` e `anon`, respectivamente.
  - As três `alter policy` de `storage.objects` não rodaram na transação (o usuário do `execute_sql` não é dono da tabela do Storage); o texto delas é o vigente de `20261430010000` com o bucket novo, e `bucketsBanco.guarda` confere o roteiro de reconstrução contra elas.
- **Os defeitos plantados:** a faixa moderada do desnível dos ombros trocada de 4 para 5 derrubou 2 testes da regra; a palavra "problema" num texto do aluno derrubou a guarda do texto; desfeitos.
- **Os testes:** `npx vitest run`: 240 arquivos, 1.973 testes passando (na primeira rodada, 6 falharam: o mapa da Visão Master sem as três chamadas novas da avaliação, o link do artigo fora do formato `ajuda:`, o detector de `cadastroEquipeArkefit.guarda` que esperava a regra de exclusão do Storage terminando no bucket da equipe, e três esgotamentos de tempo da máquina carregada, que passaram sozinhos; corrigidos). `npm run check`: sem erro (tipos, lint com 164 avisos e nenhum erro, `deno check` das funções e a auditoria das dependências de produção sem aviso alto nem crítico).

**Revisão de 26/11/2026 e as correções, no mesmo branch:** a retirada devolve os caminhos de todas as leituras do aluno, e não só das marcadas (se a remoção falhasse, a marca saía e o arquivo ficava para sempre), e o aluno tem "Apagar as fotos que sobraram", que lista a própria pasta, também com a autorização desligada; o aparelho sem SIMD no WebAssembly ouve "use outro aparelho", e não "conecte-se à internet"; consulta que falha não vira "não autorizado" (`ErroAoCarregar` na autorização, e a captura não abre sem a autorização, as avaliações e a liberação); a caixa "guardar as fotos" nasce da autorização carregada; o envio parcial oferece "Reenviar as que falharam" com as fotos ainda na memória, e o diálogo não fecha nem troca de aba durante o envio; a comparação conta o lado ("mudou de lado" para a equipe; o aluno nunca vê "igual" quando trocou de lado); a mensagem do banco passa por `mensagemDoBanco()` (o 42501 do RLS em português) e a liberação de idade e saúde é conferida antes das fotos (`liberacao_leitura_postural`, nova na mesma migration); "Baixar os meus dados" leva a silhueta, os descartados e a avaliação; o botão "Tirar a foto" ganhou o anel de foco. Conferido: em transação desfeita, com as funções novas e só as tabelas de que dependem (sem o Storage), a retirada devolveu 8 caminhos para 2 leituras (uma já desmarcada) e deixou 0 marcadas; a liberação respondeu nulo ao adulto, a mensagem da data ao aluno sem data, e recusou a recepção (42501); nada ficou. Defeito plantado: o filtro `fotos_guardadas` de volta no retorno da retirada derrubou o teste.

**O que falta, nesta ordem, com a autorização do responsável:** aplicar a migration; regenerar `types.ts`; publicar `excluir-aluno`, `anonimizar-aluno`, `encerramento-organizacao` e `assistente-academia`; o deploy; e a prova de tela na Ponto Alto (inclusive o reenvio com a rede cortada no meio e o aparelho sem SIMD), no celular, com fotos reais de uma pessoa da equipe, cada vista tirada duas vezes para medir a repetição (meta: ±2°). Para o Jean: as faixas iniciais, mais medidas na fase 1 (pés e rotação do tronco) e os textos do aluno.

## Mapa ARKE: o questionário de entrada e o Check de Rota (26/11/2026)

A peça 1 da primeira etapa da nossa versão do EcoMQV (a Leitura Postural é a peça 2). Especificação em `docs/superpowers/specs/2026-11-25-mapa-arke-design.md`; plano em `docs/superpowers/plans/2026-11-25-mapa-arke.md`. Feito no branch `mapa-arke`, a partir de `leitura-postural`, sem nada aplicado em produção.

- **O conteúdo e o cálculo** (`src/lib/mapa/`): as 40 perguntas aprovadas pelo Jean, as versões Essencial (10), Padrão (15) e Completo (40), a marca de saúde, os pesos da versão `"1"`, os 6 perfis com os textos aprovados, o caminho e a Primeira Conquista; os 8 Pilares, as faixas, o Índice de Equilíbrio, as prioridades e os 7 pontos para conversar. Regra pura, sem IA; o banco guarda só as respostas (os índices das opções), e o resultado é calculado na leitura.
- **O aceite é o botão "Começar"**: a linha acima do botão, sem tela nem caixa; a prova (a versão `2026-11-25`, o hash do texto com `{academia}`, o navegador e a hora) é carimbada pelo banco na própria linha de `mapas`, no propósito `mapa`, com a linha do hash em `hash_texto_consentimento`.
- **O banco** (três migrations, prontas, **não aplicadas**): `20261471010000_mapa_tipo_tarefa.sql` (o tipo `ajuste_plano`), `20261472010000_mapa_tabelas.sql` (`mapas`, `mapa_respostas`, `mapa_check_rota`, as portas de gravação, a indicação em `leads`, a saída do aluno) e `20261473010000_mapa_ronda.sql` (a fase `check_rota`, `pode_ver_item_ronda` com a fase, a geração, `registrar_check_rota`).
- **A edge function** `mapa-publico` (o link público), com o espelho do conteúdo.
- **As telas:** a Próxima Ação e `/app/mapa` do aluno, "Seu Mapa" em Evolução, a página pública `/mapa/:slug`, o bloco Mapa ARKE na ficha do aluno, "Mapear visitante" e o selo Mapeado no Funil, e a ficha do Check de Rota na Ronda.

**Desvios da especificação, com o porquê:**
- **Nomes das tabelas:** `mapeamentos` → `mapas`, `mapeamento_respostas` → `mapa_respostas` (e `src/lib/mapa/`, `mapa-publico`, `/mapa/:slug`): um nome só, o do produto.
- **`aluno_id` e `lead_id`: "pelo menos um", e não "exatamente um"**: a própria especificação manda manter o `lead_id` quando o lead vira aluno. O lead apagado leva o Mapa só dele; o já ligado a um aluno fica.
- **A ligação do lead ao aluno é pela equipe** (`ligar_mapa_ao_aluno`, "Ligar a este aluno" na ficha): o lead não tem vínculo com o aluno no banco, e casar por telefone erraria. *Superado em 01/12/2026: o Mapa do lead não acompanha a matrícula, e a ligação saiu (ver "Fluxo do aluno: as quatro decisões de 01/12/2026").*
- **"Marcar conversa" pelo retorno da Ronda**, e não por `agendamentos`, que é reserva de turma: a conversa marcada vira um `ronda_contatos` agendado e volta como item no dia para quem marcou.
- **`ajuste_plano` não é tarefa de saúde:** o motivo é neutro ("Check de Rota de 30 dias: ajustar o plano com o aluno"); as notas ficam em `mapa_check_rota`. A recepção vê que a pendência existe, sem o conteúdo. Vai para o professor de referência; "para quem atende saúde, se a prioridade for de saúde" ficou para depois (a tarefa sem professor já fica com a academia).
- **O marco de 21 dias** vai gravado em `mapas.primeiro_check`, para a rotina da Ronda não ler respostas.
- **A escolha do tamanho do Mapa pela academia** (`organizations.mapa_tamanho`, padrão `padrao`) está no banco, sem tela por enquanto.
- **Fora desta entrega**, como manda a especificação: a ficha sugerida, a troca do acolhimento do Método, o painel da base e os links de captação; e, por falta de tempo de máquina, o quadro da prescrição ao montar o treino.

**Conferido (parcial):**
- **O banco, em transação desfeita** (as três migrations e os cenários num pedido só, terminando em `raise exception`; depois, a conferência mostrou que nem as tabelas, nem as funções, nem o valor novo do enum, nem as colunas novas ficaram), na Ponto Alto: o aluno gravou a Padrão e leu as respostas (1), com a versão, o hash e o navegador carimbados (1); pergunta fora do tamanho e formato errado recusados (P0001); a recepção leu a ficha (1) e não as respostas (0), e o insert direto foi recusado (42501); a recepção mapeou um visitante, que entrou na Ronda de hoje (1); o professor leu as respostas (1); o link recusou o menor e gravou o lead com a origem (`Mapa pelo link · instagram`), e `authenticated` não chama a função do link; a gestão ligou o Mapa do lead ao aluno, e apagar o lead deixou o Mapa (1), enquanto o visitante apagado levou o dele (0); com o Mapa de 30 dias atrás, a rotina gerou o Check de Rota para o professor de referência (1) e não o pós-venda (0), e a segunda rodada não duplicou; a recepção não viu o item (0) nem registrou; o professor viu (1), o contato comum foi recusado no item, a nota 11 recusada, e as notas 9 e 10 deram `indicacao`, média 9,5, marco 30; a repetição foi recusada; o professor leu a nota (1), a recepção não (0); a indicação nasceu com o aluno e a relação; a saída apagou as respostas (0), anonimizou a ficha e soltou a indicação. Na primeira rodada, com as funções inteiras da Ronda e da saída, os cenários até a saída rodaram; a saída parou na trava de quem altera a situação do aluno porque a sessão de teste ainda era a do professor (corrigido no roteiro de teste, não no código).
- **O desfecho `ajuste` não rodou na transação desfeita:** o valor novo do enum não pode ser usado na transação em que nasce (55P04). Fica para depois de aplicar a primeira migration.
- **Os defeitos plantados:** o peso da dor moderada (pergunta 23) trocado de 3 para 2 derrubou o teste do espelho e, depois de reforçado, o do cálculo; desfeito.
- **Os testes e o check:** ver o relatório da rodada.

**O que falta, nesta ordem, com a autorização do responsável:** aplicar as três migrations (a de `20261470010000`, da Leitura Postural, antes); regenerar `types.ts`; publicar `mapa-publico`, `excluir-aluno`, `anonimizar-aluno` e `assistente-academia`; o desfecho `ajuste` numa transação desfeita depois do enum aplicado; uma chamada de verdade ao link na academia de homologação, com o lead apagado no fim; e a prova de tela na Ponto Alto, no computador e no celular (o aluno responde a Padrão, a recepção mapeia um visitante, o link público, a ficha do professor, a conversa de 30 dias forçada para hoje).

**Revisão final do Mapa (26/11/2026) e a subida:** a revisão achou três pontos bloqueantes, corrigidos antes de aplicar:
- A academia lia as respostas e as notas do aluno do Método, que são do mentor, como a anamnese. A regra de leitura de `mapa_respostas` e de `mapa_check_rota` ganhou `and not exists (... aluno_no_metodo ...)` no ramo de quem atende a saúde, a ficha passa `veSaude && !doMetodo`, e a `mapaSemSaude.guarda` cobra as duas coisas (o defeito plantado, `exists` no lugar de `not exists`, derrubou a guarda).
- A 24 ("Onde?") era obrigatória para quem respondeu "Não" na 23 e gravava dado de saúde falso. Agora ela some e não vai ao banco (`perguntaVisivel`, `semEscondidas`).
- O Mapa virava a Próxima Ação para quem não consegue responder: o menor sem o aceite do responsável e o aluno sem a data de nascimento. Agora ele só entra com a liberação de saúde `livre`.

Também entraram:
- `ligar_mapa_ao_aluno` só para quem atende a saúde, com `exigir_liberacao_consentimento(_, 'saude')`;
- o balcão confere a faixa pela pergunta 1 no banco;
- a 38 ganhou "Nada disso agora" (com `ignora` na contagem);
- o selo "Mapeado" usa `todasAsLinhas`;
- o retorno da conversa marcada tem texto neutro.

**A subida, autorizada pelo responsável em 26/11** (pediu para pular a prévia):
- **Migrations:** `20261470010000` a `20261473010000` aplicadas em produção, na ordem.
- **Funções publicadas:** `mapa-publico`, `excluir-aluno`, `anonimizar-aluno`, `encerramento-organizacao` e `assistente-academia`.
- **Tipos:** gerados de novo.
- **Histórico:** `supabase/historico/` renovado.

**Conferido:**
- **Em transação desfeita, antes de aplicar:** o balcão recusa a faixa divergente da pergunta 1 e grava a certa; a recepção não liga o Mapa ("Mapa não encontrado") e lê 0 respostas.
- **Depois de aplicar, também em transação desfeita:** a nota baixa no Check de Rota (média 4) deu `ajuste` e abriu a `ajuste_plano` da academia para o professor de referência.
- **O link no ar:** o `mapa-publico` responde e valida (pedido incompleto recusado, campo-isca respondendo `ok`). A gravação pelo link fica para a prova de tela, porque o captcha exige uma pessoa.
- **Verificação:** `npm run check` sem erro (o `deno check` passou nas 64 funções e a auditoria não achou vulnerabilidades).

**O teste em produção (26/11/2026)** encontrou dois ajustes:
- **A avaliação física e a Leitura Postural não abriam no celular.** Só abriam pelo ícone de régua na última coluna da lista de alunos, que no celular fica fora da tela. A ficha do aluno ganhou o botão **Nova avaliação e leitura postural**, visível para quem atende saúde mesmo sem avaliação anterior. O artigo da Central diz o novo caminho.
- **O caminho do Mapa aparecia duas vezes** (no cabeçalho e no resultado). O cabeçalho passa a mostrar o caminho só para quem não vê o resultado, que é a recepção.

Conferido: o link público gravou o lead em produção, com o selo "Mapeado" e a origem; tipos e lint sem erro; os testes dos componentes da equipe passaram (os dois que estouraram o prazo passaram sozinhos).

## Fila de Atendimento por categoria e com filtros (30/11/2026)

A fila em `/admin` ganhou as **categorias** pelo tipo da tarefa (Cobrança, Falta e inércia, Risco e engajamento, Saúde, Atestado, Equipamento, Atendimento, Outros), como abas com a contagem, e os filtros de responsável, prazo (vencida, hoje, esta semana), prioridade, situação e busca pelo nome do aluno.

- A regra mora em `src/lib/filaAtendimento.ts`: o mapa de tipo para categoria é exaustivo (tipo novo no enum quebra o tipo), e a categoria Saúde é a mesma lista de `tarefa_de_saude()` (o teste compara com `TAREFAS_DE_SAUDE`).
- A recepção não recebe as tarefas de saúde pelo RLS; a aba só aparece quando tem tarefa, então ela nem vê a aba.
- O prazo compara a data de Brasília como texto; a semana é a de `semanaBrasilia` (domingo a sábado).
- Os filtros ficam em estado, sem persistir.

Conferido: `filaAtendimento.test.ts` (3 testes, com o prazo das 23h30 de Brasília que já é o dia seguinte em UTC); as guardas de cache, estado vazio, acessibilidade e vínculo passaram.

## Mapa ARKE: o gráfico dos 8 Pilares e o guia de atendimento (30/11/2026)

O resultado do Mapa (`ResultadoMapa.tsx`), na ficha do aluno e no Mapa do lead, ganhou o gráfico de círculo dos 8 Pilares (radar do `recharts`, que já estava no projeto e fica fora do pacote inicial) e o botão **Exportar guia (PDF)**.

- **O nome do gráfico** mora numa constante só, `NOME_GRAFICO_MAPA` (`src/lib/mapa/guia.ts`), com o valor provisório "Roda do Equilíbrio" até o responsável escolher. A tela e o guia leem dali; o artigo da Central tem o nome escrito, e `guia.test.ts` falha se o artigo e a constante divergirem (ou se o nome virar "roda da vida", o do concorrente).
- **O gráfico mostra o equilíbrio** (100 menos o valor do pilar), para a borda ser o "em dia"; as barras continuam com o valor de atenção e a faixa.
- **O guia** é a mesma área imprimível do treino e da Central (`print-area--documento` e `window.print()`): o navegador imprime ou salva em PDF, sem mandar dado de saúde a serviço nenhum. Traz o resultado inteiro e as respostas por bloco (`respostasPorBloco`).
- A recepção continua vendo só a data e o caminho: o botão está dentro do resultado, que só quem atende a saúde recebe.

Conferido: `guia.test.ts` (2), `QuestionarioMapa.test.tsx` (4), e as guardas `mapaSemSaude`, `pacoteInicial` e `acessibilidade` passaram; tipos sem erro.

## Venda do Método à pessoa física pelo link do Mapa (30/11/2026)

O link público do Mapa da organização do Método direto (`/#/mapa/arkefit-metodo-online?origem=...`) passa a criar o lead na frente `pessoa_fisica` do Pipeline da Visão Master (`leads_comerciais`), e não no Funil de uma academia. O lead leva o canal novo `mapa` e o `?origem=` no detalhe.

**Por que pelo slug que já existe:** a página, a edge function `mapa-publico`, o captcha, o freio e o aceite pelo "Começar" ficam iguais. Quem decide é `gravar_mapa_publico`: quando a organização é `metodo_direto`, grava o lead comercial; nas outras, segue como antes.

**Migration `20261478010000_mapa_lead_comercial.sql`:**
- **A origem `mapa`** entra em `leads_comerciais` e, como `site`, não se escolhe nem se troca à mão (`ORIGENS_DO_SERVIDOR`).
- **`mapas.lead_comercial_id`**, com a regra "pelo menos um alvo" ajustada para os três alvos.
- **`gravar_mapa`** ganha `_lead_comercial_id` com padrão nulo. A versão antiga sai, então as chamadas de 12 argumentos seguem iguais.
- **As leituras de `mapas` e `mapa_respostas` foram trocadas inteiras**, mantendo uma regra por operação. O Mapa do lead comercial fica só com `acesso_arkefit('comercial')`, e sai do caminho da academia (`is_org_staff`, `atende_saude`).

**Na tela:**
- **A ficha do lead** no Pipeline ganha o bloco Mapa ARKE, com o mesmo `ResultadoMapa` (gráfico e guia).
- **A aba Pessoa física** ganha "Copiar link do Mapa".
- **A Visão Master** declara `from:mapas` e `from:mapa_respostas` na área Comercial.
- **A Ronda:** o lead novo entra na Ronda da ArkeFit (`lead_novo`) pela rotina que já existe.
- **A guarda `mapaSemSaude`** passa a aceitar só essa coluna nova em `mapas`, que não é resposta.

**Desvios:**
- **O slug fica fixo no app** (`SLUG_MAPA_METODO`), com a marca `ponytail`.
- **Os textos da página pública continuam dizendo "academia"**, como pedido (o aceite fica igual). Está na revisão do fluxo abaixo, item 12.

**Conferido em transação desfeita, com a migration aplicada no mesmo pedido:**
- **O lead pelo link do Método** nasce `pessoa_fisica`, `mapa`, com o detalhe `instagram`, `novo`, sem responsável e com o telefone só com os dígitos.
- **O link da Ponto Alto** segue criando o lead do Funil.
- **A Ronda da ArkeFit** gerou o item `lead_novo`.
- **O Sócio (aal2)** lê 1 Mapa e 1 resposta, e o gestor da Ponto Alto lê 0 e 0.
- **Testes:** `crmComercial.test.ts` e as guardas `mapaSemSaude`, `acessosArkefit`, `rlsSemRegra`, `migrations`, `historicoBanco`, `colunasConsultas`, `estadoVazio`, `chavesDeCache`, `rondaArkefitSemSaude` e `tarefasPorDono` (107 testes) passaram, e os tipos estão sem erro.

**A aplicar:** a migration e o histórico (`supabase/historico/`). Não há função a publicar, porque `mapa-publico` não mudou.

## Fluxo do aluno Free até o acolhimento: revisão de 30/11/2026

Revisão só de leitura do código, sem mudança, para o responsável decidir. Percorri a matrícula (pelo link e pela recepção), a senha, os aceites, os portões do app, a home com a Próxima Ação, o Mapa ARKE e a entrada no acolhimento M.A.P.A.® de quem compra o Método.

### O que a pessoa vê, passo a passo

**A. Matrícula pelo link da academia** (`/#/p/<slug>`, `src/pages/public/PublicMatricula.tsx`)
1. Uma página com o nome da academia pede nome, e-mail, telefone, CPF e data de nascimento, mais a caixa "Li e aceito os Termos de Uso e a Política de Privacidade" e o captcha. Não pede senha, plano nem pagamento.
2. "Confirmar matrícula" chama `matricula-publica`. Ela cria a conta sem senha, o perfil, o vínculo `aluno` e o aluno (plano Free, sem matrícula em plano da academia), e grava o aceite dos dois documentos. Depois manda o e-mail de recuperação do Auth, que leva a `/auth/definir-senha`.
3. A tela diz "Enviamos para o seu e-mail um link para criar a sua senha", com dois links: "Não chegou? Pedir o link de novo" (o primeiro acesso) e "Já criei a senha: entrar". Se a senha não for criada em 7 dias, a conta é apagada.

**B. Cadastro pela recepção** (`src/pages/admin/AdminAlunos.tsx`, `convidar-membro`)
1. A equipe cadastra, com CPF e data de nascimento obrigatórios. A pessoa recebe o e-mail de convite, e a tela oferece também "Enviar Ativação via WhatsApp" (quem envia o link é a pessoa da equipe).
2. A matrícula num plano da academia (a mensalidade) é outro passo, na ficha do aluno (`academia-criar-matricula`).
3. Quem não achou o e-mail usa o QR da recepção, `/#/p/<slug>/primeiro-acesso` (`PrimeiroAcesso.tsx`): digita o e-mail ou o celular e recebe o link de novo.

**C. A senha** (`src/pages/auth/DefinirSenha.tsx`). A tela mostra "Bem-vindo(a) à ArkeFit" e "Validando seu convite...". A pessoa cria a senha nova (com a conferência de senha vazada) e vai para `/app`.

**D. Os portões do app, nesta ordem** (`src/App.tsx`, rota `/app`):
1. o vínculo;
2. o aceite dos documentos (`AceiteDocumentosGate`, tela "Antes de continuar"), quando falta o aceite vigente. O aluno cadastrado pela recepção passa por aqui na primeira entrada;
3. o acolhimento, só para o aluno do Método;
4. o pagamento (`AlunoBillingGate`, tela "Pagamento pendente");
5. a situação (pausado, inadimplente);
6. o encerramento.

**E. A home** (`AlunoDashboard.tsx`, `definirProximaAcao()`) mostra uma Próxima Ação só. A ordem é esta:
1. a mensalidade vencida;
2. a mensagem nova;
3. **"Faça o seu Mapa ARKE"**, para quem não tem Mapa (aos 90 dias, "Refaça");
4. "Sua ficha está sendo preparada", sem treino publicado;
5. "Treino de hoje";
6. o check-in "Como está sendo seguir seu plano?";
7. a água;
8. em dia.

**F. O Mapa ARKE no app** (`AlunoMapa.tsx`):
- o tamanho é o da academia (Padrão, salvo outra escolha);
- a faixa de idade sai da data de nascimento;
- o aceite é o botão "Começar";
- ao enviar, a pessoa vai para Evolução.

O menor só faz o Mapa com a liberação do responsável. Sem ela, o Mapa nem vira Próxima Ação.

**G. Quando compra o Método** (pela academia, ou pela ArkeFit no Vender o Método):
1. Na próxima leitura do `AuthContext`, o portão do acolhimento leva à tela cheia `/app/onboarding` (`Onboarding.tsx`).
2. São 5 etapas de texto livre (objetivo, rotina, sono, estresse, experiência, dores, medicamentos, alimentação), mais o consentimento de saúde.
3. Ao enviar, a anamnese abre a tarefa de acolhimento para o mentor.
4. A home diz "Sua ficha está sendo preparada" até o mentor publicar o treino.

O Mapa do aluno do Método é o Completo, com 40 perguntas.

### O que está confuso, repetido ou quebrado

1. **Duas coisas chamadas "M.A.P.A./Mapa" para o mesmo aluno.**
   - O acolhimento do Método é a fase "M.A.P.A.® — Descobrir" (`src/pages/app/AlunoDashboard.tsx:67`), e o questionário é o "Mapa ARKE" (`src/lib/proximaAcao.ts:160`).
   - O aluno do Método faz os dois.
   - *Sugestão:* chamar o questionário sempre de "Mapa ARKE" e a fase de "Descobrir", ou fazer do Mapa Completo a primeira etapa do acolhimento.
2. **O acolhimento e o Mapa Completo perguntam a mesma coisa.**
   - Sono, estresse, dor, medicamentos, alimentação e o que a pessoa não come estão no onboarding (`src/pages/app/Onboarding.tsx:85`, `:94`, `:105`) e de novo nas perguntas 15 a 32 do Mapa (`src/lib/mapa/conteudo.ts`).
   - *Sugestão:* o onboarding do Método passar a ser o Mapa Completo, mais as perguntas abertas que faltam (objetivo e expectativa), com um consentimento só.
3. **Dois aceites de saúde em sequência.**
   - Um é a caixa do consentimento de saúde no onboarding (`Onboarding.tsx:301`); o outro, a linha acima do "Começar" do Mapa.
   - *Sugestão:* juntar os dois no mesmo momento, se o item 2 for adiante.
4. **Quem compra o Método com um Mapa recente não é chamado a completar.**
   - `mapaPendente()` só devolve "fazer" ou "refazer" (`src/lib/mapa/checkRota.ts:94`).
   - O aluno com o Padrão de menos de 90 dias que passa para o Método nunca vê a Próxima Ação do Completo, embora `AlunoMapa.tsx:52` saiba completar.
   - *Sugestão:* um terceiro estado, "completar", quando o tamanho do último Mapa é menor que o de agora.
5. **O Mapa do interessado não acompanha a pessoa que se matricula.**
   - O Mapa do link fica no lead (`lead_id`), e o app lê só `aluno_id` (`src/components/mapa/consultasMapa.ts:33`).
   - Sem a equipe clicar em "Ligar a este aluno", o aluno refaz o Mapa do zero. A frase "vê só as perguntas que faltam" (`AlunoMapa.tsx:24`) não se cumpre.
   - *Sugestão:* ligar sozinho pelo telefone ou pelo CPF na matrícula, ou mostrar um aviso na ficha.
6. **A matrícula pelo link cria o aluno em dia, sem plano nem mensalidade.**
   - `matricula-publica` insere o aluno sem matrícula em plano (`supabase/functions/matricula-publica/index.ts:280`), e a cobrança depende de a equipe abrir a ficha.
   - *A conferir:* se há tarefa ou aviso para a academia de "matriculado pelo link, sem plano".
   - *Sugestão:* uma tarefa de cobrança, ou a escolha do plano na página pública.
7. **O aluno Free sem treino não gera sinal para a academia.**
   - A home diz "Sua ficha está sendo preparada" (`src/lib/proximaAcao.ts:178`), mas o "sem treino" só existe no console do mentor do Método (`supabase/migrations/20261452010000_dor_e_esforco_so_com_quem_atende_a_saude.sql:393`).
   - *A conferir:* se a Ronda Diária da academia pega o aluno novo sem ficha.
   - *Sugestão:* uma fase "aluno sem treino" na Ronda.
8. **A tela da senha fala da ArkeFit e de "convite" para quem se matriculou sozinho.**
   - A tela mostra "Bem-vindo(a) à ArkeFit" e "Validando seu convite..." (`src/pages/auth/DefinirSenha.tsx:153`, `:166`), depois de uma matrícula feita na página com a marca da academia.
   - *Sugestão:* o nome da academia e "Validando o seu link...".
9. **O aceite dos documentos acontece em momentos diferentes.**
   - Pelo link, o aceite é na matrícula (`matricula-publica/index.ts:310`). Pela recepção, é na primeira entrada (`AceiteDocumentosGate`).
   - Funciona, mas a mesma pessoa vê telas diferentes conforme a porta por onde entrou.
   - *Sugestão:* deixar como está, ou explicar no artigo da Central.
10. **O menor do Método fica preso na tela cheia do acolhimento.**
    - O portão (`src/App.tsx:181`) manda ao onboarding, que espera o aceite do responsável (`Onboarding.tsx:301`). Até lá, o app inteiro fica fechado, inclusive o treino do Free.
    - *Sugestão:* o portão deixar passar quando a liberação de saúde está pendente, com a Próxima Ação "Aguardando o seu responsável".
11. **A ordem dos portões põe o acolhimento antes do pagamento** (`src/App.tsx`, rota `/app`).
    - O aluno do Método com a mensalidade vencida preenche a anamnese inteira antes de ver "Pagamento pendente".
    - *Sugestão:* pôr o portão do pagamento antes do acolhimento.
12. **O texto do link público do Mapa fala sempre de "academia".**
    - As frases são "Dez perguntas rápidas para a academia..." e "Responda na academia, com o seu responsável" (`src/pages/public/MapaPublico.tsx:119`, `:85`).
    - Agora existe o link do Método direto (`arkefit-metodo-online`), e a pessoa física lê "academia" quando quem atende é a ArkeFit.
    - *Sugestão:* "a equipe" no lugar de "a academia".

Nada disso foi corrigido nesta rodada.

## Fluxo do aluno: as quatro decisões de 01/12/2026

O responsável decidiu quatro pontos da revisão de 30/11/2026 (seção acima). Um commit por decisão.

### 1. O Mapa ARKE Completo é o novo M.A.P.A.®

- **O acolhimento do Método é o Mapa Completo** (40 perguntas), no lugar do formulário de texto livre (`src/pages/app/Onboarding.tsx`). Resolve os achados 1, 2 e 3: um Mapa só, nenhuma pergunta repetida e um aceite de saúde só. A caixa do consentimento de saúde fica na tela do "Começar", junto da linha do aceite do Mapa: um momento, um toque.
- **O consentimento continua em `anamnese_acolhimento`**, agora sem as respostas de texto. Por quê: a prova (gatilho `prova_consentimento_saude`), a versão, a reconfirmação (`/app/consentimento`), a retirada e a trava do menor já moram ali, e o termo de saúde já nomeia a mentoria da ArkeFit (o aceite do Mapa fala só da academia). A linha concluída continua sendo o que fecha o portão, então o portão não mudou de regra.
- **Quem tem um Mapa recente menor responde só o que falta** (achado 4): `mapaPendente` ganhou o estado `completar`, com a Próxima Ação "Complete o seu Mapa ARKE". O tamanho que a home pede sai de `tamanhoAlvoDoMapa`: o Completo no Método sem acolhimento; nada para quem já fez o acolhimento (antigo ou novo) ou retirou o consentimento; o da academia no Free. A lógica do Mapa no app saiu para `useMapaParaResponder`, comum à tela do Mapa e ao acolhimento. Se o Mapa foi gravado e o consentimento não (a conexão caiu entre os dois), a volta ao acolhimento pede só a autorização.
- **Quem já fez o acolhimento antigo não refaz nada**: o portão olha a anamnese concluída, e a anamnese antiga continua legível onde era lida (ficha da academia, painel, prescrição, exportação).
- **A ficha do mentor** (Visão Master, aba Acolhimento) mostra o Mapa do aluno (`MapaDoAluno` com as respostas; o RLS de `mapa_respostas` já abria ao mentor do aluno do Método). A anamnese antiga e o resumo do Sentinela aparecem só para quem tem a anamnese de texto.
- **O Sentinela continua congelado, sem mudança de código.** Ele resume a anamnese de texto livre: para quem entrou pelo Mapa, não há o que resumir, e o cartão some da ficha do mentor. Fica para quando o Sentinela for descongelado: resumir o Mapa, ou aposentar o resumo.
- **A retirada do consentimento de saúde apaga também as respostas dos Mapas do aluno** (migration `20261480010000`). A ficha do Mapa (sem saúde) fica, como a linha da anamnese fica com a prova; as conversas do Check de Rota ficam, porque registram o trabalho de quem atende. Autorizar de novo é responder o Mapa outra vez (o gatilho do titular já zera a retirada).
- **A saída do aluno** já apagava as respostas do Mapa e o texto da anamnese (`anonimizar_dados_do_aluno`, `20261472010000`); nada a mudar.
- *Defeito no caminho:* a guarda `consentimentoSaude.guarda` procurava no `App.tsx` a linha `if (consentimentoSaudeRetirado)`, que saiu na decisão 3 (o portão passou à regra pura `destinoDoAcolhimento`). A guarda passou a conferir a regra pura e o que o `App.tsx` entrega a ela; a correção entrou no commit da decisão 1.
- *Fica de fora, para decidir:* a prescrição (treino e dieta) copia `dores_lesoes` da anamnese para o snapshot; para quem entrou pelo Mapa, vai vazio (a dor está nas perguntas 23 e 24 do Mapa, que o mentor vê na ficha). O Free com Mapa e sem anamnese não tem como retirar o aceite do Mapa pelo app, como antes desta rodada. O acolhimento pelo Mapa não guarda rascunho (são toques, não digitação; a 32 é o único texto). A foto `app-acolhimento.jpg` do artigo do Método ainda é a do formulário antigo.

### 2. O Mapa do lead é só isca de venda

- Sai da ficha do aluno o botão **Ligar a este aluno** e a lista de Mapas de leads, e a migration `20261479010000` remove `ligar_mapa_ao_aluno`. O Mapa já ligado antes fica com o aluno.
- Por quê: o Mapa do link e do balcão serve ao Funil e à Ronda; o aluno faz o Mapa dele pelo app, no tamanho da academia. Isso fecha o achado 5 pelo outro lado: a frase "vê só as perguntas que faltam" agora fala do aluno com Mapa recente menor, e não do lead.
- Artigos: Mapa ARKE (painel) e Seu Mapa (app).

### 3. Mensalidade vencida antes de qualquer questionário

- **A ordem dos portões** (achado 11): pagamento, situação e encerramento vêm antes do acolhimento. Com a mensalidade vencida em aberto ainda na tolerância (sem bloqueio), o portão do acolhimento deixa passar e a home mostra a cobrança como Próxima Ação; pago, o acolhimento volta a ser pedido (`destinoDoAcolhimento`, com teste). A guarda `ordemDosPortoes.guarda` trava a ordem.
- **O fim do último ciclo pago** é o vencimento da mensalidade confirmada mais o período do plano dela (mensal 1 mês, trimestral 3, semestral 6, anual 12; sem plano, o mensal, o menor, para não pedir o Mapa na dúvida) (`src/lib/cicloPago.ts`). A volta é a mensalidade confirmada que vence 3 meses ou mais depois do fim do ciclo pago anterior a ela.
- **Quem volta depois de 3 meses ou mais refaz o Mapa** se o Mapa dele é de antes da volta: a Próxima Ação diz "Que bom ter você de volta" (estado `voltar` de `mapaPendente`). Com menos de 3 meses, volta com o Mapa que tinha. O convite dos 90 dias continua como era.
- A consulta da mensalidade em aberto saiu da home para `consultasMensalidade.ts`, a mesma chave para a home e o portão; as confirmadas, com o plano de cada uma, são outra consulta, com outra chave.

### 4. Aluno menor de idade: tudo só com a aprovação do responsável

- **O app inteiro do menor**, Free ou Método, fica na tela "Aguardando a aprovação do seu responsável" (`AlunoMenorGate`) até o responsável aprovar. A tela mostra o que já foi autorizado, o pedido aberto (para quem, quando, até quando) ou o vencido, e deixa pedir de novo pelo mesmo `responsavel-pedido`. O portão vale também para `/app/onboarding` e `/app/consentimento`.
- **Qual aceite libera o app: o de saúde** (`PROPOSITO_QUE_APROVA_O_APP = "saude"`). Por quê: é o mais simples coerente. O app do aluno é feito de dados de saúde (o Mapa, a dor no treino, o acolhimento); um propósito novo `app` pediria texto, versão e hash novos, a constraint e as duas edge functions publicadas de novo, para dizer quase o mesmo. Por isso `propositosParaPedir` passou a pedir a saúde também no Free.
- **A recepção reenvia**: `criar_pedido_responsavel` deixa a gestão e a recepção pedirem a saúde, além da digital e do rosto (migration `20261481010000`); a IA continua só pelo aluno. Na ficha, em Dados, o bloco do responsável diz "O app do aluno está esperando a aprovação do responsável", com o formulário do pedido.
- **Não trava o adulto**: a regra pura `portaoDoMenor` deixa passar o adulto, a idade desconhecida (vale a trava da data, como antes) e a leitura que falhou; só espera enquanto carrega. O aceite do responsável continua liberando o aluno a consentir, e não consentindo por ele.
- *Fica para decidir:* o rótulo do propósito no e-mail e na página do responsável continua "Dados de saúde (anamnese)". Dizer ali que é também a aprovação do app pede um texto novo (e as duas funções publicadas de novo).
- Artigos: Aluno menor de idade (app e painel) e Cadastrar aluno.

### Para aplicar e publicar

- Migrations, na ordem: `20261479010000_mapa_do_lead_nao_acompanha_matricula`, `20261480010000_acolhimento_pelo_mapa_retirada`, `20261481010000_menor_aprovacao_do_app`. Depois, `supabase gen types` (o `types.ts` foi ajustado à mão: sai `ligar_mapa_ao_aluno`) e o histórico (`scripts/migracao/historico.mjs`).
- Função: `assistente-academia` (o índice da Central mudou). Nenhuma outra função mudou.

Conferido: as três migrations rodaram juntas numa transação desfeita (7 comandos aplicados e conferidos; o banco de produção continuou como estava). A corrente do acolhimento pelo Mapa, em transação desfeita, como o aluno: `responder_mapa` Completo, a linha do consentimento com o hash `7917bba2` carimbado e 1 resposta lida; a retirada deixou 0 respostas e 1 ficha, revogado e não concluído; autorizar de novo deixou não revogado e concluído. O pedido da recepção para um menor: antes recusado com 42501; depois aceito com `pedido_pela = academia` e `["saude"]`; `ia_chat` ainda recusado com 42501.

## Fluxo do aluno: as pontas soltas de 01/12/2026

As cinco pendências que a seção acima deixou ("Fica de fora, para decidir"), um commit cada.

### 1. A prescrição lê as dores do Mapa

- O "Lesões / Restrições" do Perfil Rápido da prescrição (treino e dieta) lia só `dores_lesoes` da anamnese, e para quem entrou pelo Mapa mostrava "Nenhuma relatada", que é pior que vazio. Sem o texto da anamnese, agora lê o último Mapa do aluno: as perguntas 23 (dor no dia a dia), 24 (onde), 25 (condição que pede cuidado no treino) e 27 (movimento que não consegue ou evita), sem as respostas de "nenhuma" (regra pura `doresDoMapa`, com teste).
- *Por quê assim:* a leitura mora em `consultasMapa.ts` (`doresDoUltimoMapa`), o único arquivo que lê `mapa_respostas` (`mapaSemSaude.guarda`). Quem lê continua decidido pelo RLS de `mapa_respostas`: quem atende a saúde na academia e, no aluno do Método, só o mentor. Quem prescreve já atende a saúde; para os outros, o RLS devolve vazio. Nada foi gravado: não existe snapshot de `dores_lesoes` (a seção acima falava em cópia, mas o campo só aparece no Perfil Rápido).

### 2. O aluno Free retira o aceite de saúde do Mapa

- O Free que só respondeu o Mapa tem o aceite na ficha do Mapa (`mapas.aceite_*`), sem linha em `anamnese_acolhimento`, e `revogar_consentimento_saude` recusava ("Não há consentimento de saúde para retirar.").
- *Decisão (migration `20261482010000`):* a retirada vale também para quem tem respostas do Mapa e nenhuma anamnese a retirar. Apaga as respostas, como já fazia, e grava a data da retirada na linha da anamnese, criada vazia (sem aceite) quando não existe. Por quê: é onde o app e o banco já leem a retirada. O acolhimento do Método não prende quem retirou, a pergunta de dor do fim do treino e a sugestão de progressão respeitam, e a Privacidade mostra "retirado", sem coluna nova em `mapas` (que a guarda trava) nem regra nova. A linha nasce sem aceite, então os gatilhos do titular, do menor e da prova não agem.
- **Autorizar de novo, no Free, é responder o Mapa outra vez:** `responder_mapa` zera a retirada (só o próprio aluno responde, como o gatilho do titular faz na anamnese). No Método, a retirada zerada sem aceite volta a pedir o termo de saúde no acolhimento.
- A Privacidade olha também o último Mapa com respostas (`situacaoConsentimentoSaude` ganhou o segundo argumento): com respostas e sem aceite da anamnese, "autorizado" na data do Mapa; o aceite antigo da anamnese continua pedindo reconfirmação. O botão "Autorizar de novo" aparece também no Free e leva a Seu Mapa.

### 3. Rascunho do Mapa no app

- `QuestionarioMapa` ganhou `chaveRascunho`, ligado no acolhimento e em Seu Mapa: as respostas ficam no `useRascunho` (sessionStorage) enquanto o aluno responde.
- *Por quê assim:* a seção acima deixou de fora porque são toques, mas o Completo tem 40 perguntas, e uma ligação no meio perdia tudo. O rascunho nunca volta sozinho: depois do "Começar" (o aceite de novo, a cada vez), a tela pergunta se quer continuar de onde parou. Enviar descarta. O balcão e o link público ficam sem rascunho: o aparelho é da academia, e o visitante não volta à mesma sessão.

### 4. A foto do artigo do Método

- A foto `app-acolhimento.jpg` do artigo do Método mostrava o formulário antigo. A nova é a tela de hoje: o consentimento de saúde e o "Começar" do Mapa Completo.
- *Como foi tirada:* `scripts/ajuda/capturar-telas.mjs` abre o app publicado com as contas da Academia Horizonte (`demo.arkefit.com.br`), que foi limpa, e a foto saiu "Nenhuma academia vinculada". Nenhum aluno do Método da Ponto Alto está sem acolhimento (os dois já concluíram), e apagar a anamnese de um deles, mesmo na demonstração, é escrita em produção. Saiu do `vite` local contra produção, com a sessão do aluno do Método da Ponto Alto por magic link e a anamnese e os Mapas dele lidos como vazios só no navegador (interceptados no Playwright; toda escrita nessas tabelas era barrada). Nada foi gravado. O roteiro ficou no scratchpad, fora do repositório: para a próxima foto do acolhimento, ou semear a Horizonte de novo, ou repetir esse caminho.
- O texto do artigo troca a "conversa inicial" pelo Mapa Completo e conta o rascunho. Índice refeito (`npm run ajuda:indice`).

### 5. O rótulo do aceite de saúde para o responsável

- O e-mail ao responsável (`responsavel-pedido`) e as telas que mostram o pedido diziam "Dados de saúde (anamnese)". Agora: **"Uso do app e dados de saúde (Mapa ARKE e anamnese)"**, em `ROTULO_PROPOSITO` do app e da função (o teste confere que são iguais).
- *Só o rótulo:* o termo de saúde que a página do link mostra, a versão e o hash (`TEXTOS_RESPONSAVEL`, `textosConsentimento.test.ts`) não mudam. Dizer no termo que ele também aprova o app pediria texto, versão e hash novos; fica para quando o termo de saúde for revisto.

### Para aplicar e publicar

- Migration: `20261482010000_retirada_saude_do_free`. Depois, o histórico (`scripts/migracao/historico.mjs`). O `types.ts` não muda (as duas funções mantêm a assinatura).
- Funções: `responsavel-pedido` (o rótulo do e-mail mora em `_shared/responsavel.ts`) e `assistente-academia` (o artigo do Método mudou). `responsavel-aceite` importa o mesmo módulo, mas não usa o rótulo: publicar de novo só para manter o código igual ao publicado.

Conferido: a migration `20261482010000` rodou numa transação desfeita, com a corrente como um aluno Free adulto sem anamnese (sessão `authenticated` com as duas etapas): antes do Mapa, a retirada recusada com P0001; `responder_mapa` Essencial deixou 1 resposta; a retirada deixou 0 respostas, 1 linha de anamnese revogada e com aceite nulo; a segunda retirada recusada com P0001; responder de novo zerou a retirada; a terceira retirada, pelo caminho da anamnese, deixou 0 respostas e revogado. O banco de produção continuou como estava. Defeito plantado: trocar a lista de colunas do `insert` da retirada fez `consentimentoSaude.guarda` falhar (1 de 10). `npm run check`: 0 erros (142 avisos de lint, os de antes), 64 funções sem erro de tipo no Deno, 0 vulnerabilidades. Testes: 15 arquivos, 150 testes (`mapaSemSaude`, `consentimentoSaude`, `saidaDoAluno`, `migrations`, `historicoBanco`, `menorDeIdade`, `perfilSimulado`, `textosConsentimento`, `mapa/calculo`, `rascunho`, `estadoVazio`, `acessibilidade`, `linksDoApp`, `emailIdempotente` e os da Central); duas guardas passaram do prazo de 5 s com o `check` rodando junto e passaram sozinhas (10 de 10).

## Mapa ARKE: o relatório para a pessoa e a Leitura Postural do visitante (01/12/2026)

Decisões do responsável de 01/12/2026. O "Exportar guia (PDF)" continua igual: é o guia interno da equipe, com as respostas de saúde. A entrega nova é o documento para a própria pessoa: a isca de venda para o lead e a entrega para o aluno. Um commit por parte.

### 1. Relatório para o aluno (PDF)

- **Onde:** o botão novo fica ao lado do guia, no mesmo `ResultadoMapa`, onde ele aparece para a equipe (ficha do aluno, Mapa do interessado no Funil e lead comercial do Pipeline). Gera pelo navegador (`window.print()`, a mesma área imprimível do guia), sem serviço externo (`RelatorioDoMapa.tsx`).
- **O que leva:** o nome da academia (ou ArkeFit, no lead comercial e na ficha do mentor) e o da pessoa, o Índice de Equilíbrio em destaque, a Roda do Equilíbrio (`GraficoPilares`, que saiu do `ResultadoMapa` para um arquivo próprio e é o mesmo nos três lugares), as 3 prioridades, a Primeira Conquista e o caminho em linguagem simples e, quando houver, a última Leitura Postural.
- **O que não leva:** os perfis de atendimento e os pontos para conversar (o teste confere que nenhum texto de perfil nem de ponto aparece).
- **As respostas da pessoa, no fim, por bloco** (pedido do responsável no mesmo dia: o relatório é dela e fica completo). Os dados são dela, e entregar a ela é o natural; o que é leitura da equipe continua só no guia interno.
- **O Mapa curto (Essencial)** sai só com o Índice e as prioridades: com 10 perguntas, as faixas por pilar saem extremas. *Por quê assim, ao pé da letra:* a Primeira Conquista e o caminho do Essencial saem da pergunta 4, e não das faixas, então poderiam entrar; ficaram de fora porque a decisão diz "só o Índice e as 3 prioridades". Mudar é tirar a condição `!curto` de uma seção.
- **O rodapé** segue "resultado não é promessa": é uma triagem e não um diagnóstico, não substitui avaliação médica e não promete resultado.
- **O visual:** os tokens do tema (`text-primary`, `border-primary`, `text-muted-foreground`), o Índice grande, seções que não quebram na página (`break-inside: avoid`) e a classe `print-area--documento`. Sem cor fixa.

### 2. A Leitura Postural do visitante, no balcão

- **Na tela:** no "Mapear visitante", assim que o Mapa grava, quem atende a saúde ouve "Quer fazer agora a Leitura Postural do visitante?" (a recepção fecha como antes). Depois, o Mapa do interessado no Funil tem o botão **Fazer a Leitura Postural**. A captura é a mesma da avaliação física (`CapturaPostural`, agora com `alunoId` ou `leadId`), sem foto e sem a caixa de guardar fotos.
- **O aceite é o botão**, como no Mapa: a linha fica logo acima de **Começar as fotos** (`consentimentoPosturalLead.ts`), e o visitante toca. O banco carimba a prova na própria linha da leitura (`aceite_versao`, `aceite_sha256`, `aceite_user_agent`, `aceite_em`), no propósito novo `postural_lead`, versão `2026-12-02`, com a linha do hash em `hash_texto_consentimento`. O cliente que manda o aceite forjado tem o valor trocado pelo do banco.
- **O banco** (`20261483010000_leitura_postural_do_lead.sql`, **não aplicada**):
  - `leituras_posturais.aluno_id` vira nulo, entra `lead_id` (`on delete cascade`) e a regra "exatamente um alvo" (`num_nonnulls(aluno_id, lead_id) = 1`);
  - do lead, nunca foto, nem avaliação física, e sempre com o aceite (check);
  - a inclusão é trocada inteira (uma regra por operação): a do aluno como era; a do lead, por quem atende a saúde na academia do lead;
  - a leitura não muda: a regra vigente já abre a linha a `atende_saude(organization_id)`, que é a das respostas do Mapa do lead; a recepção continua lendo 0. A restritiva das duas etapas já existia e vale para o lead;
  - o gatilho `carimbar_leitura_postural` carimba o aceite e recusa o lead sem Mapa de adulto; o EXECUTE dele é revogado de novo.
- **O menor:** o lead não tem data de nascimento; a idade só é conferida na pergunta 1 do Mapa, no banco, e o menor é recusado ali (`mapear_visitante` e o link). Por isso a leitura do lead exige um Mapa do mesmo lead com `faixa_idade` de 1 a 5: sem Mapa, sem leitura.
- **A saída do lead:** apagar o lead apaga as leituras dele (a cascata). Não existe anonimização de lead.
- **As fotos do lead não sobem nem por engano:** a regra do Storage (`leitura_do_caminho_postural`) casa o caminho com `aluno_id`, que no lead é nulo.

### 3. Só o desenho, sempre

- No relatório, a postura é o desenho dos pontos e das linhas (`DesenhoPostural` sem `imagem`), os achados na linguagem do aluno e o aviso "Triagem feita por foto, conferida pelo seu professor. Não substitui avaliação médica ou fisioterapêutica." A consulta pede só `id, feita_em, achados, pontos`.
- **A trava:** `leituraPostural.guarda` ganhou três testes: o relatório não cita o bucket `avaliacao-postural`, o Storage, `useFotosPosturais`, `caminhoDaFoto`, `fotos_guardadas` nem `signedUrl`; todo `<DesenhoPostural>` dele sai sem `imagem`; e os componentes que ele importa também não tocam nas fotos.
- *Por quê sem a silhueta desenhada:* o app redesenha a leitura só pelos `pontos`; a `silhueta` gravada são números de calibração (larguras em px e cm), sem contorno para desenhar.

### 4. No aluno matriculado

- O relatório da ficha busca a última Leitura Postural do aluno. Quem lê continua decidido como antes: o relatório só existe dentro do resultado, que a ficha mostra com `veSaude && !doMetodo`; no aluno do Método, a ficha do mentor (Visão Master) mostra o Mapa e a leitura, que são dele; o RLS de `leituras_posturais` faz o resto. As respostas do Mapa continuam lidas só por `consultasMapa.ts` (`mapaSemSaude.guarda`).

### Para aplicar e publicar

- Migration: `20261483010000_leitura_postural_do_lead`. Depois, `supabase gen types` (o `types.ts` foi ajustado à mão: `lead_id`, `aceite_*`, `aluno_id` nulo, `versao_aceite_postural_lead`) e o histórico (`scripts/migracao/historico.mjs`).
- Função: `assistente-academia` (o índice da Central mudou). Nenhuma outra função mudou.
- Até a migration subir, o relatório do interessado mostra "Não foi possível carregar a leitura postural" (a coluna `lead_id` não existe em produção); o do aluno funciona.

**Defeito no caminho: a impressão saía em branco.** Na prova do relatório, o PDF tirado pelo navegador veio vazio, e o guia interno também. A regra `body:has(.print-area) *` (esconde tudo) tem especificidade maior que `.print-area` (mostra a área), então nada aparecia na folha; e o Dialog do Radix, fixo, com transform e rolagem, cortava o documento numa página. Corrigido em `src/index.css` (a mesma raiz na regra que mostra, e o diálogo com a área imprimível vai para o topo da folha, sem transform nem rolagem), num commit próprio: vale para o guia, o relatório e as outras áreas imprimíveis em diálogo.

**Conferido:**
- **O banco, em transação desfeita** (a migration inteira e os cenários num pedido só, terminando em `raise exception`; a conferência depois mostrou 0 colunas novas, 0 funções novas e `aluno_id` ainda obrigatório), na Ponto Alto: a recepção mapeou o visitante e não gravou a leitura (42501) nem leu (0); o professor gravou e leu (1), com o aceite forjado (`forjada`, 2020) trocado pelo do banco (versão `2026-12-02`, hash `f7abee72…`, navegador `Balcao/1.0`, hora do banco: 1); foto do lead recusada (P0001); lead sem Mapa recusado (P0001); dois alvos recusados (23514); sem alvo e lead de outra academia recusados (42501); alteração recusada (42501); a leitura do aluno continua gravando, com o aceite zerado (1); a gestora leu (1); apagar o lead levou a leitura (0); o gatilho sem EXECUTE para `PUBLIC`, `anon` e `authenticated` (0).
- **A tela**, com o `vite` do branch contra produção e Playwright, como o professor da Ponto Alto, no computador e no celular: o Mapa do interessado mostra os dois botões e o **Fazer a Leitura Postural**; o relatório sai com a Ponto Alto no cabeçalho, o Índice 24, as 3 prioridades (Essencial: sem a Roda e sem a conquista), o desenho da postura e os dois rodapés; o PDF do relatório tem 1 página e o do guia, 2; o protocolo da leitura do visitante mostra a linha do aceite acima de **Começar as fotos**. Toda escrita na API REST era barrada (nenhuma tentada), e a Leitura Postural mostrada foi uma resposta montada no navegador (a Ponto Alto não tem leitura, e a coluna `lead_id` ainda não existe em produção). Nada foi gravado. A captura com fotos reais do visitante fica para depois da migration.
- **Os defeitos plantados:** `imagem={null}` no desenho do relatório derrubou `leituraPostural.guarda` (1 de 18); desfeito.
- **O check:** `npm run check` sem erro (142 avisos de lint, os de antes; 64 funções sem erro de tipo no Deno; 0 vulnerabilidades).
- **Os testes:** 22 arquivos, 158 testes (`RelatorioDoMapa` e `consentimentoPosturalLead`, novos; `QuestionarioMapa`, `consentimentoMapa`, `mapaSemSaude`, `leituraPostural.guarda`, `leituraPostural`, `consentimentoSaude`, `saidaDoAluno`, `migrations`, `historicoBanco`, `estadoVazio`, `acessibilidade`, `pacoteInicial`, `colunasConsultas`, `chavesDeCache`, `rlsSemRegra`, `provaDoConsentimento`, `mapa/guia`, `LeituraPosturalAba`, `LeituraPosturalAluno` e os da Central). Com a máquina carregada, `provaDoConsentimento` passou do prazo de 5 s uma vez e passou sozinho.

### Um relatório só, com o caminho para o Método (01/12/2026, no mesmo PR)

O responsável decidiu que o Mapa tem um PDF só, completo, para ser a isca: o relatório mostra tudo o que a pessoa tem e o que precisa trabalhar, e para alcançar os objetivos ela entra no Método ARKE ("o gostinho de quero mais").

- **Saiu o guia interno em PDF** (`GuiaDoMapa`). O que era só da equipe (os perfis de atendimento e os pontos para conversar) continua na tela, no resultado, e nunca no PDF. O botão virou **Relatório do Mapa (PDF)**.
- **Cada prioridade ganhou o que trabalhar** (`O_QUE_TRABALHAR`, em `src/lib/mapa/relatorio.ts`): uma frase simples por pilar, sem promessa de resultado (o teste barra "garanto", prazo e quilos). Primeira versão, para o Jean revisar.
- **O fecho "Como chegar lá"** (`fechoDoRelatorio`): no lead comercial, o Método ARKE direto; na academia, o Método só se ela o vende de verdade (`metodo_ofertas_academia`, as mesmas condições da cobrança), porque anunciar o Método a quem não pode comprá-lo mandaria a pessoa atrás de algo que não existe. A academia que não vende convida a montar o acompanhamento com a equipe. O aluno que já está no Método (a ficha da Visão Master) não recebe convite. Sem preço: o Método fica fora do site até ter preço fixo.

**Conferido:** os testes do relatório (5) e do fecho (2) passam, inclusive a academia sem oferta, em que o fecho não cita o Método.

## Mapa ARKE: a análise crítica do relatório (Killcritic) (01/12/2026)

O responsável mandou uma análise crítica do Relatório do Mapa e aprovou as mudanças no mesmo dia. Dois commits: a confiança primeiro, depois a narrativa.

### Parte 1. Confiança

- **Uma direção só.** O valor interno de cada pilar continua "quanto mais alto, mais atenção" (`calcularPilares`, sem mudança de regra), mas o público e a equipe passam a ver o **equilíbrio**, de 0 a 100, mais alto é mais em dia, a mesma direção do Índice: `equilibrioDoPilar` (100 menos o valor) em `src/lib/mapa/guia.ts`. A faixa mantém o rótulo: Em dia acima de 75, Atenção de 51 a 75, Prioridade de 26 a 50, Cuidado especial até 25 (`FAIXAS_DO_EQUILIBRIO`, conferida contra `faixaDoValor` pelo teste). A tela da equipe mostra o equilíbrio nas barras e na lista, com a legenda; a Roda já desenhava 100 menos o valor. *Por quê só na apresentação:* mudar a regra mexeria nas prioridades, nos perfis e no Check de Rota, que leem o valor de atenção.
- **Dado ausente não é zero.** A Roda desenhava o pilar sem resposta no centro (valor 0), como se fosse o pior. Agora ele é nulo: o polígono liga os vizinhos (`connectNulls`), o ponto não aparece e o rótulo ganha "sem resposta" embaixo; nas listas, "sem resposta" no lugar do número. No Essencial, mente e vínculos ficam sem resposta.
- **O Índice explicado** (`LINHA_DO_INDICE`): "Média dos 8 pilares da sua rotina (hábitos, não um exame de saúde), calculada a partir das suas respostas. Pilares sem resposta não entram na média. Versão 1 do cálculo." Na tela e na capa do relatório, com `VERSAO_MAPA`.
- **Linguagem sem promessa.** `TEXTO_PERFIL.rotina_intensa.acolher` troca "Mostre que 30 a 45 minutos bem usados resolvem" por "Combine com a pessoa: vamos encontrar uma rotina possível dentro do seu tempo e das suas condições"; o ritmo do mesmo perfil troca "o ganho de disposição vem antes do estético" por "o foco na disposição". `O_QUE_TRABALHAR` foi reescrito como primeiro passo seguro ("Dormir melhor muda tudo" e "ajudam a baixar o estresse" saíram). Os outros perfis e os pontos para conversar não prometiam nada. O espelho `supabase/functions/mapa-publico/conteudo.ts` segue igual. Um teste varre perfis (menos o "evitar", que nomeia a promessa a evitar), pontos, o que trabalhar, o porquê, as frases da capa e o convite atrás de "resolve", "garanto", "muda tudo", prazo e quilos.
- **Datas rotuladas:** "Mapa respondido em …" e "Leitura postural de …", com `formatarDataBR`.

### Parte 2. A narrativa do relatório

Uma ideia por página na impressão (`break-before: page` pela classe `relatorio-pagina`):

1. **Capa** escura com acento dourado, pelos tokens novos `--capa`, `--capa-foreground`, `--capa-suave` e `--capa-destaque` (iguais nos dois temas, para imprimir igual; o contraste entra em `acessibilidade.guarda`) e `print-color-adjust: exact`: "MAPA ARKE", "Sua rotina. Seu momento. Seu próximo passo.", o nome, a academia, a data, o Índice grande com a linha que o explica, "Seu objetivo:" e "Sua primeira conquista:" e a frase do primeiro perfil (`FRASE_DO_PERFIL` em `relatorio.ts`), sem nome de perfil; sem perfil, uma frase geral.
2. **A Roda e as 3 prioridades**, cada uma com o porquê (o equilíbrio do pilar e `POR_QUE_IMPORTA`) e o primeiro passo seguro (`O_QUE_TRABALHAR`).
3. **As medidas**, só para o aluno com avaliação física: as duas últimas de `avaliacoes_fisicas` (`peso_kg`, `perim_cintura`, `data_avaliacao`), pelo RLS de quem pede, com `<ErroAoCarregar>`. Cartões com unidade e data, `decimal()`, e a diferença só com duas medições (`medidasDoRelatorio`). Sem avaliação, ou sem peso nem cintura, a seção some; o lead nem pergunta. Nada estimado. *Por quê sem cor na diferença:* subir ou descer de peso não é bom nem ruim por si; o relatório não rotula a pessoa.
4. **A postura**: o desenho, como antes, com "Registramos só os pontos do corpo, sem guardar fotos."
5. **O plano de 30, 60 e 90 dias** (`planoDeEvolucao`): metas de processo nas conversas do Check de Rota. A primeira respeita o `primeiroCheck` (21 ou 30) e fala da constância combinada, da rotina de sono e de alimentação quando são prioridade, e das prioridades; aos 60, o ajuste do plano; aos 90, o Mapa de novo. Sem perda de peso nem correção postural.
6. **O convite para a sessão estratégica** (`fechoDoRelatorio`, texto do responsável): a academia que vende o Método cita o Método ARKE; a que não vende, o acompanhamento com a equipe (o texto não cita o Método); o lead comercial, o Método direto da ArkeFit; quem já está no Método não recebe.
7. **O anexo** com as respostas, por bloco.
8. **O rodapé de toda página**: a data de emissão, a versão do cálculo e a triagem, nas margens da folha (`@page` com `@bottom-left` e `@bottom-right`, "1 de 6"), num `<style>` do próprio relatório, que só existe com ele aberto. *Por quê assim:* um rodapé `position: fixed` cobriria o texto do fim de cada página; as caixas de margem do `@page` ficam fora do conteúdo (Chrome 131 ou mais novo; num navegador sem elas, o rodapé final continua no fim do documento).

O Essencial continua sem a Roda e agora também sem o número por pilar (só o porquê em texto); ganhou capa, plano e convite. A capa do Essencial leva o objetivo e a conquista, que vêm da pergunta 4 e não das faixas.

**Defeitos no caminho:**
- *A folha encolhia no Funil.* Com o diálogo aberto sobre o quadro do Funil, largo e só escondido (`visibility: hidden`) na impressão, o Chrome reduzia a página inteira para caber a largura dele. Corrigido em `src/index.css`: com a área imprimível num diálogo (que o Radix põe fora do `#root`), o `#root` sai da impressão.
- *O relatório transbordava no celular.* A Roda tem largura fixa, e o diálogo (um grid) crescia até ela. O `article` ganhou `min-w-0` e o SVG da Roda encolhe (`max-w-full`, `h-auto`).
- *O rótulo "Corpo sem dor" saía cortado* na borda da Roda: a área do gráfico passou de 340 para 400 px.
- O commit da Parte 1 saiu primeiro com um erro de tipo no rótulo da Roda (`textAnchor`), corrigido no mesmo commit antes do da Parte 2.

### Para aplicar e publicar

- Nenhuma migration.
- Funções: `mapa-publico` (o espelho do conteúdo mudou) e `assistente-academia` (os artigos Mapa ARKE, Comercial e Leitura Postural mudaram; índice refeito com `npm run ajuda:indice`).

**Conferido:**
- **A impressão**, com o `vite` do branch contra produção e Playwright, como o professor da Ponto Alto: o relatório da Marina (aluna) saiu em A4 com **6 páginas** (capa, Roda e prioridades, medidas e postura, plano e convite, anexo em duas), com o peso 57,9 kg e "−2,1 kg desde 07/07/2026" das duas avaliações reais dela e o rodapé "1 de 6" em todas; o do interessado (Essencial) saiu com **5 páginas**, sem a Roda e sem medidas. A tela da equipe mostrou "sem resposta" para mente e vínculos na Roda e nas barras do Essencial. No celular (390 px), o relatório sem transbordar. Toda escrita na API REST era barrada (só leituras por RPC foram barradas além delas; nenhuma escrita tentada); o Mapa da Marina (Padrão) foi mostrado como Completo, com 40 respostas montadas só no navegador, e a Leitura Postural das duas pessoas também foi montada no navegador (a Ponto Alto não tem leitura, e a coluna `lead_id` ainda não existe em produção). Nada foi gravado. PDFs e prints no scratchpad da sessão.
- **Defeito plantado:** `equilibrioDoPilar` devolvendo 0 para o ausente derrubou 3 testes (`GraficoPilares` e dois de `guia`); desfeito.
- **O check:** `npm run check` sem erro (142 avisos de lint, os de antes; 64 funções sem erro de tipo no Deno; 0 vulnerabilidades).
- **Os testes:** 19 arquivos, 163 testes (`RelatorioDoMapa` com 8, `GraficoPilares` novo, `mapa/relatorio` com 7, `mapa/guia` com 5, `calculo`, `checkRota`, `espelho`, `QuestionarioMapa`, e as guardas `acessibilidade`, `leituraPostural`, `mapaSemSaude`, `estadoVazio`, `chavesDeCache`, `colunasConsultas`, `numeros`, `dataBrasilia`, `pacoteInicial` e os da Central).

## Mapa ARKE: a autoleitura postural no link público e a prévia na hora (01/12/2026)

Decisões do responsável de 01/12/2026. Vale para o link da academia (`/#/mapa/<slug>`), o do Método direto (`arkefit-metodo-online`, a mesma página) e o do dia de avaliações (`?dia=`). Um commit por parte.

### 1. O fluxo da pessoa

- **Depois de enviar as perguntas**, o convite opcional: "Quer completar com a leitura da sua postura? Leva 2 minutos, pelo seu celular. As fotos não saem do seu aparelho: guardamos só os pontos do corpo." **Fazer agora** abre a leitura; **Agora não** vai para a prévia. Sem o token (veja abaixo), a página vai direto para a prévia.
- **O aceite pelo botão**, o mesmo do visitante do balcão (`postural_lead@2026-12-02`): a linha fica logo acima de **Começar as fotos**, com o nome da academia, ou "ArkeFit" no Método direto e no dia (`quemRetorna`). *Por quê a mesma versão:* o texto ("leia a sua postura por foto neste aparelho e guarde só os pontos do corpo e as medidas, sem nenhuma foto") serve palavra por palavra à autoleitura; texto igual, hash igual, sem versão nova. O banco carimba a prova pelo gatilho que já existe; o navegador da pessoa vem da edge function (pela service role, o cabeçalho seria o da função).
- **As 4 fotos** com o protocolo, a checagem e o motivo de refazer que já existem (`checarFoto`, agora por `lerFotoDaVista` em `src/components/postural/lerFoto.ts`). Cada vista tem **Timer de 10 s** (câmera ao vivo pelo `getUserMedia`, `CameraComTimer.tsx`, com a câmera frontal por padrão para quem está sozinho e o botão de trocar) e **Câmera** (o `<input capture>`, para quem tem alguém da equipe tirando as fotos). *Por quê as duas:* o `<input capture>` abre o app de câmera do aparelho, onde a página não controla timer; a câmera ao vivo é o único jeito de dar os 10 segundos. O `Permissions-Policy` já libera `camera=(self)`. Sem `getUserMedia`, só aparece a câmera do aparelho.
- **O leitor** é o MediaPipe que já existe, com o modelo do nosso domínio, carregado só depois do aceite. Aparelho sem WASM com SIMD ouve que pode seguir sem a leitura.
- **A prévia na hora** (`PreviaDoMapa.tsx`), calculada no aparelho das respostas que a pessoa acabou de dar: o Índice de Equilíbrio, a Roda (`GraficoPilares`) e, com a leitura, o desenho dos pontos das 4 vistas (sem foto por baixo), os achados no texto do aluno (o mesmo texto dos dois perfis aparece uma vez) e o aviso de triagem (`AVISO_AUTOLEITURA`: "a equipe confere com você na conversa de retorno"). Embaixo: "O seu relatório completo, com as prioridades e o plano, chega pela equipe da <academia ou ArkeFit> na conversa de retorno." Sem PDF; a página pública não lê tabela.
- A leitura e a prévia são preguiçosas (`paginaPreguicosa`): o MediaPipe e a Roda não entram com a página.

### 2. O token de uso único (`20261490010000_autoleitura_postural_do_mapa.sql`, **não aplicada**)

- `mapa_leitura_tokens`: o SHA-256 do token (32 bytes aleatórios do `gen_random_bytes`), o Mapa (`unique`: um token por Mapa, para sempre), a organização, `expira_em` (30 minutos) e `usado_em`. RLS ligado sem regra (só do servidor, em `rlsSemRegra.guarda`).
- `emitir_token_leitura_do_mapa(_mapa_id)`: só o Mapa do link (`origem = 'link'`), sem aluno, de exatamente um lead (`lead_id` ou `lead_comercial_id`), de adulto (`faixa_idade` de 1 a 5), gravado há menos de 5 minutos. A edge function chama logo depois de `gravar_mapa_publico` ou `gravar_mapa_publico_do_dia`, com o `mapa_id` que a gravação devolve, e o token volta ao navegador. Se a emissão falhar, o Mapa já está gravado e a pessoa vê a prévia sem o convite.
- `gravar_leitura_postural_do_mapa(_token, ...)`: trava a linha do token (`for update`), recusa vencido, usado ou inventado (P0002, 410), marca o uso e grava a leitura no lead daquele Mapa (`lead_id` na academia; `lead_comercial_id` no Método direto e no dia), com `fotos_guardadas = false`, `descartados = []`, sem observação. Defesa em profundidade: recusa a chave de achado fora de `CHAVES_MEDIDA`, vista fora das 4 e qualquer `data:image`, `base64` ou chave `foto`/`imagem`. O id do lead nunca vem do navegador.
- `leituras_posturais.feita_por` passa a aceitar nulo, só na autoleitura (`feita_por is not null or (aluno_id is null and aceite_em is not null)`); a do aluno continua exigindo o autor.
- As duas funções nascem sem EXECUTE para `public`, `anon` e `authenticated`, só para a `service_role`. Nenhuma função de gatilho nova.
- **O menor:** o Mapa dele é recusado no link (pergunta 1, no app, na edge function e no banco); a emissão exige o Mapa de adulto; o gatilho `carimbar_leitura_postural` confere de novo o Mapa de adulto do mesmo lead. Não há caminho.

### 3. A edge function `mapa-publico`

- A gravação do Mapa devolve `{ ok, leitura_token }`.
- A ação nova `acao: "leitura"` (`gravarLeitura`): a conferência (`leitura.ts`, sem Deno), o freio (5 por hora por IP, com o hash, e 5 por hora por token), o captcha (o widget é montado de novo na etapa do envio, porque o token do Turnstile é de uso único) e a função do banco. O 410 diz "O prazo para a leitura terminou"; o P0001 vai à tela pelo código na mesma linha.
- **A regra decide os achados:** `supabase/functions/mapa-publico/leituraPostural.ts` é o espelho byte a byte de `src/lib/leituraPostural.ts` (o padrão do `conteudo.ts`, conferido em `mapa/autoleitura.test.ts`). A função recalcula as 12 medidas e os achados dos pontos recebidos e recusa se os achados da tela (chave, faixa e lado) não forem os da regra; grava os recalculados. *Por quê recalcular e não só conferir a lista:* um achado com chave válida e faixa inventada passaria numa lista. Para o recálculo bater, o aparelho mede a partir dos mesmos pontos arredondados que envia (`pontosParaGuardar`, que saiu da `CapturaPostural` para a regra pura).
- Do navegador vêm só `versao_regra`, `pontos` (as 4 vistas, 33 pontos com x, y e a visibilidade, sem a profundidade), `achados` e `silhueta` (números). Campo fora dessa lista, foto em qualquer lugar ou pedido acima de 150 mil caracteres: "A leitura não leva foto".
- *Teto conhecido:* o freio de 5 por hora por IP vale para o Mapa e para a leitura. No dia de avaliações, com todo mundo no Wi-Fi da parceira, a sexta pessoa da hora recebe "Muitas tentativas". Era assim antes para o Mapa; fica como pendência (subir o limite com o `?dia=` ou frear por dia).

### 4. A equipe: a dupla conferência e o relatório

- **Academia (Funil e Mapear visitante):** o Mapa do lead agora lista as leituras dele (`LeiturasDoLead`, para quem atende a saúde), com o **Concordo** / **Não concordo** de cada achado (`LeituraGravadaEquipe`). Antes, a leitura do lead só aparecia dentro do relatório.
- **ArkeFit (Pipeline):** `LeituraPosturalDoLead` já listava as leituras do lead comercial com a conferência; a autoleitura aparece ali.
- **O banco já cobria:** `pode_conferir_leitura_postural` abre o lead da academia a quem atende a saúde e o lead comercial à área Comercial; a regra de leitura de `leituras_posturais` é a mesma. Nada mudou no RLS.
- **O selo** "Feita pela própria pessoa, pelo link do Mapa" (`feita_por` nulo; a coluna entrou em `COLUNAS_LEITURA_GRAVADA`).
- **O Relatório do Mapa:** `alvoLeitura` ganhou `lead_comercial_id`, e o Mapa do lead comercial passa a mandá-lo (antes, o relatório do Pipeline saía sem postura). O do lead da academia já lia a última leitura do `lead_id`, que agora pode ser a feita pela pessoa.

### 5. Central de Ajuda

Os artigos Mapa ARKE (o link público), Leitura postural (a autoleitura), Comercial (o Pipeline) e Academias parceiras (o dia de avaliações) mudaram; índice refeito com `npm run ajuda:indice`.

**Defeitos no caminho:**
- *O campo de arquivo escondido alargava a página no celular* (de 390 para 599 px): o `Input` do shadcn traz `w-full`, que vence o `sr-only`. Na autoleitura entrou o `<input>` nativo, numa célula `relative`. A `CapturaPostural` tem o mesmo padrão, mas dentro do diálogo, que corta a sobra.
- *A Roda da prévia cortava o título e os rótulos* no celular (o `RadarChart` tem 400 px fixos e estava centrado num `flex`): a caixa encolhe o `recharts-wrapper`.
- *O mesmo texto aparecia duas vezes* quando os dois perfis davam o mesmo achado ("Sua cabeça fica um pouco à frente..."): a prévia mostra cada texto uma vez.

### Para aplicar e publicar

- Migration: `20261490010000_autoleitura_postural_do_mapa.sql`.
- Funções: `mapa-publico` (a ação da leitura, o token e o espelho da regra) e `assistente-academia` (os artigos).
- A ordem: a migration antes da função (a função chama `emitir_token_leitura_do_mapa`; sem ela, a emissão falha, o Mapa grava e a pessoa vê só a prévia).

**Conferido:**
- **O banco**, em transação desfeita contra produção: token de 64 caracteres com o hash guardado e o prazo entre 29 e 31 minutos; a segunda emissão para o mesmo Mapa recusada; achado `inventado` recusado; a leitura com `"foto": "data:image..."` recusada; a leitura gravada com o `lead_id` do lead da Ponto Alto, `feita_por` nulo, `aceite_versao = 2026-12-02`, o navegador `UA-teste` vindo do parâmetro e `fotos_guardadas = false`; a segunda leitura com o mesmo token recusada; o token vencido (1 segundo) recusado; o Método direto gravou em `lead_comercial_id`, na organização do Método direto; o Mapa de 10 minutos atrás não ganha token; o token inventado recusado; EXECUTE só para a `service_role` (`authenticated` e `anon`, não; `authenticated` não lê a tabela do token); a leitura de aluno sem autor recusada pelo check. O dia de avaliações (uma parceira e um dia montados na transação): a leitura no `lead_comercial_id` do lead do dia, fora da organização da parceira.
- **A tela**, com o `vite` do branch contra produção e Playwright, sem gravar nada (a edge function interceptada; toda outra escrita barrada: 0 barradas, 0 erros de página): Ponto Alto no celular (390 px) e no computador, e o Método direto no celular. O convite, o aceite com a linha acima do botão, as 4 vistas, o envio e a prévia, sem rolagem lateral nas três. As 3 leituras capturadas na saída da página passaram no `validarLeituraDoMapa` real (12 medidas recalculadas, os mesmos achados) e não levavam foto. *O leitor:* o MediaPipe de verdade carregou no Chromium automatizado (o modelo do nosso domínio) e leu a imagem de teste; como não há foto de corpo inteiro no repositório (e a geração de imagem estava sem cota), a checagem respondeu "Ninguém apareceu na foto. Enquadre o corpo inteiro e tire de novo.". As 4 fotos da prova completa usaram uma **leitura montada**: o módulo do MediaPipe trocado na rede por um que devolve os esqueletos sintéticos do teste; a checagem, a regra, o envio e a prévia são o código real. A câmera ao vivo com o timer não foi provada no navegador automatizado (não há câmera); falta ver num celular de verdade.
- **Defeito plantado:** tirar a comparação dos achados em `leitura.ts` derrubou o teste "recusa achado que a regra não dá, achado a menos e faixa trocada"; desfeito.
- **O check:** `npm run check` sem erro (tipos; lint com 0 erros e 143 avisos, um a mais que antes, o `react-refresh` do `CameraComTimer`; 65 funções sem erro de tipo no Deno; 0 vulnerabilidades no app e no Gateway).
- **A suíte inteira** (`npx vitest run`, com um worker só: a máquina tem 4 GB e os workers em paralelo trocavam memória): 270 arquivos, 2.183 testes. Dois falharam e foram corrigidos e rodados de novo: `ajuda/catalogo` (o artigo Comercial, da Visão Master, ligava para o artigo Leitura postural, que é da academia; o link saiu) e `repasseParceira.guarda` (lia as migrations sem normalizar a quebra de linha e falhava em checkout com CRLF, no Windows; agora normaliza). Os testes novos: `mapa/autoleitura.test.ts` (8), `PreviaDoMapa.test.tsx` (4) e `autoleituraPostural.guarda.test.ts` (12).

## Ajustes de uso de 07/12/2026: app do aluno do Método, ficha em tela própria, rotas e site (08/12/2026)

**Por quê.** O responsável usou o sistema e anotou o que faltava. Daí saíram as prioridades: o cadastro do Método pelo link sem mentor (resolvido à parte, em `metodo-arke.md`, "O mentor é atribuído sozinho"), o app do aluno do Método, as abas laterais e as rotas. O site ficou por último.

- **App do aluno do Método.**
  - O botão de ativar os avisos fica visível (`CartaoDosAvisos`, `InterruptorDeAvisos`).
  - O relatório do Mapa fica disponível desde o primeiro acesso (`temRelatorioDoMapaNoApp`).
  - A autoleitura postural entra no acolhimento e em "Seu Mapa". A gravação é pela RPC `gravar_autoleitura_do_aluno` (`20261497010000`): o aluno vem do `auth.uid()`, com o Método ativo; a sessão simulada é recusada; as conferências são as da pré-consulta (sem foto, versão da regra, chaves e formato dos pontos).
- **A ficha do aluno vira tela própria** em `/admin/alunos/:alunoId`, com o botão Voltar. As outras 12 abas laterais ficam para as próximas rodadas.
- **Rotas e destinos.** `rotasDestinos.guarda` confere cada destino (menu, botões, Próxima Ação, push e e-mail) contra as rotas que existem e contra o acesso do perfil. A guarda achou um defeito: os botões Prescrever da fila apareciam para todos os papéis. Agora só aparecem para quem pode prescrever (`podePrescrever`).
- **Site.** A página passa a dizer o que o ArkeFit é além da gestão: o selo e o título viram "Metodologia, equipe e tecnologia para academias". Entra a seção "Por que ArkeFit", com três pilares (metodologia, equipe e tecnologia) e oito recursos que vão além da gestão: Mapa, leitura postural, Ronda diária, mentoria com agenda, dieta do PDF, Central com assistente, academia parceira e saúde com acesso restrito. Entra também a pergunta "É só mais um sistema de gestão?". A estimativa da composição corporal ficou fora, porque o interruptor dela segue desligado até a calibração.

**Conferido:** a migration `20261497010000` aplicada em produção, com o histórico renovado (última versão `20261497010000`). Os tipos gerados não mudaram. O índice da Central já estava em dia, e `assistente-academia` foi publicado. Na suíte, 285 arquivos e 2.304 testes antes do site; depois do site, `tsc` limpo e as guardas de rotas, acessibilidade e números com 76 testes verdes.

## Minha Carteira do professor e as abas laterais viram tela (08/12/2026)

**Por quê.** Saíram do mapa EcoMQV × ArkeFit e do roteiro de 08/12, entre os itens sem custo e sem conteúdo novo. A peça 3 do mapa é o "quem precisa de mim hoje, e o que falar". O ajuste de uso de 07/12 pediu que as informações abertas em aba lateral virassem tela com Voltar.

- **Minha Carteira** (`/admin/carteira`; regra pura em `src/lib/carteiraProfessor.ts`).
  - **O que mostra:** os alunos de referência do professor, quem mais pede atenção primeiro.
  - **Os alertas:** dor relatada, sem treino ativo, ficha vencida, ficha com mais de 90 dias, 7 ou mais dias sem treinar, Check de Rota pendente e tarefas atrasadas.
  - **Perfil do Mapa:** quando há Mapa, o cartão mostra o perfil e, para quem pede atenção, o "Como atender".
  - **Quem vê:** o professor vê a própria carteira; a gestão escolhe o professor. O aluno do Método fica de fora, porque o treino dele é do mentor.
  - **Leitura:** pelo RLS de quem pede, sem migration. As respostas do Mapa vêm por `respostasDosMapas` em `consultasMapa.ts`, o único arquivo que lê `mapa_respostas` (`mapaSemSaude.guarda`).
- **Abas laterais em tela inteira.** `ui/tela-cheia` tem os mesmos nomes de `ui/sheet`, então cada tela trocou só o import. Por baixo, é o mesmo diálogo do Radix, com foco preso e Esc. O botão Voltar fica no alto, e o voltar do navegador ou do celular fecha a tela em vez de sair da página.
  - **Convertidas:** o perfil do funcionário, a ficha da academia na Visão Master, o profissional autônomo, as fichas da Ronda (academia e ArkeFit), o formulário do lead e o cadastro da equipe ArkeFit.
  - **Ficam como aba lateral:** os menus do celular e os seletores dentro da prescrição e do acervo, que são parte do editor.
- **Defeitos no caminho:**
  - A guarda do Mapa recusou a leitura de `mapa_respostas` direto na tela da Carteira. A leitura foi para `consultasMapa.ts`.
  - A busca do assistente passou a mandar "a catraca está sem sinal" para o artigo novo, que falava em "sinais". No artigo, a palavra virou "alertas".

**Conferido:**
- **A regra:** `carteiraProfessor.test.ts`, com 7 testes (limites de 90 e de 7 dias, ficha vencida sem repetir alerta, ordem e empate).
- **O check:** `npm run check` com 0 erros e 0 vulnerabilidades.
- **As guardas:** acessoPainel, rotasDestinos, mapaSemSaude e o assistente passaram.
- **Os testes de componentes do painel e da Visão Master:** 116 de 121 passaram na rodada em paralelo. Os 5 restantes (notas fiscais, etapa de recebimentos e operação global) passaram rodados sozinhos, com 19 de 19; tinham caído por tempo, com a máquina carregada.

## Treino sugerido do aluno novo e o hábito da semana (08/12/2026)

O conteúdo foi aprovado pelo Jean sem mudança, pelo PDF "Treino sugerido e hábitos". O aluno sem treino termina o Mapa e já recebe um treino de adaptação. Isso vale no Free e no Método.

**O treino sugerido**
- **Por regra, sem IA.** Tudo o que o Jean aprovou é fixo: a lista de 18 exercícios com as alternativas, as faixas, a divisão pelos dias (pergunta 12), a quantidade pelo tempo (pergunta 13) e as trocas pela região da dor (perguntas 23 e 24). Por isso a montagem é uma função pura (`publicar-treino-boas-vindas/fluxo.ts`). Com uma regra, a IA não tem como sair da lista, e não há Bedrock, propósito novo de consentimento nem avaliação de modelo. Superado o "montado pela IA" do PDF; o resultado para o aluno é o mesmo.
- **As faixas:**
  - 2 séries de 12 a 15, com 3 a 4 repetições sobrando;
  - a partir da 3ª semana, 3 séries (escrito na observação de cada exercício, porque o treino é imutável);
  - 75 s de descanso;
  - aquecimento com mobilidade e aeróbio em ritmo de conversa;
  - validade de 28 dias, que faz a ficha vencida aparecer na Minha Carteira.
- **As linhas da nota** (a dor relatada e o cuidado com pressão, diabetes ou problema respiratório) vão na observação do aquecimento de cada dia, o primeiro item que o aluno lê: o treino não tem campo de nota.
- **Quando não sai:** gestação ou pós-parto, cirurgia recente, coração, dor forte ou "preciso de orientação". Nesses casos não há treino, e nasce uma tarefa de saúde (`dor`) com o texto neutro, sem a condição.
- **No Método:** só este treino nasce sem o CREF. A exceção em `definir_dono_da_prescricao` é estreita: sem pessoa, pela `service_role`, sem `publicado_por` e com o título fixo "Treino sugerido — Adaptação". Ele também não avança a fase da jornada (`avancar_fase_apos_publicacao`). O resto continua com o mentor.
- **Sem Mapa** (a importação em lote), segue o modelo "Adaptação A", como antes.
- **O acervo global ganhou** os 15 exercícios da lista que faltavam, e o grupo "Mobilidade".

**O hábito da semana.** Fica no cartão Seu Mapa: cada prioridade traz os 2 hábitos do Jean. O aluno escolhe um e marca "Fiz hoje". A tabela `aluno_habitos` é lida e gravada só pelo próprio aluno, sem exclusão pela API, com a regra das duas etapas.

**Conferido:**
- **A regra:** `treinoSugerido.test.ts`, com 7 testes. Cobrem 2 dias e 30 min, 4 dias e mais de 60 min, o dia C de 5 dias, dor no joelho, as 5 travas, a linha de pressão alta e 112 combinações só com nomes da lista.
- **O banco, em transação desfeita:**
  - o treino sugerido de um aluno do Método nasce com o dono ArkeFit;
  - outro título sem CREF continua recusado;
  - os exercícios novos entram no acervo.
- **A água do dia, achada na conferência antes do merge.** A Próxima Ação "Registrar água" levava para a Dieta, mas lá a água só existia no calendário de adesão, e só para quem tinha dieta publicada: o aluno sem dieta não tinha onde registrar. Agora o cartão **Água de hoje** fica fixo no topo da Dieta e grava em `registro_habito`, de onde a home e a pontuação leem. O calendário abre o dia de hoje com o maior valor entre os dois, para salvar o dia não apagar a água do cartão.

## Preço base do Método e o link de assinatura (08/12/2026)

- **Preço base:** R$ 97 o Integrado e R$ 129 o Elite, decidido pelo André. Mora na sugestão de varejo de cada nível (`planos_atacado.valor_sugerido_varejo`), que toda academia recebe na Precificação e pode mudar na negociação. A sugestão já estava em 97 e 129 em produção, mudada pela tela; a migration só a fixa no repositório. Quem ainda estava no base antigo (119 e 199, nunca mexido) passou para o novo; assinatura viva não muda, porque o valor dela fica travado em `aluno_assinaturas` e no Asaas. Por que não uma tabela nova: a Precificação por academia já era o preço editável.
- **O link (`/#/metodo`, função `metodo-assinar`):** cadastro na organização do Método direto, adesão ativa e assinatura no Asaas, sem split, e a resposta traz o link da primeira cobrança. O preço vem da Precificação do Método online, lido no servidor. As travas são as da matrícula pública (limite por IP, Turnstile, CPF, nascimento, aceite), e a conta nasce sem senha. A criação da conta saiu de `matricula-publica` para `_shared/entradaPublica.ts`, usada pelas duas.
- **Por que a adesão vale antes do pagamento:** é o mesmo da venda pela Visão Master. Quem não paga cai em `atrasada` pelo webhook e no bloqueio de sempre.
- **Asaas falhou:** a conta recém-criada é desfeita, para a pessoa tentar de novo com o mesmo e-mail.
- Ainda sem link por academia parceira (não há nenhuma marcada como parceira).

## Banco de fichas pelo Mapa (08/12/2026)

- **O que é:** a regra do treino sugerido virou um banco por fase (Adaptação, Base, Evolução) e por perfil do Mapa: o Método ARKE nas fases e a leitura por perfil, a visão do Pierre, com conteúdo nosso. O André pediu para começar com o que já temos e crescer com o tempo: cada fase e cada perfil é uma linha em `publicar-treino-boas-vindas/fluxo.ts`.
- **Onde aparece:** no editor do professor, em **Começar do zero**, o quadro **Ficha pelo Mapa** (`SugerirPeloMapa`) enche a lista. O professor ajusta e publica com o registro dele. Só o primeiro treino do aluno novo sai sozinho, como decidido em 08/12.
- **A fase** sai do tempo desde o primeiro treino (até 4 semanas Adaptação, até 12 Base). O perfil põe teto: Recomeço e Vitalidade na Base, Cuidado Especial na Adaptação.
- **Sem migration:** a ficha usa só exercícios que o acervo já tem. O que faltar no acervo volta listado e não entra.
- **Fica para depois:** a regra do EcoMQV de "mudança acima de 40% só com o coordenador". O ArkeFit não tem o papel de coordenador hoje, e criar um papel novo é decisão. Superado em 09/12/2026: o coordenador entrou (seção abaixo).
- **Já existia:** o aviso de ficha vencida e de ficha com mais de 90 dias está na Minha Carteira (PR #478).

## Base pelo Mapa: o BI por perfil (08/12/2026)

- **O que é:** a tela **Inteligência → Base pelo Mapa** (`/admin/base-mapa`, `AdminBaseMapa`). Mostra o perfil principal, as dores por região, os 8 pilares por faixa e três listas: tendem a indicar, pedem ajuste (os dois pelo último Check de Rota) e Mapa com mais de 90 dias. É a peça 4 do mapa EcoMQV × ArkeFit.
- **A regra** mora em `src/lib/mapa/baseDoMapa.ts`, pura e com teste. A tela lê pelo RLS de quem pede, sem função nova e sem migration.
- **Só a gestão:** a tela junta respostas de saúde (sempre em número). A recepção não vê saúde.
- **Item 2 já existia:** a Minha Carteira (PR #478) já tinha o perfil e o "Como atender".
- **As listas na Ronda (decidido no mesmo dia):** o botão **Levar à Ronda** chama `levar_base_mapa_a_ronda` (migration `20261500010000`). A função é `security definer`, só para o gestor, e confere se o aluno é da academia. Usa o índice único da Ronda (dia, fase, aluno), então a lista repetida não duplica. As fases: indicação vira `indicacao`, ajuste vira `risco` e Mapa com mais de 90 dias vira `renovacao`. A `check_rota` ficou de fora porque é ligada a um marco do Mapa. Conferido em transação desfeita: o gestor levou 3 alunos, a repetição levou 0, e a recepção e a lista desconhecida foram recusadas.

## 09/12/2026 — Coordenador aprova a ficha que foge do Mapa

- **Por quê:** peça do mapa EcoMQV × ArkeFit. A academia com coordenador técnico quer revisar a ficha que se afasta muito da sugerida pelo Mapa.
- **Modelo:** o coordenador é um professor com `organization_members.coordenador`, e não um papel novo do `app_role`. Mais de 22 funções conferem `professor`, e um papel novo quebraria todas. A gestão marca e desmarca por `definir_coordenador`, que é só do gestor e vai à auditoria.
- **A regra:** `mudancaDaFicha()` (`src/lib/fichaPeloMapa.ts`, com teste) mede o quanto a ficha final se afasta da sugerida. Acima de `LIMITE_MUDANCA` (0,4), com coordenador na academia, o professor comum envia por `pedir_aprovacao_treino` em vez de publicar. `decidir_aprovacao_treino` aprova e publica pelo `publicar_treino_do_zero` como quem aprovou, ou recusa com motivo. Fica um pedido pendente por aluno (índice único parcial). `treino_aprovacoes` só se lê pelo RLS (gestor ou professor da academia, com as duas etapas) e só se grava pelas funções. Fica na saída do aluno como histórico (`saidaDoAluno.guarda`).
- **Fora:** a ficha montada sem a sugestão do Mapa não passa pela regra, porque não há base para medir.
- **Conferido:** em transação desfeita, o professor pediu, o pedido repetido para o mesmo aluno foi recusado, o coordenador aprovou e o treino saiu publicado, a recusa guardou o motivo, e a recepção e o professor de outra academia foram recusados. Tipos e 66 testes de guarda passaram. A tela não foi provada no navegador.

## 09/12/2026 — Balanço da academia, opcional

- **Por quê:** peça financeira do mapa EcoMQV × ArkeFit. O André pediu que ficasse opcional para não travar a implantação.
- **Modelo:** tabela `balanco_academia` (migration `20261502010000`), com um retrato por academia e data. Só o gestor lê e grava, com uma regra por operação e as duas etapas como regra restritiva. Os valores são informados pela gestão, nunca inventados.
- **Regra:** `resumoDoBalanco()` (`src/lib/balanco.ts`, com teste) calcula o patrimônio, a liquidez e a leitura em frases fixas. Sem IA: o texto explica e não opina. O assistente com IA para a DRE ficou de fora até haver pedido real, porque a leitura fixa resolve o caso.
- **Onde:** um cartão na Gestão 360, depois do DRE, e na implantação, fora das etapas e do "Liberar o app".
- **Conferido:** em transação desfeita, o gestor gravou e leu 1 balanço, e a recepção leu 0 e teve a gravação recusada. Tipos e 127 testes passaram. A tela não foi provada no navegador.

## Visual "Grafite & Ouro" e a Visão Master sem contas de teste (10/12/2026)

**Visual.** O sistema estava todo dourado: o item ativo do menu era um bloco mostarda, e os ícones dos indicadores também, e com tudo dourado nada se destacava. O dourado agora fica para a marca, o botão principal, o item ativo e o destaque dos gráficos.
- **Menu lateral grafite** nos três menus (Visão Master, painel da academia e app), com o item ativo marcado por uma barra dourada de 3px (`.vm-item[aria-current="page"]`). O primeiro grafite, quase preto, ficou escuro demais; ele foi clareado para `222 14% 15%`.
- **Fundo gelo**, cartões com borda quase invisível e sombra difusa (em `@layer components`, para a borda de destaque de cada tela continuar valendo por cima).
- **Títulos em Plus Jakarta Sans**, a mesma da página de vendas, no lugar da Cormorant Garamond.
- Na Visão Geral da Visão Master, a simulação de perfil virou um seletor no cabeçalho, os indicadores ganharam número grande com algarismos alinhados, e o MRR virou área dourada sobre barras grafite.
- Aprovado primeiro só na Visão Geral, pela prévia da Vercel, e depois estendido ao sistema todo.

**Contas de teste fora dos números.** A Academia Teste Will / Jean e a Will Almeida entraram na marca `ficticia`, junto da Ponto Alto e da Homologação. O Funil de Conversão, os sinais do funil e a Adoção da Metodologia passaram a pular as fictícias, como o topo e a fila global já faziam. A Gestão de Tenants recebe a marca e esconde essas contas por padrão, com o interruptor "Exibir contas demo/teste". O simulador de perfil continua mostrando todas.
- **O MRR de R$ 129,90 era teste.** Vinha de uma matrícula de teste do Jean na Methodos Vitae, ativa desde 03/10, com as 4 mensalidades canceladas e nenhuma paga. A foto diária do MRR guarda só o total, sem dizer de qual academia veio. Como até 10/12 não entrou dinheiro real na plataforma (nenhum pagamento confirmado, nenhuma assinatura ativa, nenhuma cobrança B2B), as fotos até essa data foram zeradas. A matrícula é encerrada pelo produto.
- **O gráfico começa no primeiro mês com foto do MRR.** Os meses anteriores, em R$ 0, desenhavam uma queda que não aconteceu.
- **Nomes:** Check-ins R.O.T.A.® (o M.A.P.A. é a anamnese), MRR Alunos (B2C) e Mensalidades atrasadas na Gestão de Tenants, para não confundir com o MRR Global e a inadimplência B2B do topo, e "de X organizações reais" no card de academias.

Conferido: migration `20261504010000` em transação desfeita, com 4 fictícias, 2 organizações reais e soma das fotos do MRR em R$ 0; tipos e lint sem erro.
- **Pipeline com menos tela aberta.** O formulário "Vender o Método" virou um botão ao lado de "Adicionar lead" e abre numa janela. Os dados de cadastro (nome, e-mail, nascimento e telefone) só aparecem quando o CPF não é achado na organização, ou quando a venda nasce de um lead ganho, que já traz esses dados. O selo do Asaas continua no Pipeline, logo abaixo dos 4 indicadores, com o mesmo texto.
- **Menu lateral:** o fundo foi clareado para #2B3444; o "Meu cadastro" ficou transparente como a Ajuda e o Sair; e a barra de rolagem ficou fina e escura.
- **A matrícula de teste do Jean** foi encerrada direto no banco a pedido do André (`cancelada`, com o motivo gravado), porque a tela não tem a opção de encerrar matrícula. Ela não tinha assinatura no Asaas, e as 4 mensalidades já estavam canceladas.

## 10/12/2026 — Acervo por local e o Mapa pergunta onde a pessoa treina

- **Por quê:** o treino sugerido supunha academia. Quem treina em casa, em studio ou em box recebia leg press e pulley. O Jean revisou, numa página de revisão, os exercícios novos de cinco abas (casa só com o corpo, casa com acessórios, studio, box e os 120 da academia) e aprovou tudo sem comentário.
- **Acervo:** coluna `exercicios_biblioteca.locais` (migration `20261505010000`), com os valores `academia`, `casa_corpo`, `casa_acessorios`, `studio` e `box`. Entraram 161 exercícios novos com os GIFs dos dois modelos (WebP de 480 px em `exercicio-imagens/acervo-global/<id>-m|f.webp`), e oito equipamentos e o grupo "Corpo inteiro". Nove nomes das abas novas já existiam e só ganharam os locais. Os 120 antigos foram classificados por lista: só com o corpo vale em todo lugar, elástico em casa e studio, halter e kettlebell em studio e box, barra livre e barra fixa em box. O exercício próprio da academia nasce sem local e aparece em todos os filtros.
- **Mapa:** a 41 ("Onde você vai treinar?", várias escolhas) entra na Essencial e a 42 (os acessórios de casa) na Padrão. A 42 só aparece para quem marcou casa com acessórios. A tela segue a ordem da lista, e as duas vêm depois da 13. `perguntas_do_mapa()` acompanha; a Essencial tem 11 perguntas, a Padrão 17 e o Completo 42.
- **Treino sugerido:** `localDoMapa()` (`fluxo.ts`) troca cada exercício de máquina pelo equivalente do local, depois da troca pela dor. A troca de quem tem dor nunca volta a carregar a região: a remada com elástico, que é a troca da lombar, vira remada no TRX no box e no studio, e não remada com barra. Com mais de um local, vale o mais equipado. Sem a 41 (os Mapas antigos), fica a academia. Na casa só com o corpo, a rosca sai da ficha. Na casa com acessórios sem a 42 (a Essencial), conta o elástico.
- **Prescrição:** o seletor do acervo ganhou o filtro de local.
- **Fora:** o local não é editável na tela do acervo. Exercício global novo nasce sem local, e por isso aparece em todos os filtros.
- **Conferido:** a migration rodou em transação desfeita, com 281 exercícios globais, nenhum sem local e todos os nomes da ficha sugerida presentes no acervo. Os testes do Mapa e do treino sugerido passaram: 142, com 6 novos de local.
- **Os 15 sem GIF (10/12):** os exercícios antigos que não tinham imagem (elíptico, esteira, bicicleta, mobilidade, puxada e remada com elástico, entre outros) ganharam o GIF da mesma pasta do Drive. São 27 imagens: a abdução na máquina, a panturrilha sentado e o agachamento isométrico na parede só têm o modelo masculino na pasta. A gravação foi um update direto nas URLs, sem migration, como no envio das imagens dos 120. Conferido: nenhum exercício global ficou sem imagem.

## Fluxo do aluno: os achados que sobraram (14/12/2026)

O responsável mandou fazer tudo o que restava da revisão de 30/11/2026. Antes, conferi no código: os achados 1 a 5, 10 e 11 já estavam resolvidos pelas decisões de 01/12 (seções acima), então ficaram cinco.

- **Achado 8, a tela da senha:** dizia "Bem-vindo(a) à ArkeFit" e "Validando seu convite..." até para quem se matriculou sozinho, na página com a marca da academia. Agora é "Bem-vindo(a)!" com o nome da academia embaixo (a ArkeFit só quando não há vínculo) e "Validando o seu link...". *Por quê sem "à {academia}":* o artigo depende do nome ("ao Studio", "à Ponto Alto"), e o nome numa linha própria evita a concordância errada.
- **Achado 9, o aceite em dois momentos:** ficou como está, como a revisão sugeria; o artigo do primeiro acesso diz que quem se matriculou pelo link já aceitou no formulário.
- **Achado 12, "academia" no link do Mapa:** "a equipe" no lugar de "a academia" no subtítulo, no recado do menor (também na função `mapa-publico`, que devolve o mesmo texto) e "fale com quem te enviou" no link inativo. Assim serve ao Método direto e ao dia do parceiro.
- **Achados 6 e 7, a Ronda ganhou duas fases** (migration `20261508010000`):
  - **Sem plano**, em Vendas e renovação: o aluno sem nenhuma matrícula em plano, no 1º, 3º e 7º dia do cadastro, só na academia que tem plano ativo. *Por quê marcos e não todo dia:* a academia que cobra uma parte por fora teria o mesmo aluno na Ronda para sempre; três lembretes bastam, e a ficha continua mostrando a falta.
  - **Sem treino**, em Fidelização: o aluno sem treino ativo, no 2º, 5º e 10º dia, para o professor de referência (sem ele, a Ronda geral), fora do aluno do Método (o treino é do mentor). O pausado fica de fora.
  - Os dois scripts padrão entram na mesma migration. A função de geração é a de `20261473010000` com os dois blocos novos; a regra de quem vê não muda (o professor vê os itens dele e os gerais).

Conferido: a migration numa transação desfeita contra produção. Hoje ninguém cai num marco (0 itens novos, 16 candidatos sem treino e 2 sem plano em qualquer dia). Com a data de cadastro de três alunos recuada dentro da transação: o Free sem treino no 2º dia entrou (1), o do Método sem treino ficou de fora (0), o sem plano no 3º dia entrou com o motivo "Cadastrado há 3 dias, sem plano nem mensalidade", e gerar de novo criou 0 (sem repetição). Os 2 scripts padrão gravados; `authenticated` continua sem EXECUTE na geração.

## O PDF do Mapa: a capa inteira e menos folha em branco (15/12/2026)

O Jean imprimiu um Mapa e a capa preta saiu cortada, com o resto na página 2, uma borda branca grande em volta, a data e o título da aba no topo e muita folha quase vazia. Só o PDF mudou, e uma coisa na tela: o anexo não repete mais a instrução de marcar.

- **O corte:** a capa tinha altura fixa (255 mm) e, na folha, ainda somava o respiro do diálogo e o do `article`. Passava da página até na A4. Agora ela tem a altura da folha (`100vh`), seja A4 ou Carta.
- **Sem borda:** a primeira página tem margem zero (`@page :first`), e o fundo da capa vai até a beira do papel. Impressora de mesa ainda deixa a margem física dela; no PDF, não há.
- **Sem a data e o título do navegador:** as margens de cima são declaradas vazias (`@top-left`, `@top-center`, `@top-right`), e o Chrome deixa de escrever ali. O rodapé do relatório (emissão, versão, triagem e página) segue da página 2 em diante.
- **Menos branco:** só a evolução e a Roda começam página. A postura, o plano e o convite seguem um ao outro, sem partir bloco no meio. O anexo das respostas sai em duas colunas, em letra menor, sem a instrução "Escolha quantas quiser", e vai inteiro, com o aviso de triagem, para a folha seguinte quando não cabe.

**Defeitos no caminho:**
- Página com nome (`page: mapa-capa`) não valeu dentro do diálogo, que era absoluto na impressão; por isso o `:first`.
- Com a capa sem margem e o diálogo absoluto, as páginas de dentro herdavam a largura da capa e cortavam o texto na direita. O diálogo do relatório passou ao fluxo normal (`static`) na impressão.
- Na A4, o `100vh` arredonda e sobra um fio de meio pixel no pé da capa. A sombra que cobria o fio vazava como um risco na página 2 da Carta, e saiu.

**Conferido:** o componente real no Chromium, com dados montados só no navegador, o cabeçalho do navegador ligado e os gráficos de fundo desligados, em A4 e Carta. Na A4, o relatório do interessado foi de 7 para 4 folhas, o do aluno com evolução e medidas, de 8 para 5, e o curto, de 5 para 3. Testes novos: a margem da capa, o topo vazio, a altura que acompanha o papel e o anexo sem a instrução. Não conferido em Safari nem Firefox.
