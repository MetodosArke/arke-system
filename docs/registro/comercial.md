# Comercial

Planos, atacado, o que a página de vendas promete e os ajustes comerciais no app.

## Estrutura Comercial & Modelo de Atacado (Wholesale)

### 1. Planos B2B (Assinatura de Plataforma para Academias)
Valor mensal fixo pago pela academia para acesso à infraestrutura, isolamento por tenant, aplicativo com marca da academia e painel "Minha Fila" para a equipe local.

**Todo plano tem o sistema inteiro** (decisão do responsável, 28/09/2026). O que muda de um plano para outro é o limite de alunos ativos e o suporte; nenhum recurso é travado por plano. A descrição antiga prometia diferenças de recurso que o sistema nunca travou, e foi ajustada a isto.

Tabela vigente desde 01/10/2026 (decisão do responsável, depois da comparação com os concorrentes), com o teto do Growth de 06/10/2026:

- **Growth (uma unidade, até 500 alunos ativos):** R$ 390,00/mês — suporte pelo canal de atendimento.
- **Enterprise (uma unidade, a partir de 501 alunos):** R$ 790,00/mês, sem teto — suporte prioritário.

**O teto do Growth subiu de 300 para 500 alunos** (decisão do responsável, 06/10/2026: "o plano de entrada passa a ter teto de até 500 alunos, e os outros acompanham"). O preço não muda. O Enterprise passa a começar em 501, porque começa onde o Growth termina; o Redes e o Custom não têm teto de alunos. As academias que estavam no Growth com o teto de antes (300) subiram junto; limite negociado à parte não é tocado (`20261384010000`). O Contrato da Academia ganhou a versão 2026-10-06 com a tabela nova, e a lista de planos da nova academia na Visão Master passou a ler o teto da tabela, como o site, em vez de trazê-lo escrito. A frase anterior, "Growth até 300 alunos, Enterprise a partir de 301", foi **superada em 06/10/2026**.

**Conferido** (06/10/2026):
- **No banco de produção, em transação desfeita:**
  - a tabela e o limite padrão do Growth passaram a 500;
  - a homologação e a Ponto Alto foram de 300 para 500, e o autônomo ficou em 150;
  - uma academia nova no Growth nasce com 500, e ao passar para o Enterprise fica sem teto;
  - `planos_b2b_site()` já devolve 500.
- **`documentosLegais`:** o hash novo bate. Defeito plantado (o texto do contrato mudado sem o hash): o teste falhou.
- **Redes (até 3 unidades):** R$ 1.290,00/mês, cobrado na unidade principal — suporte prioritário e SLAs dedicados.
- **Custom (redes com mais de 3 unidades):** sob consulta — personalização avançada de branding, suporte presencial dedicado e integrações sob demanda.
- **Taxa de implantação:** R$ 500,00 de referência, negociável por contrato.

O Starter (R$ 390 até 150 alunos) saiu de venda: o salto de 151 para 500 alunos custava o dobro e deixava a faixa onde está a maior parte das academias de bairro acima da Tecnofit. O valor do enum fica, para quem ainda estiver nele.

> Implementação: `organizations.plano_b2b` (enum) guarda o plano, e `planos_b2b_precos` o preço e o limite de cada um (`20261305010000_tabela_b2b_outubro.sql`). **O limite acompanha o plano**: `trg_limite_segue_plano` grava o limite da tabela na criação e quando o plano muda sem o limite mudar junto. Antes, trocar o plano deixava o limite antigo, e a academia que subia de plano seguia barrada no teto do anterior. Limite nulo é sem teto (`exigir_limite_alunos` já tratava assim). **Unidade de rede** é organização no Redes com `valor_mensal_b2b = 0`: `asaas-assinatura-b2b` não cria assinatura para ela e a ficha mostra "Unidade de rede". Zero também é o valor de quem a ArkeFit decide não cobrar, como o painel de personal de um sócio (03/10/2026): fora do Redes a ficha mostra "Sem mensalidade", e a conclusão da configuração não promete fatura. O teto de 3 unidades do Redes é regra comercial, não trava do sistema.

**A tabela está na página de vendas** (decisão do responsável, 02/10/2026): preço aberto quebra a objeção antes do contato, e a academia já compara com o que paga hoje. A seção *Planos* da página lê `planos_b2b_site()` (`20261308010000_planos_no_site.sql`), que devolve, sem login, preço e limite dos quatro planos à venda e a taxa de implantação de referência. Lê a mesma tabela da cobrança, então **mudar o preço em Configurações muda o site junto**; preço escrito na página divergiria na primeira mudança. As frases de cada cartão saem de `src/lib/planosSite.ts`: o Enterprise começa onde o Growth termina e, sem limite, diz "sem limite". O Enterprise não tem teto: o de 1.500 alunos, posto à mão, saiu no mesmo dia, porque uma unidade só dificilmente passa disso e um teto ali só barraria quem cresce. **O Método ARKE fica fora do site** até o preço fixo dele, igual para todas as academias, ser definido (decisão do mesmo dia, que vai substituir o repasse negociado por academia); a página diz só que ele é opcional e contratado à parte.

### 2. Licenças de Atacado (Wholesale) vs. Sugestão de Varejo (por aluno/mês)
A academia compra pelo custo de Atacado da ARKE e define o preço de Varejo (markup) cobrado do aluno. O Split Automático de Pagamento liquida os valores no checkout (Asaas).

| Nível | Custo Atacado ARKE | Taxa de processamento* | Sugestão de Varejo | Margem Sugerida da Academia |
|---|---|---|---|---|
| **Free** (app da academia) | — | — | — | incluso no plano B2B |
| **Integrado** (Treino + Nutrição) | R$ 45,00 | R$ 4,05 | R$ 119,00 | R$ 69,95 |
| **Elite** (Acompanhamento 360°) | R$ 85,00 | R$ 6,44 | R$ 199,00 | R$ 107,56 |

* Taxa do Asaas, somada ao atacado (decisão de 21/09/2026): 2,99% + R$ 0,49 sobre o valor cobrado, **com mínimo de R$ 1,99 por cobrança** (a taxa fixa do boleto e do PIX, desde 24/09/2026 — ver *Cobrança avulsa e taxa de matrícula*), configurável em Visão Master → Configurações. Os valores acima são no preço sugerido; com outro varejo, a taxa acompanha.

- **Free** (substitui o Essencial desde 22/09/2026): todo aluno matriculado e em dia com a academia — treinos com snapshot imutável, calendário, rotina, diário de água e dieta (a dieta vem da nutricionista **da academia**) e chat com os professores da academia. Sem custo de atacado: a academia paga só o plano B2B.
- **Integrado:** Tudo do Free + acolhimento M.A.P.A.®, fases da jornada, plano alimentar individualizado, acompanhamento por Nutricionista ARKE, check-ins semanais (R.O.T.A.®) e revisão integrada.
- **Elite:** Tudo do Integrado + acolhimento expandido, encontros periódicos de acompanhamento, relatórios de evolução corporal (A.P.E.X.®/L.E.G.A.D.O.®) e fila prioritária.

> Implementação: `planos_atacado` (custo de atacado + `valor_sugerido_varejo`) e `organization_planos_precificacao` (valor de varejo e markup definidos por organização — pré-preenchido com a sugestão ARKE via trigger ao criar a organização, editável livremente depois pela academia).

> **Desde 23/09/2026 os custos desta tabela são referência, e não o repasse cobrado:** o que vale é o negociado por academia (ver *Repasse Negociado por Academia*). A ArkeFit edita a referência em Visão Master → Configurações e a aplica a uma academia pela ficha dela (ver *A tabela de atacado de referência*).

### 3. Matriz de Repasse Financeiro no Gateway (Split no Asaas)
No momento da cobrança da assinatura do aluno:
1. `valor_repasse_arke` = `planos_atacado.custo_mensal` + `arke_taxa_processamento(valor_total_cobrado)` → direto para a conta da ARKE, que é de onde o Asaas desconta a taxa. Travado em `aluno_assinaturas.valor_repasse_arke` na criação.
2. `valor_liquido_academia` = `valor_total_cobrado - valor_repasse_arke` → direto para a conta/wallet da academia (`organizations.asaas_wallet_id`).

> Implementação: `aluno_assinaturas` (assinatura recorrente) + `pagamentos` (registro de cada cobrança com o split já calculado) + `asaas_webhook_events` (log/auditoria idempotente dos eventos do gateway). Edge Functions `asaas-create-subscription` e `asaas-webhook`.

## Resultado não é promessa (28/09/2026)

Duas decisões do responsável, tomadas juntas porque tratam da mesma coisa:

- **Números no site.** Só números de mercado com fonte citada, como já é hoje. Número próprio da ArkeFit entra com pelo menos 3 academias e 6 meses de uso, comparando antes e depois. Aparece como "observado", com período, número de academias e o método ao lado, e nunca como "garantido" ou "até X%". O número sai do banco, pela evasão de cada academia. A comparação antes e depois não separa o efeito do sistema do efeito de época do ano, e é por isso que o método vai escrito ao lado.
- **Contrato 2026-09-28.2.** A cláusula 8 diz que a ArkeFit não garante resultado de retenção, evasão, receita ou adesão, e que indicador é medição do período, não promessa.

A medida de retenção dos agentes é **antes e depois** (a evasão da academia nos 6 meses antes do ArkeFit contra os 6 meses com ele). O grupo de comparação, que deixaria alunos sem mensagem para medir, foi descartado pelo responsável.

## Dois ajustes comerciais no app do aluno (28/09/2026)

Decisões do responsável, depois dos testes do Jean:

- **Minha Jornada só no Método ARKE.** O item sai do menu do aluno do Free (`AppSidebar`, pelo `planoAluno` do `AuthContext`), e a rota, aberta por link antigo, mostra o convite do Método em vez da tela. A Jornada leva junto a aba **Compromisso** (a rotina da semana), que mora nela desde 23/09; no Free fica o calendário com a meta semanal e os treinos registrados.
- **Sem preço no app.** O cartão do Método e o aviso de recurso do Método (`MetodoArke`) dizem o que o Método traz e mandam à recepção, sem valor: o preço de cara barrava a venda antes da conversa. A regra de só oferecer quando a academia de fato vende (`metodo_ofertas_academia()`) continua; o preço de varejo segue definido pela academia em Precificação e usado na cobrança.

## As demonstrações do site saem do nome do Jean (13/10/2026)

**Decisão do responsável.** O Jean segue em atividade em outra empresa até a ArkeFit decolar, então as demonstrações de quem vem pelo site passam para a agenda do André. Os e-mails da Letícia diziam "uma conversa rápida com o Jean Ramos" e "Um horário com o Jean?". Agora falam de "um dos fundadores da ArkeFit", e o assunto do primeiro lembrete virou "Um horário para ver o ArkeFit?". Assim, trocar de quem é a agenda volta a ser só trocar o link em Visão Master → Pipeline comercial, sem mudar o código. O artigo da Central (`vm-comercial.md`) acompanhou.

**Conferido:** os testes da Letícia (`agenteComercial.test`), com o assunto novo, e o índice da Central refeito.

## A pesquisa de mercado com donos e gestores (15/10/2026)

**Pedido do responsável.** Uma pesquisa online, no site, perguntando a donos e gestores de academia quais recursos de um sistema de gestão fazem sentido de verdade para eles: muita coisa nem passa na cabeça de quem toca a academia. É pesquisa de mercado, neutra: não cita concorrente e não é página de venda. O texto das 30 perguntas é o rascunho aprovado, sem mudança de redação.

**Onde mora.** A página pública é `/pesquisa` (`arkefit.com.br/#/pesquisa`), sem login. O questionário vive num módulo só, `supabase/functions/pesquisa-mercado/questionario.ts`, com a versão (`VERSAO_QUESTIONARIO`): a tela desenha as perguntas a partir dele, a edge function `pesquisa-mercado` valida cada resposta contra a lista fechada com a mesma função (`validarPesquisa`), e a Visão Master conta os resultados e monta o CSV com ele. É a primeira tela do app que importa código de `supabase/functions/`: duas cópias do questionário divergiriam na primeira opção trocada, e a função só recusa o que a tela também recusa. A função recusa a versão que não é a de agora (409), e a tela pede para recarregar.

**Anônima de verdade.** As respostas ficam em `pesquisa_mercado_respostas` com a versão e só a data, sem a hora; o e-mail fica em `pesquisa_mercado_emails`, sem ligação com a resposta. Com o e-mail na mesma linha, ou a hora na resposta, "as respostas são anônimas" deixaria de valer para quem deixa o e-mail. Nenhuma das duas guarda IP: o freio usa o hash (`pesquisa:ip:<hash>`, 20 por hora, e 600 por hora no total). As duas são tabelas da plataforma, sem `organization_id` (a exceção de `plataforma_config`), com o RLS ligado e sem regra, na lista de `rlsSemRegra.guarda`.

**O e-mail só com autorização.** Duas caixas separadas e desmarcadas: "Autorizo usar o e-mail só para enviar o resultado" e "Quero também conhecer o ArkeFit". E-mail sem caixa marcada é recusado ("marque para que podemos usar o e-mail"), e não guardado em silêncio. Cada autorização tem a data; a pessoa que responde de novo soma a autorização nova à antiga. O e-mail sai sozinho 12 meses depois da última autorização (`arke-retencao-pesquisa-mercado`, 03h55 GMT).

**Quem quer conhecer vira contato do site.** "Quero também conhecer o ArkeFit" pede o nome e o da academia e grava um contato em `leads_comerciais` com `origem = 'site'` e `origem_detalhe = 'Pesquisa de mercado'`, na mesma transação da resposta (`registrar_pesquisa_mercado`). A Letícia atende como qualquer pedido do site, porque `leads_para_agente_comercial` olha só a origem, o status e o e-mail; o primeiro e-mail dela diz "você pediu contato em arkefit.com.br", o que é verdade aqui. O aviso ao comercial saiu de `lead-site/index.ts` para `lead-site/avisarComercial.ts`, e as duas funções o chamam: o mesmo e-mail, com "Veio de: Pesquisa de mercado". As respostas da pessoa não vão para o contato. Quem só quer o resultado não vira contato.

**Os resultados.** Visão Master → Pesquisa de mercado (`/superadmin/pesquisa`), área comercial: o total, cada pergunta com a contagem e o percentual sobre quem respondeu, os recursos do mais "essencial" ao menos, os textos livres e o CSV das respostas, sem e-mail. A leitura é `get_superadmin_pesquisa_mercado()`, que confere `acesso_arkefit('comercial')`, paginada de mil em mil. Os e-mails saem num CSV à parte, só para o Sócio (`exportar_emails_pesquisa_mercado()`, `has_role` com as duas etapas), num valor jsonb só, sem o corte de mil linhas, e a exportação vai para a Auditoria com o total, sem os endereços.

**Política.** O texto legal não mudou nesta entrega. O parágrafo que descreve a pesquisa (anônima, o e-mail só com autorização, a guarda de 12 meses) foi proposto ao responsável e entra numa versão nova da Política, pelo caminho de sempre (texto no ar, depois a migration com o hash).

**Conferido:** `npm run check` limpo (tipos, lint, o `deno check` das 59 funções e a auditoria das dependências) e `npx vitest run` com 218 arquivos e 1.736 testes. `pesquisaMercado.test` (14) cobra a lista fechada, a pergunta 6 só com sistema, o limite das de várias escolhas, o e-mail só com autorização, a versão, a contagem, a ordem do "essencial", o CSV sem e-mail e a guarda das duas tabelas (sem IP; a resposta sem e-mail e sem a hora); `SuperAdminPesquisaMercado.test` (3) cobra a tela de resultados, o CSV e os e-mails só para o Sócio. Quatro defeitos plantados de uma vez (a escala aceitando qualquer valor, a tabela fora de `rlsSemRegra`, a leitura na área errada e um `ip_hash` na tabela das respostas): 5 testes falharam, em 3 arquivos. A tela pública, pelo Playwright contra o servidor local, no computador (1280 px) e no celular (390 px), nos dois temas: a escala em duas colunas no celular, e o envio incompleto leva até a pergunta que falta. **Ficou para depois do merge:** a migration em transação desfeita (o acesso ao banco foi recusado nesta sessão) e a corrente real, com a função publicada, a Letícia e o aviso ao comercial.

## A pesquisa de mercado no ar (16/10/2026)

A Política de 16/10 entrou antes (#412, versão no banco depois do texto no ar), como o responsável decidiu, e a pesquisa foi ao ar em seguida (#403): a migration `20261446010000`, testada antes no banco em transação desfeita, e as funções `pesquisa-mercado`, `lead-site` e `assistente-academia`.

**O link para divulgar é `arkefit.com.br/pesquisa`.** O app usa rotas com `#`, e o endereço limpo caía na página de vendas; o `vercel.json` ganhou o redirecionamento de `/pesquisa` para `app.arkefit.com.br/#/pesquisa`.

**Conferido em produção, no celular:** `arkefit.com.br/#/pesquisa` e `app.arkefit.com.br/#/pesquisa` abrem a pesquisa, com o captcha carregado e sem bloqueio da CSP. O envio de ponta a ponta pede o captcha de verdade, então fica para a primeira resposta real.

## A Prospecção com o Prime (24/11/2026)

O pedido do responsável: um atendente dentro do ArkeFit para a captação e o atendimento de academias novas, pelo roteiro de `docs/INTEGRACAO_PRIME.md`. O trabalho pesado fica no Prime, da Icon Prime: a base de academias, as ligações da Roberta e o WhatsApp oficial da ArkeFit, com a IA que conversa com quem aceitou. O ArkeFit mostra e opera pela API.

**Por que o Prime, e não o ArkeFit, guarda a base e fala com a Meta.** A base do garimpo tem dezenas de milhares de academias e muda a cada ligação; copiá-la para cá seria manter duas verdades. E o WhatsApp oficial é uma conexão da Icon Prime, que atende outros clientes: disparo frio derruba o número dela. Por isso a API só manda texto com a janela de 24 h aberta, e o primeiro contato é sempre a ligação. A regra "WhatsApp fica fora do produto" continua: isto é a venda da própria ArkeFit, e o CLAUDE.md passou a dizer isso.

**O que entrou.**
- `prime-prospeccao`: o proxy, só a área comercial (o Sócio e o Comercial, com as duas etapas). As ações `resumo`, `listar_base`, `subir_base`, `listar_contatos`, `ver_contato` e `enviar_mensagem` são conferidas em `fluxo.ts` antes de sair; o 409 `janela_fechada` volta como a frase da Meta, e o Prime fora do ar como 502 ou 504. Sem `PRIME_API_KEY`, responde 503: a Prospecção desligada de propósito.
- `prime-webhook`: pública e assinada. O HMAC-SHA256 do corpo cru é conferido em tempo constante antes do parse; assinatura errada leva 401. O aviso vai para `prime_eventos` (exceção declarada sem `organization_id`), e o repetido responde 200, porque o Prime reenvia. O aceite na ligação e a mensagem que chega mandam push aos Sócios e ao Comercial, com o primeiro nome e a academia, sem telefone nem texto.
- `prime_eventos` (`20261465010000`): RLS com uma regra só, de leitura, da área comercial; quem grava é a função. O aviso traz nome, telefone e o texto da mensagem do contato da academia, e sai depois de 12 meses (`arke-retencao-prime-eventos`), como o contato comercial parado.
- A tela Visão Master → Prospecção, com Resumo, Base, Aceites e Importar. O CSV do garimpo é lido no navegador (`src/lib/importarBasePrime.ts`): o de-para das colunas, o primeiro celular como telefone (a Roberta pede o WhatsApp no mesmo número), sem as redes e franquias por padrão e sem quem não tem telefone, em lotes de 1000.
- A Central de Ajuda ganhou o artigo `vm-prospeccao`; `INFRAESTRUTURA.md` e `SEGURANCA.md` ganharam a Icon Prime e os dois segredos.

**Um ajuste no caminho.** O roteiro lista oito situações da base, e a documentação da API do Prime tem nove: `whatsapp_enviado` entrou na lista fechada da função e na tela.

**Conferido:**
- `npm run check` sem erro (tipos, lint, o `deno check` das funções e a auditoria das dependências).
- `npx vitest run` com 230 arquivos e 1.903 testes. Depois do artigo da Central, de novo a Central, as travas de acesso e as rotinas: 7 arquivos e 111 testes.
- `prospeccaoPrime.test` (11) cobra a assinatura igual à do Prime (o mesmo HMAC do `node:crypto`), a errada, a ausente e o corpo mexido, o push sem telefone nem texto, as ações e as recusas do proxy, a janela fechada e o de-para do CSV.
- O banco, em transação desfeita em produção: o Sócio com as duas etapas lê os 3 avisos de teste, e sem as duas etapas ou como gestor de academia, 0; a limpeza apaga só o de 13 meses; o `prime_id` repetido dá 23505.
- O defeito plantado: a conferência aceitando cabeçalho ausente fez o teste falhar; desfeito.
- Falta, e depende do responsável: a chave e o segredo do Prime, a migration e as funções publicadas, e a prova de ponta a ponta do roteiro (subir 2 academias de teste, o aviso assinado e o de assinatura errada).

## O Prime embutido: a tela Atendimento (25/11/2026)

A etapa 2 do roteiro (`docs/INTEGRACAO_PRIME.md`). A decisão do responsável foi o modelo B: o ArkeFit não copia o Prime, ele abre o Prime de verdade, com a marca da ArkeFit, em `atendimento.arkefit.com.br`. A ArkeFit é parceira no Prime, com marca, cor e domínio próprios.

**Por que embutir, e não refazer as telas.** A caixa de conversas, os contatos e o resto do Prime já existem e mudam lá. Refazer aqui seria manter duas telas do mesmo atendimento, sempre uma atrás da outra. O domínio é do mesmo site do app, por isso o login de dentro do iframe funciona até no Safari e no PWA.

**O que entrou.**
- `prime-prospeccao` ganhou a ação `abrir_prime`, que pede o link de entrada em `POST /sessao`: a caixa (`/plataforma`) ou uma conversa (`/plataforma?c=<id>`), com o id conferido antes de sair. Entra o dono da ArkeFit no Prime: a função não manda `email`, nem o que vier da tela.
- O link só passa se for de `https://atendimento.arkefit.com.br` (`linkDoAtendimento`), na função e de novo na tela. A resposta da função vai com `Cache-Control: no-store`, e a tela pede um link novo a cada abertura, sem guardar (vale 2 minutos e uma vez só).
- A tela Visão Master → Atendimento (área comercial), com o iframe em tela cheia e `allow="microphone; clipboard-write"`. Na aba Aceites da Prospecção, **Abrir conversa no Atendimento** leva à mesma conversa, ou só à caixa quando ainda não há conversa.
- O `vercel.json` libera `atendimento.arkefit.com.br` no `frame-src` da CSP e no microfone da `Permissions-Policy`, que antes era fechado para todos. `cabecalhos.guarda` passou a cobrar a lista exata do `frame-src` e o microfone só para esse domínio.
- O artigo `vm-prospeccao` da Central ganhou a seção Atendimento; `INFRAESTRUTURA.md` ganhou o registro DNS e o desenho, e `SEGURANCA.md`, o iframe na linha da Icon Prime.

**O que ficou de fora.** A tela não vê se o link venceu dentro do iframe, que é de outro domínio. Por isso há o botão **Entrar de novo** no alto, em vez de detectar a volta para `/plataforma/entrar?erro=link`. Por decisão do responsável, por enquanto só ele e o Jean, os Sócios, usam o Atendimento, e os dois entram como o dono da ArkeFit no Prime. Entrar com o usuário de cada pessoa (o `email`) fica para quando houver time comercial contratado. O módulo para as academias continua só registrado no roteiro.

**Conferido:**
- `npm run check` sem erro (tipos, lint, o `deno check` das 63 funções e a auditoria das dependências).
- `npx vitest run`: 230 arquivos e 1.905 testes. Quatro guardas sem relação com a entrega estouraram o prazo na máquina lenta; rodados de novo sozinhos, passaram (31 testes).
- `prospeccaoPrime.test` (12) cobra a ação `abrir_prime` (a caixa, a conversa e o id recusado), o link só do domínio do atendimento (outro domínio, `http` e `javascript:` recusados) e a resposta do Prime com link de fora virando 502. `cabecalhos.guarda` cobra a lista exata do `frame-src` e o microfone só para o atendimento.
- O Prime de verdade, com a chave da ArkeFit: `POST /sessao` devolveu um link de `https://atendimento.arkefit.com.br` com 2 minutos de validade (o link não foi impresso); o domínio responde com `frame-ancestors` liberando só o app, a raiz e o `www`.
- O defeito plantado: `linkDoAtendimento` aceitando qualquer domínio fez o teste falhar; desfeito.

## A Prospecção e o Atendimento no ar (25/11/2026)

O fecho da etapa 1 e da etapa 2 do roteiro do Prime.

**Conferido:**
- A migration `20261465010000` aplicada em produção; `prime-prospeccao` (versão 2, com `abrir_prime`), `prime-webhook` e `assistente-academia` publicadas; os dois segredos do Prime no servidor. O E2E depois do merge do #447 passou.
- O app em produção serve o `frame-src` com `https://atendimento.arkefit.com.br` e o microfone só para ele; `prime-prospeccao` sem login responde 401.
- O webhook de verdade, cadastrado no Prime: o aviso assinado com o segredo respondeu 200 e gravou em `prime_eventos`; com a assinatura errada, 401; o mesmo aviso de novo, 200 com `repetido`, sem segunda linha. O aviso de teste (`contato_novo`, sem push) foi apagado depois: uma linha.
- Falta, e depende do responsável: abrir Visão Master → Atendimento logado (a função pede as duas etapas) e, no primeiro aceite de verdade, o botão "Abrir conversa no Atendimento".

## A tela Prospecção sai (25/11/2026)

**Por quê.** Com o Prime embutido na tela Atendimento, a Prospecção perdeu o propósito, a pedido do responsável: a base, as ligações, os aceites, as conversas e a importação já se fazem no próprio Prime. Duas telas para o mesmo trabalho é o que a decisão do modelo B quis evitar.

**O que saiu.** A tela Visão Master → Prospecção (Resumo, Base, Aceites e Importar), a rota, o item do menu, o artigo `vm-prospeccao`, o de-para do CSV do garimpo (`importarBasePrime.ts`) e, em `prime-prospeccao`, todas as ações menos `abrir_prime`. O botão "Abrir conversa no Atendimento" morava nos Aceites e saiu junto: a caixa do Prime já lista quem aceitou.

**O que ficou.** A tela Atendimento; a função `prime-prospeccao`, com o nome antigo para não trocar o endereço publicado nem o segredo; e o `prime-webhook` com o push do aceite e da mensagem, que agora abre o Atendimento. `prime_eventos` fica sem tela que leia: segura o push repetido (o `prime_id` único) e sai em 12 meses. O artigo da Central passou a ser `vm-atendimento`.

**Um ajuste no caminho.** `acessosArkefit.guarda` acusou `from:prime_eventos` no mapa sem tela que lesse a tabela; a linha saiu.

**Conferido:** `npm run check` sem erro (63 funções no `deno check`); `npx vitest run` com 230 arquivos e 1.900 testes; o defeito plantado (`prime-prospeccao` aceitando qualquer ação) fez `primeAtendimento.test` falhar, e foi desfeito.

## Ronda Diária: o CRM do dia da academia (25/11/2026)

**Por quê.** Na apresentação comercial do Pacto (16/11/2026), a tela de CRM do dia foi o que mais chamou a atenção: a academia abre o dia e sabe com quem falar e por quê. A Ronda Diária é a nossa, com nome e desenho próprios (`docs/superpowers/specs/2026-11-25-ronda-diaria-design.md`, plano em `docs/superpowers/plans/2026-11-25-ronda-diaria.md`). A lista é uma **foto do dia** (`ronda_itens`), gerada de madrugada por `gerar_ronda_do_dia` e acrescida na hora pelo lead novo: o Objetivo do dia não muda de tamanho enquanto a recepção trabalha, e item não feito não passa para o dia seguinte (volta só se a pessoa continuar na condição). O contato grava só por `registrar_contato_ronda`, que marca o item e fecha a tarefa ligada com o comentário como desfecho.

**A correção da fila.** A especificação dizia que a Ronda entrava no lugar da Retenção. Lendo o código, a fila que a academia trabalha é **Atendimento (Fila)**, e a Retenção é um relatório. Decisão do responsável (25/11): a Ronda entra no menu logo abaixo de Atendimento; a fila continua com todos os tipos de tarefa; as tarefas de cobrança, inércia e engajamento baixo aparecem nas duas telas e são as mesmas linhas; a Retenção fica como relatório. A especificação foi corrigida. (Superado em 01/12/2026: a pedido do responsável, a Ronda fica no menu logo depois do Funil de Vendas.)

**Decisões no caminho.**
- **Professor de referência** (`alunos.professor_referencia_id`): troca só por `definir_professor_referencia` (gestão e recepção, auditada só com ids); o treino publicado preenche quando está vazio. O status do treino publicado é `ativo`, e não `publicado` como o plano supunha. A troca em lote ficou para depois: a lista de alunos não tem seleção múltipla. O seletor está na ficha do aluno.
- **Academias em operação**: `ativo`, `trial` e `inadimplente` (a equipe ainda trabalha na tolerância de 7 dias; a tela fica pausada no modo essencial da recepção, como o Funil).
- **Horário da rotina**: `arke-ronda-diaria` às 08:15 GMT (05:15 de Brasília), depois da inércia (06:10 GMT) e do engajamento baixo da segunda (08:00 GMT). O plano sugeria 07:00 GMT, que perderia o risco da segunda até a terça.
- **O gestor é por academia**: as regras de escrita de `ronda_scripts` usam `has_org_role(..., 'gestor')`, e não `has_role`, que é o papel global.
- **Último acesso e vencimento na ficha** (decisão de 25/11): `dados_contato_alunos_ronda` (security invoker) traz o último acesso liberado na catraca (`acessos_catraca_logs.resultado = 'liberado'`) e o menor vencimento em aberto (`mensalidades.status` em `pendente` ou `atrasado`). Quem não lê as mensalidades recebe nulo, e a ficha mostra "—".
- **O e-mail do aluno** mora no Auth, que a API não lê: a ficha da Ronda não mostra e-mail de aluno (o do interessado, sim).
- **WhatsApp**: o botão abre o WhatsApp do aparelho (`wa.me`) com o número e o script; o sistema não envia nada. A regra do CLAUDE.md mudou para dizer isso.
- **Chaves de cache**: cada consulta da Ronda tem a própria chave (`ronda-itens`, `ronda-historico`, `ronda-script`, `ronda-scripts`), e `invalidarRonda` recarrega todas pelo prefixo; a chave única `["ronda", ...]` do plano juntava quatro consultas diferentes (`chavesDeCache.guarda`).

**Defeitos achados no caminho.**
- `replaceAll` não existe no alvo do TypeScript do app; `montarScript` troca por `split/join`.
- `ronda_itens` e `ronda_contatos` têm `aluno_id` e nasceram sem a regra restritiva "duas etapas" (`duasEtapasNoBanco.guarda`); ganharam.
- A gravação do script não conferia a linha (`gravacao.guarda`); passou por `exigirGravacao`.
- O link do WhatsApp desligado não tem `href`, e um `<a>` sem `href` perde o papel de link para o leitor de tela; ganhou `role="link"` com `aria-disabled`.
- A saída do aluno não alcançava a Ronda (`saidaDoAluno.guarda`). `anonimizar_dados_do_aluno` foi redefinida em `20261469010000` a partir da versão de `20261452010000` (conferida igual à de produção pelo md5 do corpo), com o item do dia apagado e o contato mantido sem o texto, como a sugestão ao mentor. Na prova em transação desfeita, anular a objeção violava o `check` do contato de objeção; ela passa a receber o mesmo texto de remoção.
- O plano usava `organizations.name`; a coluna é `nome`. `plano_do_aluno` recebe `(metodo_arke_status, nivel_atacado)`, e não o id do aluno.

**A revisão final do branch** não achou nada grave de segurança. Os pontos que ela levantou entraram antes da Task 9:
- A rotina engolia o erro (`exception when others`), e o `avaliar_rotinas` só cruza `execucoes_agendadas` para rotina que chama edge function. A Ronda podia faltar com o alerta dizendo "ok". O bloco saiu: a falha agora aparece no cron.
- O retorno marcado para o mesmo dia nunca aparecia, porque a rotina do dia já tinha rodado. Agora `registrar_contato_ronda` cria na hora o item de retorno de hoje.
- `registrar_contato_ronda` e `definir_professor_referencia` são `security definer` e passavam por cima da regra restritiva das duas etapas. As duas conferem `sessao_cumpre_duas_etapas()`.
- A nutricionista lia os contatos pela API (`is_org_staff`). A leitura passou a usar o critério dos itens (gestor, recepção e professor).
- O último acesso ignorava `liberado_remoto`, `liberado_avulso` e `liberado_parceiro_externo`; passou a `like 'liberado%'`.
- O retorno agendado pela recepção ia para quem agendou e sumia da Ronda geral. Agora vai para o professor só quando quem agendou é professor.
- O pós-venda usa `aluno_no_metodo()`. O retorno de interessado já matriculado ou perdido não é mais gerado. O sinal de feito diz "Contatado", e não "Contatado hoje", porque aparece também nos dias anteriores.
- Prova em transação desfeita das quatro migrations corrigidas: 20 itens gerados e 0 na segunda vez; a rotina sem bloco de exceção; a recepção registra um retorno para hoje e o item nasce na hora na Ronda geral; o professor lê o contato. Depois disso, conferido que nada ficou no banco.

**Os tipos** das tabelas e funções novas foram escritos à mão em `types.ts`, no formato do gerado; depois de aplicar as migrations, gerar de novo e conferir que o diff é só a Ronda.

**Conferido (parcial: falta a Task 9):**
- `npm run check` sem erro (tipos, lint só com os avisos antigos, o `deno check` das 63 funções e a auditoria das dependências). `npx vitest run`: 234 arquivos e 1.914 testes; seis estouraram o prazo ou a guarda da saída (corrigida depois) na máquina lenta, e rodados de novo sozinhos passaram (25 testes).
- Testes novos: `rondaDiaria.test` (6), `rondaSemSaude.guarda` (1), `AdminRonda.test` (2), `FichaRonda.test` (4) e o caso da Ronda em `acessoPainel.guarda`.
- Banco, em transação desfeita no projeto de produção (rollback em todas, nada gravado): o professor de referência (gestor muda 2 alunos, de novo 0, professor recusado com P0001, 1 linha de auditoria); as tabelas (12 scripts padrão, objeção sem texto e comentário vazio recusados pelo `check`, recepção sem inclusão em itens e scripts, gestor grava o script da academia); a geração (20 itens na primeira, 0 na segunda, nenhum item de tarefa do mentor nem de saúde, o lead novo do gatilho uma vez só mesmo depois da rotina, a rotina registra a execução); o contato (a recepção registra e a tarefa de cobrança fecha com o desfecho e o `concluida_em` do gatilho, dia anterior, objeção vazia e retorno no passado recusados com P0001, o professor vê 2 de 3 itens e é recusado no item de outro, gestor de outra academia não vê nem registra; o professor lê o contato do aluno com vencimento nulo); a anonimização (o item sai, os dois contatos ficam com o texto removido, o aluno anonimizado).
- Defeitos plantados: tirar `not public.tarefa_de_saude(...)` da geração fez `rondaSemSaude.guarda` falhar; `aria-disabled={false}` no WhatsApp fez `FichaRonda.test` falhar. Os dois desfeitos.
- **Task 9 (autorizada pelo responsável em 25/11):** as quatro migrations aplicadas em produção, na ordem, e registradas em `schema_migrations`. A primeira Ronda, rodada na mão, gerou 20 itens: na Ponto Alto, 11 renovações, 3 pós-vendas, 2 interessados novos, 2 mensalidades e 1 aniversário; na Methodos Vitae, 1 mensalidade. A rotina `arke-ronda-diaria` ficou agendada para `15 8 * * *`; as quatro funções internas, sem EXECUTE para o PUBLIC; os 12 textos padrão estão no banco. Os tipos foram gerados de novo (a parte da Ronda bate com a escrita à mão) e o retrato `supabase/historico/` foi renovado. `npm run check` passou sem erro depois disso.
- **Prova de tela na Ponto Alto** (o app do branch rodando local contra o banco de produção, porque a prévia da Vercel pede login da Vercel):
  - A gestora, no computador, abre a Ronda com 19 itens nos quatro grupos e escolhe "Mensalidade atrasada". Na ficha da aluna, o script abre com o nome e a academia, e o WhatsApp monta o `wa.me/55…` com o texto.
  - O contato por ligação é registrado: o Objetivo do dia vai de 0 para 1 de 19, a fase de 0/2 para 1/2, o sinal de feito aparece, o histórico mostra o contato e a tarefa de cobrança fica `concluida` no banco.
  - O dia anterior abre só para consulta.
  - O professor, no celular, abre a Ronda dele sem o filtro de professor. Como ninguém na demonstração tem professor de referência, ele vê os itens gerais.
  - Nenhum erro de página. O último acesso e o vencimento aparecem como "—" porque a aluna da demonstração não tem acesso pela catraca nem mensalidade em aberto, como o banco confirma.

## CRM da Visão Master: três frentes, temperatura e a Ronda da ArkeFit (27/11/2026)

**Por quê.** As vendas da ArkeFit começam agora, em três frentes: academias (B2B), pessoa física (o Método direto) e profissionais autônomos. A equipe comercial precisa abrir o dia sabendo com quem falar e por quê, e ver o resultado sem planilha. Especificação em `docs/superpowers/specs/2026-11-27-crm-visao-master-design.md`; plano em `docs/superpowers/plans/2026-11-27-crm-visao-master.md`. A Letícia ficou de fora por decisão do responsável: nada muda no agente, no acionamento, no e-mail nem no que ela lê.

**O que entrou.**
- `leads_comerciais` ganha `frente`, `tipo_negocio`, `registro_profissional` (CREF), `responsavel_id` (nasce com quem criou), `apresentacao_em` e `valor_mensal`; a academia é obrigatória só na frente academia (20261474010000). "Demo agendada" vira "Apresentação agendada".
- A temperatura (0 a 100: quente, morna, fria) é uma regra pura (`src/lib/temperaturaLead.ts`) com espelho em SQL (`temperatura_lead_comercial()`); `temperaturaLead.espelho.guarda` confere peso a peso (20261475010000).
- A Ronda da ArkeFit: `ronda_arkefit_itens`, `contatos_comerciais` e `ronda_arkefit_scripts`, com uma regra por operação e a restritiva das duas etapas; a rotina `gerar_ronda_arkefit` (cron `arke-ronda-arkefit`, 08:20 GMT, sem engolir erro); o contato só por `registrar_contato_comercial`; os números por `numeros_crm_arkefit` (security invoker); a saída do aluno alcança a Ronda (20261476010000 e 20261477010000).
- Telas: o Pipeline com abas por frente, filtros de responsável e temperatura, registro e histórico de contatos na ficha, e o ganho de cada frente (pessoa física abre a venda do Método preenchida; profissional, o cadastro); `/superadmin/ronda` em kanban, com os números do dia e do período e os roteiros.

**Decisões fora da especificação (o caminho mais simples).**
- O item guarda `nome` e `telefone` do alvo: o Comercial não lê `organizations` pelo RLS, e o aluno do Método direto entra só com nome, telefone e motivo neutro.
- `valor_mensal` no lead: a receita nova precisava de um valor ligado ao lead, e não há ligação entre o lead e a organização ou a assinatura criada.
- O contato também se registra pelo lead (a ficha do Pipeline), para o lead que entrou hoje; não há gatilho de lead novo na Ronda, para nada mudar no caminho de gravação do `lead-site`.
- "Cai de faixa para fria": lead aberto, frio, há 7 dias ou mais sem contato e sem item `lead_esfriando` depois do último contato (uma vez por esfriamento).
- A apresentação marcada move para `demonstracao` só a partir de `novo` e `qualificacao`; em negociação, só grava a data.
- Pós-implantação conta da criação da organização; fictícia e Método direto ficam fora das fases de cliente.
- O contato do site e o que a Letícia já acionou ficam sempre na frente academia (`leads_comerciais_leticia_na_academia_check`): o e-mail dela usa o nome da academia. O cartão só mostra a Letícia na frente academia.
- O retorno é visto pelo Comercial e por quem o agendou.

**Conferido (sem aplicar nada em produção):**
- Banco, em transação desfeita no projeto de produção: as frentes (pessoa física sem nome, academia sem academia, tipo fora da academia e site fora da academia recusados; responsável nasce com quem criou; 3 responsáveis; sem área recusado); os 14 casos de temperatura dão o mesmo número em SQL e no TS, e as faixas 39/40/69/70; o RLS por nível (o Comercial vê as 6 fases do teste, o Suporte só pós-implantação e o retorno dele, o Financeiro só a mensalidade, sem nível e sem as duas etapas nada; só o Sócio altera roteiro; ninguém grava item direto); a rotina (11 itens na primeira rodada, 0 na segunda; cada fase de vendas com o lead certo; homologação vencendo e Método direto num teste à parte; o esfriamento não repete no dia seguinte; o retorno vai para quem agendou); o contato (apresentação marcada move o lead e marca o item; negociação fica; retorno de hoje nasce na hora com o nome e o telefone; dia anterior, retorno no passado, comentário vazio e apresentação em academia recusados; sessão sem duas etapas recusada; o Suporte não registra em lead e registra na pós-implantação; os números com dados sintéticos); a saída do aluno (o item sai, o contato fica com o texto removido). O corpo de `anonimizar_dados_do_aluno` em produção bate pelo md5 com o de 20261472010000, base da nova versão.
- Testes novos: `temperaturaLead.test` (10), `temperaturaLead.espelho.guarda` (4), `rondaArkefit.test` (10), `rondaArkefitSemSaude.guarda` (4), `crmComercial.test` (3 novos), `VenderMetodo.test` (2), `SuperAdminRonda.test` (3), `SuperAdminComercial.test` (1 novo).
- Falta: aplicar as quatro migrations, gerar os tipos de novo, publicar `assistente-academia` (o índice da Central mudou) e a prova de tela (um lead de cada frente criado, trabalhado e ganho; a Ronda com os números), no computador e no celular.

**A subida do CRM da Visão Master (30/11/2026):** o responsável simplificou o fim para começar as vendas: sem a revisão por outro agente, com a conferência rápida das regras de acesso. Foram conferidos:
- a leitura por área (comercial, suporte e financeiro só nas fases deles);
- a restritiva das duas etapas;
- a RPC conferindo a área e as duas etapas;
- a rotina sem engolir erro;
- `anonimizar_dados_do_aluno` igual à de `20261472010000`, mais o bloco da Ronda da ArkeFit.

As migrations `20261474010000` a `20261477010000` foram aplicadas com autorização. Depois, os tipos foram gerados de novo, o `supabase/historico/` renovado e o `assistente-academia` publicado com os artigos novos.

**Conferido:**
- **Em transação desfeita, antes de aplicar:** a primeira Ronda da ArkeFit gerou 2 itens (1 lead novo e 1 academia em risco), e a segunda vez gerou 0. Os 4 leads atuais ficaram na frente academia, e a rotina ficou agendada para `20 8 * * *`.
- **Verificação:** `npm run check` sem erro (o `deno check` passou nas 64 funções e a auditoria não achou vulnerabilidades).
- **Falta:** o teste manual do responsável em produção.

## A Ronda e o Funil das academias com números (01/12/2026)

**Por quê.** O responsável achou que a Ronda Diária das academias "aparece com muito pouca informação": faltavam gráficos estilo BI para ler o resultado rápido. O desenho aprovado leva para as academias o que já funciona no CRM da Visão Master (kanban, temperatura e números), reaproveitando a regra e os componentes de lá.

**O que entrou.**
- **Ronda Diária** (`AdminRonda`):
  - O kanban (Interessados, Vendas e renovação, Fidelização, Retornos, cada coluna com feitos/total) no lugar das três colunas. O cartão traz o nome, a fase, o motivo neutro, a temperatura (no interessado), o sinal de contatado, o WhatsApp do aparelho com o script e Registrar. A ficha (`FichaRonda`, a mesma) abre num Sheet. No celular, as colunas rolam de lado com encaixe dentro do quadro, e a página não rola para o lado.
  - No topo da aba Hoje: o Objetivo do dia em anel, os contatos do dia por canal em barras, a conversão de 30 dias (novos → aula experimental → matriculados, com a %) e os retornos de hoje e amanhã.
  - A aba Resultados (7 ou 30 dias, recharts), cada gráfico com a conclusão no título: o funil do período, os contatos por dia, a tabela por pessoa (contatos, itens feitos, objetivo próprio e matrículas), os motivos de perda, as objeções e as origens com a conversão de cada uma.
  - O filtro "Só os meus" junto com o de professor e a data; os scripts e a regra de quem vê o quê não mudaram.
- **Funil de vendas** (`AdminFunil`): a temperatura e os dias na etapa no cartão; os filtros por temperatura e origem; no topo, leads abertos, quentes, conversão em 30 dias e tempo médio até a matrícula.
- **Menu:** a Ronda Diária logo depois do Funil de Vendas.
- **Banco** (20261484010000, não aplicada):
  - `leads.etapa_desde`, carimbada por `trg_leads_etapa_desde` (na inclusão e na troca de etapa; sem troca, fica o valor de antes, e ninguém escreve pela API). Os atuais recebem o `updated_at`, com o gatilho do `updated_at` desligado durante o preenchimento para não mudar a ordem do Funil.
  - `numeros_ronda_academia(_organization_id, _inicio, _fim)`, `security invoker`, um `jsonb` com todas as seções (uma ida ao banco).

**Decisões no caminho.**
- **A temperatura do lead da academia** é a mesma regra e os mesmos pesos do Pipeline (`temperaturaDoLeadAcademia` em `temperaturaLead.ts`): Em contato pesa como qualificação, Aula experimental como apresentação agendada, e a aula experimental conta como a apresentação. Indicação é a origem que começa por "indica", a mesma conta de `gerar_ronda_do_dia`. **Sem espelho em SQL:** a rotina da Ronda não usa a temperatura.
- **O funil é por safra:** os leads que entraram no período, quantos chegaram à aula experimental *ou além* (a aula marcada, ou a etapa experimental, negociação ou matriculado) e quantos estão matriculados. Contar "ou além" mantém as barras afinando, porque há quem se matricule sem aula. As matrículas por pessoa e o tempo até a matrícula contam quem virou aluno no período (`etapa_desde`).
- **"Objetivo do dia cumprido" por pessoa** virou duas colunas: os itens que a pessoa fechou e o objetivo próprio (os itens que eram dela, do professor de referência, feitos sobre o total). A meta por colaborador ficou fora, como pedido.
- **A renovação ficou de fora.** A matrícula não tem fim de ciclo: o plano trimestral, semestral ou anual segue ativo depois do ciclo, e nada marca "renovou". Contar quem seguiu ativa como renovação seria um número inventado.
- **Os nomes da tabela por pessoa** vêm de `nomesDosUsuarios` (o RLS de quem pede).
- **Antes da migration, a tela funciona:** `lerComEtapaDesde` lê sem a coluna quando ela não existe, e os dias na etapa contam do `updated_at`, de onde a migration preenche os atuais. **Dependem da migration** a conversão de 30 dias (no topo da Ronda e do Funil), o tempo até a matrícula e a aba Resultados, que leem `numeros_ronda_academia` e mostram `<ErroAoCarregar>` até ela subir. O kanban, os canais, os retornos, a temperatura e os filtros funcionam já. O caminho sem a coluna sai depois (comentário `ponytail:` em `consultas.ts`).
- **A lista do Funil** passou a ler todas as linhas (`todasAsLinhas`; era `.limit(500)` sem tratar o erro) e trata o erro da consulta.
- **O script do WhatsApp no cartão** usa a consulta da aba Scripts (`useScriptsRonda`, extraída de `ScriptsRonda`), com a mesma chave.

**Um defeito no caminho.** `somarDias` fazia a conta com `toISOString().slice(0, 10)`, que o `dataBrasilia.guarda` proíbe; passou a montar a data pelas partes UTC, como `somarMeses`.

**Conferido** (sem aplicar nada em produção):
- **Banco, em transação desfeita no projeto de produção** (rollback em todas; depois, a coluna, as duas funções e os leads de teste conferidos ausentes):
  - o preenchimento deixou 0 nulos, 0 `updated_at` alterados e `etapa_desde` igual ao `updated_at` em todos;
  - a inclusão carimba agora mesmo com valor mandado; a alteração sem troca de etapa mantém o valor de antes; a troca carimba;
  - os números com dados de teste: funil 5 → 1 → 1, 1 matrícula com 10,0 dias, "Preço" e " preço" no mesmo motivo (2), "Preço alto" e "preço alto " na mesma objeção (2), "Instagram" e "instagram " na mesma origem (2, 1 aluno);
  - por pessoa, cada contagem bateu (o professor: 1 item feito, 1 de 1 próprio, 1 matrícula);
  - o professor vê 107 itens de 108 (sem o item de outro professor), e numa academia que não é dele, tudo zero.
- **A Ponto Alto real, em 30 dias:** 1 interessado novo, 102 itens da Ronda com 1 feito, 1 contato. Com 24 leads e 72 contatos sintéticos em transação desfeita: funil 25 → 8 → 4, 15,0 dias até a matrícula.
- **Testes novos:** `temperaturaLead.test` (+5, a academia), `rondaDiaria.test` (+4, os números), `AdminRonda.test` (4, o kanban e os números de hoje, no lugar dos 2 das colunas), `ResultadosRonda.test` (1, as conclusões nos títulos).
- **Defeito plantado:** Em contato pesando como novo fez 3 testes de `temperaturaLead.test` falharem; desfeito.
- **Tela,** o app do branch local contra o banco de produção, na Ponto Alto, com toda escrita barrada pela prova (nenhuma tentada) e a resposta de `numeros_ronda_academia` vinda da própria função rodada em transação desfeita:
  - a gestora no computador: a Ronda com 14 itens nos quatro grupos, os números de hoje, a ficha no Sheet e os Resultados de 7 e 30 dias (os reais, quase vazios, e os sintéticos); o menu com a Ronda depois do Funil;
  - o Funil com a temperatura e os dias na etapa em cada cartão aberto (todos frios: a demonstração não tem contato registrado e os leads estão parados há 57 dias) e o filtro Fria;
  - o professor no celular, sem o filtro de professor; a gestora no celular, o Funil e a ficha. A página não rolou para o lado em nenhuma das três telas; nenhum erro de página.
- `npm run check` sem erro (os tipos, o lint com os 142 avisos antigos, o `deno check` das 64 funções e a auditoria sem vulnerabilidades). Os testes ligados (`npx vitest run` com os novos, os da Ronda e do Funil e as guardas `rondaSemSaude`, `estadoVazio`, `acessibilidade`, `numeros`, `chavesDeCache`, `paginar`, `migrations`, `historicoBanco`, `pacoteInicial`, `colunasConsultas`, `dataBrasilia`, `acessoPainel` e `modoEssencial`): 20 arquivos e 123 testes. No caminho, mover `useScriptsRonda` para fora de `ScriptsRonda.tsx` tirou o aviso novo do fast refresh.
- **Falta:** aplicar a migration 20261484010000, gerar os tipos de novo (os da migration foram escritos à mão), renovar o `supabase/historico/` e publicar `assistente-academia` (os artigos da Ronda e do Funil mudaram).

## Módulo Parceiro: academias que indicam alunos para o Método (01/12/2026)

**Por quê.** A ArkeFit aborda academias de bairro e faz um dia de avaliações dentro delas (o Mapa ARKE e a Leitura Postural). Cada avaliado vira lead da pessoa física, indicado pela academia; o indicado que compra o Método rende à academia uma comissão recorrente. A academia entra no mesmo painel, vê os indicados e os ganhos, e conhece o sistema por dentro. O dia também gera volume para calibrar o leitor de postura. Especificação em `docs/superpowers/specs/2026-12-01-modulo-parceiro-design.md`; plano em `docs/superpowers/plans/2026-12-01-modulo-parceiro.md`.

**O que entrou.**
- **Banco** (três migrations, não aplicadas):
  - `20261486010000_modulo_parceiro`: `organizations.parceira`, a comissão, a forma de recebimento e a chave PIX (só pelas funções do Sócio, `definir_comissao_parceira` e `definir_recebimento_parceira`, com auditoria; nem o Sócio por update direto); `dias_de_avaliacao` (área Comercial, com o código do link); `leads_comerciais.parceira_id`, `dia_avaliacao_id`, `aluno_id` e a origem `parceira`; `alunos.parceira_id`; a trava na assinatura (`parceira_id`, a porcentagem e a forma); `comissao_parceira()` e `comissoes_parceira`, gravada pelo gatilho `after insert or update of status` em `pagamentos` (a mesma transação do webhook, que já confere a gravação do pagamento); o estorno marca a comissão; as funções da parceira (`indicados_da_parceira`, `dias_da_parceira`) e do Comercial (`parceiras_da_arkefit`, com o dinheiro só para o Financeiro e o Sócio); o link do dia (`obter_dia_avaliacao_publico`, `gravar_mapa_publico_do_dia`) e o aceite do dia (`mapa@2026-12-01.dia`, com a linha do hash); `aderir_metodo_pela_arkefit` com o lead, que liga o aluno à parceira.
  - `20261487010000_repasse_parceira`: `repasses_parceira`; `gerar_repasses_parceira()` na rotina `arke-repasses-parceira` (todo dia às 12h GMT; só cria, a partir de `dia_repasse_parceira`, chave nova com faixa de 1 a 28); a conferência e o segurar do Sócio; a reserva, o registro e o aviso da transferência (só a service role); `ganhos_da_parceira()`.
  - `20261488010000_postural_lead_comercial_e_calibracao`: `leituras_posturais.lead_comercial_id` (sem foto, área Comercial, depois do Mapa de adulto do lead) e `conferencias_posturais`, com `calibracao_leitor_postural()`.
- **Dinheiro:** a conta da comissão em três lugares (`comissao_parceira()`, `src/lib/comissaoParceira.ts`, `asaas-create-subscription/fluxo.ts`), com os mesmos casos em `comissaoParceira.test.ts`. A assinatura do indicado com parceira de split sai com o split percentual; a de repasse, sem split, com a porcentagem travada. A transferência PIX só pela edge function nova `parceira-repasse-transferir` (Sócio verificado, reserva no banco antes do Asaas, referência do repasse e da tentativa); o webhook trata os avisos `TRANSFER_*`.
- **Telas:** o painel da parceira (Indicados, Ganhos com o selo do Asaas, Dias de avaliação e a vitrine; o resto do menu com cadeado leva à vitrine, e a entrada vai aos Indicados); a Visão Master → Academias parceiras (Parceiras, Dias de avaliação com o link e o **QR Code em tela cheia**, Repasses do mês só do Sócio) e → Calibração da postura; no Pipeline pessoa física, o **QR Code** do link geral ao lado de "Copiar link do Mapa", o canal "Academia parceira" e o botão da Leitura Postural do lead; a venda do lead ganho passa o lead; na revisão de qualquer leitura, o concordo / não concordo por achado; o Mapa público lê `?dia=` e mostra a linha do aceite com a parceira.
- **Guardas novas:** `parceiraSemSaude.guarda` e `repasseParceira.guarda`; as duas tabelas do servidor em `rlsSemRegra.guarda`.
- **Central de Ajuda:** `parceira-indicados`, `parceira-ganhos`, `vm-parceiras` e `vm-calibracao` novos; `vm-comercial` com o QR, o canal da parceira e a leitura postural; o índice do assistente gerado de novo.

**Decisões onde a especificação era omissa.**
1. **Sem o plano B2B `parceiro`:** acrescentar valor ao enum `plano_b2b` mexe nos preços, no site e nas guardas dos planos. A marca é `organizations.parceira`, com `valor_mensal_b2b = 0`, limite 0 e implantação concluída na criação (`criar-organizacao-superadmin` com `parceira: true`, plano `custom`).
2. **Parceria ativa é o status da organização** (`ativo`, ou `trial` para a homologação no sandbox). Desativar é mudar o status na ficha. No split, a assinatura já criada no Asaas segue com o split até ser trocada: a linha da comissão registra o que o Asaas fez. No repasse, parceria parada não gera comissão.
3. **A forma de recebimento fica travada na assinatura**, junto com a porcentagem: sem isso, trocar de split para repasse pagaria a mesma mensalidade duas vezes.
4. **Repasse sem chave PIX acumula:** a assinatura trava a comissão, e a transferência só sai com a chave. Split sem carteira não trava nada (sem comissão retroativa, como pede a especificação).
5. **A comissão é gravada por gatilho em `pagamentos`**, e não por código novo no webhook. A regra do banco ("gatilho do dinheiro que entrou é `after insert or update`") cobre a cobrança que nasce confirmada e a conferência diária, e a gravação vai na mesma transação que o webhook já confere com `exigir`.
6. **A base da comissão é o valor da mensalidade.** O split percentual do Asaas pode incidir sobre o líquido; o roteiro do sandbox imprime as duas contas, mas não chegou a confirmar (ver Falta).
7. **Teto da comissão em 50%**, contra erro de digitação.
8. **A chave PIX é do Sócio**, pela tela Parceiras, e vai à auditoria só com os 4 últimos caracteres. Não há e-mail de aviso: só o Sócio a muda, e a trilha registra.
9. **A carteira da parceira de split** se conecta pelo caminho que já existe (a ficha da organização, `asaas-conta-academia`), que já confere, audita e avisa.
10. **O balcão "com o mesmo efeito"** é a equipe abrir o link do dia num aparelho da academia ou mostrar o QR Code: a origem `parceira` entra só pelo servidor.
11. **A saída do aluno mantém a comissão:** `pagamento_id` vira nulo (`on delete set null`), e o id do Asaas fica na linha.
12. **O link do dia é uma função nova** (`gravar_mapa_publico_do_dia`), sem redefinir `gravar_mapa_publico`.
13. **A calibração é da área Mentoria** (a equipe técnica; o Sócio abre tudo). Quem confere uma leitura: quem atende a saúde na academia, o mentor do aluno do Método ou o Comercial no lead comercial. O aluno lê a leitura dele, mas não confere. O voto muda e não se apaga.
14. **A autoleitura da postura no celular da pessoa** ficou para a próxima entrega (pedido do responsável). O dia já tem o código e o lead, que é o que ela vai usar.
15. **`parceira_id` fica fora das colunas do Pipeline:** o canal `parceira` e o nome no detalhe da origem já marcam o indicado, e a tela publicada não passa a ler coluna nova.

**Ordem da subida.** As migrations antes do app: o app novo lê `organizations.parceira` no vínculo (`AuthContext`), chama `aderir_metodo_pela_arkefit` com `_lead_comercial_id` e lê `conferencias_posturais` na revisão. Com o app na frente do banco, o vínculo de todo mundo falha.

**No caminho.** Um `git commit -a` levou junto `docs/INTEGRACAO_PRIME.md`, que não é desta entrega; o commit foi refeito sem ele. A conta do sandbox não abre subconta (403), e as subcontas antigas estão com a carteira bloqueada, então o split não pôde ser criado. A transferência PIX foi recusada pela permissão da chave. O Vite da prova de tela caiu por falta de recursos com o `npm run check` rodando junto.

**Conferido:**
- **Em transação desfeita** (três pedidos, cada um terminando em `raise exception`): o link do dia criou o lead com a origem `parceira`, a parceira e o dia, e o Mapa com o aceite `2026-12-01.dia` e o hash; a mensalidade confirmada de 199,90 a 12,5% gravou 24,99, e o estorno a marcou; os casos de `comissao_parceira` (24,99; nula sem porcentagem, parada e sem valor; 5,00; 11,55) são os do teste. A gestão da parceira leu 1 indicado e 1 dia, e 0 linhas de `leads_comerciais`, `mapas`, `mapa_respostas`, `leituras_posturais` e `dias_de_avaliacao`; `comissoes_parceira`, a outra organização, a comissão e o update direto foram negados. O Sócio definiu a comissão e a chave (2 linhas na auditoria), e o update direto dele foi negado. O repasse: antes do dia, 0; no dia, 1 repasse de 20,00; de novo, 0; a reserva recusou o valor errado e o gestor, a primeira passou e a segunda foi recusada; o aviso marcou pago, e o repetido não mudou nada; o estorno depois do pago deu o saldo devedor de -20,00 no mês seguinte; a rotina ficou agendada; a gestão viu os ganhos e não a conferência nem a tabela, e a API não reserva. A postura: a leitura do lead comercial nasceu com o aceite `2026-12-02`, a foto e o achado falso foram recusados, dois votos deram 100% em cada achado, e a parceira não leu a leitura, o voto, o Mapa nem a calibração.
- **Sandbox do Asaas** (`npm run sandbox:parceira`): a regra monta o split percentual; o Asaas aceitou o formato e recusou as carteiras ("bloqueada"), e a conta não abre subconta nova (403); a transferência foi recusada com HTTP 403 ("A chave de API fornecida não possui permissão para realizar operações de saque via API"). O que a conta precisa está em `docs/INFRAESTRUTURA.md`.
- **Tela:** numa bancada local (o Vite com os componentes reais e o cliente do Supabase trocado por dados montados no navegador, porque as tabelas e funções novas não estão no banco; nada foi gravado em produção), no computador (1366) e no celular (390): Indicados, Ganhos (com o selo do Asaas), Dias de avaliação, a vitrine e o menu com cadeados; Academias parceiras (com o aviso do split sem carteira), Dias de avaliação, o QR Code em tela cheia, a confirmação da transferência e a Calibração; o Mapa público com `?dia=` e a linha do aceite com a parceira. A primeira rodada achou as abas de Parceiras rolando para o lado no celular e o "Dezembro De 2026" do Ganhos; corrigidos, a segunda rodada passou sem erro de página e sem rolagem lateral. O login real na Ponto Alto não foi feito: o app novo lê `organizations.parceira`, que ainda não existe no banco (ver a ordem da subida).
- **Defeito plantado:** sem a conferência da gestão em `indicados_da_parceira`, `parceiraSemSaude.guarda` falhou; com `const socio = true` na função do repasse, `repasseParceira.guarda` falhou. Os dois voltaram e passaram.
- **Verificação:** `npm run check`: os tipos sem erro, o lint com 0 erros (144 avisos), o `deno check` das 65 funções e a auditoria do app sem vulnerabilidades; a auditoria do Gateway (`packages/gateway`, que esta entrega não toca) acusou 3 altas no `ws` (via `socket.io-client`), um aviso novo do npm. Os testes ligados: 46 arquivos e 427 testes (as guardas pedidas e as novas), mais a Central de Ajuda (10) e a regra da tela da parceira.
- **Falta:** aplicar as migrations `20261486010000`, `20261487010000` e `20261488010000` **antes** de publicar o app, gerar os tipos de novo (os desta entrega foram escritos à mão), renovar o `supabase/historico/`; publicar `parceira-repasse-transferir`, `asaas-create-subscription`, `asaas-webhook`, `mapa-publico`, `criar-organizacao-superadmin` e `assistente-academia`; na conta Asaas de produção (e no sandbox), a permissão de saque via API, o mecanismo de segurança de saques e os eventos `TRANSFER_*` no webhook; provar o split percentual com uma carteira ativa (e confirmar se a base é o valor ou o líquido); confirmar o imposto do repasse com o contador antes de oferecer; o `ws` do Gateway.

## Método como cortesia, para teste (03/12/2026)

A venda do Método na Visão Master ganhou "Cortesia, sem cobrança (para teste)". O aluno é cadastrado e o Método é ativado pela mesma `aderir_metodo_pela_arkefit`, mas a assinatura no Asaas não é criada. Funciona porque o plano sai da ativação e do nível (`plano_do_aluno`), e não da assinatura. Pedido do responsável, para dois testadores. Conferido: `tsc` e os testes da pasta da Visão Master.

## Personal como parceiro (14/12/2026)

O Jean vai oferecer a parceria a um grupo de personais (pessoa física): o personal indica, a ArkeFit atende e ele ganha a comissão recorrente, como a academia parceira.

- **O que já servia:** a parceira é uma organização, a conta própria no Asaas aceita CPF (o autônomo, com a data de nascimento), o repasse por PIX aceita chave CPF, o recibo da pessoa física já estava em Ganhos e o link do dia de avaliações não vence com a data.
- **O que mudou:** a linha do aceite do Mapa pelo link do dia dizia "A {parceira}, onde você está sendo avaliado", que só serve para academia. A linha nova ("{parceira}, parceira da {academia} nesta avaliação, verá só...") serve aos dois; a versão subiu para `2026-12-14.dia`, com o hash em `20261507010000`. O título do Mapa passou de "na {parceira}" para "com {parceira}", e o cadastro diz "Academia ou personal".
- **Conferido:** o teste do hash (`consentimentoMapa.test.ts`) bate o texto com a linha da migration; o banco devolve a versão nova e o hash dela.
