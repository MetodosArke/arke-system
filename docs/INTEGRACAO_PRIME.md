# Integração com o Prime: prospecção de academias

Este é um roteiro para o Claude construir, neste repositório, o lado ArkeFit da prospecção de academias. Siga também o `CLAUDE.md` da raiz e o de `supabase/functions/`, que valem antes deste arquivo.

## Objetivo

A equipe da ArkeFit prospecta academias **de dentro do ArkeFit**, na Visão Master. O trabalho pesado fica no Prime, o sistema da Icon Prime:
- a base de ligações;
- a Roberta, assistente de voz que liga para as academias;
- o WhatsApp oficial da ArkeFit, ligado pela conexão da Icon Prime, com a IA que conversa com quem aceitou.

O ArkeFit **não** guarda a base, não liga e não fala com a Meta. Ele **mostra e opera** tudo pela API do Prime e recebe os avisos.

Por enquanto o uso é só **vender o ArkeFit para academias**. Oferecer o Prime para as academias clientes fica para depois: não construa isso agora.

## O que já existe do lado do Prime

A documentação completa está no repositório da Icon Prime, em `docs/contexto/api-parceiro.md`.

- **URL base:** `https://iconprime.com.br/api/v1`
- **Chave:** é da empresa `arkefit` no Prime e vai em `Authorization: Bearer prime_...`. O André gera a chave no `/admin` do Prime. Ela só dá acesso aos dados da ArkeFit e aceita 120 pedidos por minuto.
- **Respostas:** sempre JSON, com `{ ok: true, ... }` ou `{ ok: false, erro }`.

| Método e rota | Para quê |
|---|---|
| `GET /base/resumo` | Quantas academias há em cada status |
| `GET /base?status=&segmento=&cidade=&cnpj=&desde=&limite=&cursor=` | Lista a base. `proximo` é o cursor da página seguinte. Com `desde`, vem só o que mudou desde a data, em ordem de resultado |
| `POST /base` | Sobe academias, até 1000 por envio. Corpo: `{ base, segmento, empresas: [{ cnpj, nome, telefone, telefone2?, celular?, cidade?, bairro?, segmento?, email?, site?, instagram? }] }`. CNPJ repetido não duplica. A resposta traz `recebidas`, `novas`, `ja_existiam` e `recusadas` com o motivo |
| `GET /contatos?origem=ligacao&desde=&limite=&cursor=` | Contatos do CRM. `origem=ligacao` traz quem aceitou na ligação |
| `GET /contatos/:id` | O contato e a conversa do WhatsApp: `estado`, `janela_aberta` e as mensagens, com `de` igual a `contato`, `ia` ou `equipe` |
| `POST /contatos/:id/mensagens` `{ texto }` | Manda texto pelo WhatsApp da ArkeFit. Só funciona com a janela de 24 h aberta; fora dela a resposta é 409 `janela_fechada`. A conversa passa para a equipe e a IA para |

Os status da base são:
- `livre`: ainda não foi para a fila;
- `na_fila`;
- `nao_atendeu`;
- `caixa_postal`;
- `retornar`, com `retornar_em`;
- `aceitou`, com `contato_id`;
- `sem_interesse`;
- `numero_errado`.

A `anotacao` traz o resumo de cada ligação, escrito pela Roberta.

**Avisos do Prime:** um POST JSON no endereço que o André cadastrar no menu **Integrações** do Prime da ArkeFit (`/plataforma/integracoes`), entrando como dono.
- **Corpo:** `{ id, evento, quando, empresa, dados }`.
- **Cabeçalhos:** `X-Prime-Evento` e `X-Prime-Assinatura`, que vale `sha256=` mais o HMAC-SHA256 do corpo cru, feito com o segredo da integração.
- **Eventos:** `ligacao_resultado` (cada ligação, menos "não atendeu", com o contato quando aceitou), `mensagem_recebida`, `contato_novo`, `conversa_passada` e `horario_marcado`.
- **Novas tentativas:** o Prime tenta de novo em 1 min, 10 min, 1 h e 6 h se a resposta não for 2xx.

## O que construir

### 1. Segredos

Dois segredos nas Edge Functions, `PRIME_API_KEY` e `PRIME_WEBHOOK_SEGREDO`. **Nunca** com prefixo `VITE_`, nunca no navegador e nunca no repositório. Registre os nomes, sem valor, em `docs/INFRAESTRUTURA.md`.

### 2. Edge Function `prime-prospeccao`

É o proxy autenticado: só a equipe ArkeFit, com o acesso da Visão Master (veja `_shared/acessoArkefit.ts`), pode chamar. Ela recebe `{ acao, ... }` e repassa ao Prime com a chave:
- **Ações:** `resumo`, `listar_base` (com os filtros e o cursor), `subir_base` (o lote já montado, até 1000 por vez), `listar_contatos`, `ver_contato` e `enviar_mensagem`.
- **Validação:** confira a entrada antes de repassar e use o padrão de erro do repositório (`_shared/erroServidor.ts`).
- **Erros do Prime:** o 409 `janela_fechada` volta para a tela como uma mensagem clara, não como erro genérico.

### 3. Edge Function `prime-webhook`

- **Pública, mas assinada:** confere `X-Prime-Assinatura` em tempo constante, sobre o **corpo cru**, antes de fazer o parse. Assinatura errada responde 401.
- **Onde grava:** cada aviso vai numa tabela de plataforma, `prime_eventos`, que fica sem `organization_id` como exceção declarada. Colunas: `id`, `prime_id` único, `evento`, `quando`, `dados` jsonb e `recebido_em`.
  - A tabela nasce com RLS ligado, só a equipe ArkeFit lê, e quem grava é a função, com a service role.
  - `prime_id` repetido é ignorado e responde 200 do mesmo jeito, porque o Prime reenvia.
- **Push:** `ligacao_resultado` com `aceitou` e `mensagem_recebida` mandam push para a equipe ArkeFit (veja `_shared/push.ts`). O push vai com o primeiro nome e a academia, sem telefone.

### 4. Tela "Prospecção" na Visão Master

São quatro abas. Siga os componentes e o estilo das telas vizinhas.
- **Resumo:** um cartão por status (de `/base/resumo`) e os últimos avisos de `prime_eventos`.
- **Base:** tabela paginada por cursor, com filtros de status, segmento, cidade e CNPJ. Cada linha mostra a academia, a cidade, o status, a data e a anotação da Roberta, que abre ao tocar.
- **Aceites:** quem aceitou (`/contatos?origem=ligacao`). Ao abrir, aparece a conversa (`/contatos/:id`), com indicação de quem falou (contato, IA ou equipe). O campo de resposta só fica ativo com `janela_aberta`. Fechada, aparece o aviso: "O contato não escreveu nas últimas 24 h; pela regra da Meta, espere ele responder."
- **Importar:** sobe o CSV do garimpo, `academias-brasil-<data>.csv`, separado por `;`, em UTF-8 com BOM. O CSV fica na máquina do André, fora do repositório.
  - O navegador lê o CSV, filtra e mostra uma prévia. Os lotes de 1000 vão por `subir_base`, com uma barra de progresso, e no fim aparece o total de novas, já existentes e recusadas, com o motivo.
  - **De-para das colunas:** `CNPJ`→`cnpj`; `Nome fantasia`, ou `Razão social` quando estiver vazio, →`nome`; `Município`→`cidade`; `Bairro`→`bairro`; `Tipo`→`segmento` (`Academia` ou `Estúdio de pilates`); `E-mail`→`email`.
  - **Telefone:** o **primeiro celular** de `Celular (provável WhatsApp)` vira `telefone` e entra com `celular: true`, porque a Roberta pede o WhatsApp no mesmo número. Sem celular, vale `Telefone 1`, e o `Telefone 2` vai em `telefone2`.
  - **Filtros antes de subir:** UF e cidade (comece por um recorte pequeno). Por padrão, **tire o Perfil "Rede ou franquia"**, porque o sistema da rede vem da franqueadora, e os sem telefone.
  - **Nome da base:** um nome legível, por exemplo "Academias Sorocaba 2026-11", que o Prime guarda em `base`.

### 5. Testes e prova

- **Testes das funções puras:** de-para do CSV, escolha do telefone, filtro de perfil e conferência da assinatura do webhook, com um corpo e um segredo de exemplo. Use o padrão de testes do repositório (vitest).
- **Prova de ponta a ponta na prévia:**
  1. subir 2 academias de teste;
  2. ver as duas na aba Base;
  3. mandar um aviso assinado para `prime-webhook` e um com a assinatura errada, que deve voltar 401;
  4. ver o aviso no Resumo;
  5. no fim, pedir ao André para apagar as 2 de teste no Prime.

## O que não fazer

- Não mandar mensagem para quem não aceitou. A API só manda dentro da janela de 24 h, e o primeiro contato é sempre a ligação da Roberta. Disparo frio derruba o WhatsApp da ArkeFit e põe em risco o app da Icon Prime, que atende outros clientes.
- Não copiar a base para o banco do ArkeFit. O Prime é a fonte, e o ArkeFit guarda só os avisos.
- Não expor a chave do Prime ao navegador nem a quem não é da equipe ArkeFit.

## O que depende do André (fora do código)

- **Chave:** no /admin do Prime, menu **Empresas** → **ArkeFit** → bloco "API para sistema parceiro" (logo acima de "Equipe"), e pôr em `PRIME_API_KEY`.
- **Avisos:** no Prime da ArkeFit (login do dono), menu **Integrações**: cadastrar o endereço do `prime-webhook`, marcar os avisos e copiar o segredo para `PRIME_WEBHOOK_SEGREDO`.
- **WhatsApp e modelo:** conectar o WhatsApp da ArkeFit ao Prime e aprovar o modelo de retorno da ligação na conta dela. Sem isso, a Roberta não liga pela ArkeFit, porque quem aceita tem de receber o WhatsApp no mesmo minuto.
- **Discador:** ligar o discador da ArkeFit no servidor de voz (`systemctl enable --now discador-arkefit`). Hoje ele está criado e desligado.

## Etapa 2: o Prime embutido no ArkeFit (25/11/2026)

> **Feita em 25/11/2026, e a tela Prospecção da etapa 1 saiu no mesmo dia,** a pedido do André: com o Prime embutido, ela perdeu o propósito. Ficaram a tela Atendimento, a função `prime-prospeccao` só com `abrir_prime`, e o `prime-webhook` com o push. O botão "Abrir conversa" dos aceites saiu junto com a tela.

A decisão do André é o modelo B: o ArkeFit **não copia** o Prime, ele embute o Prime de verdade com a marca da ArkeFit. A ArkeFit é parceira no Prime, com marca, cor e domínio próprios, e as empresas dela já mostram a marca dela no menu do Prime.

### Como embutir

- **Endereço:** o Prime responde em `https://atendimento.arkefit.com.br` (no ar desde 25/11/2026, com certificado; o `url` devolvido por `/api/v1/sessao` já vem nesse domínio). Esse domínio aceita iframe só de `https://app.arkefit.com.br`, `https://arkefit.com.br` e `https://www.arkefit.com.br`. Como é o mesmo site do app, o login funciona dentro do iframe, inclusive no Safari e no PWA.
- **Login por link:** a Edge Function `prime-prospeccao` ganha a ação `abrir_prime`, que chama `POST https://iconprime.com.br/api/v1/sessao` com a chave e o corpo `{ "volta": "/plataforma" }`.
  - Para abrir uma conversa específica, `volta` vale `/plataforma?c=<id da conversa>`.
  - Sem `email`, entra o dono da empresa no Prime. Para entrar como outro usuário, mande o `email` de um usuário ativo dele.
  - A resposta é `{ url, expira_em }`. A URL vale **2 minutos e uma vez só**: peça uma nova a cada abertura e nunca guarde.
- **Tela "Atendimento":** um item no menu da Visão Master. A tela pede o link à função e põe o `<iframe src={url}>` em tela cheia, sem moldura, com `allow="microphone; clipboard-write"` (o microfone é para o Ponto Prime e para o áudio da caixa). Se o iframe voltar para `/plataforma/entrar?erro=link`, peça um link novo.
- **Botão nos aceites:** na aba Aceites da Prospecção, "Abrir conversa" leva à tela Atendimento com o `volta` daquela conversa. O id da conversa vem em `GET /api/v1/contatos/<id do contato>`, no campo `conversa.id` (sem conversa ainda, `conversa` vem `null`: aí o botão abre só a caixa, `/plataforma`).

### Mais para frente: o módulo para as academias

Ainda não construa: fica registrado para não fechar caminho.
- O item "Atendimento" aparece no menu do gestor de cada academia, **travado com cadeado** para quem não contratou. Ao tocar, abre uma tela de apresentação com o botão "Ativar".
- Ativar e pagar cria a academia no Prime pela API de parceiro, que é a próxima etapa da Icon Prime, e a partir daí o item abre o Prime embutido da academia.
- Parar de pagar suspende a academia no Prime pela API, e o item volta a ficar travado.
- O preço do módulo e o repasse à Icon Prime ainda vão ser decididos pelo André.
