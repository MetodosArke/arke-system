# Agente financeiro, etapa 1: observa e avisa

Desenho de 16/12/2026, **aprovado e construído no mesmo dia**. O que saiu diferente está em `docs/registro/agentes.md`.

## Objetivo

Os sócios ficam sabendo do que pede ação no dinheiro da ArkeFit sem precisar abrir o Financeiro todo dia.

**Sucesso:**
- uma pendência nova chega por e-mail no dia em que aparece, uma vez só;
- dia sem novidade não gera e-mail, e a segunda sempre traz o resumo;
- a tela e o e-mail nunca discordam.

## O que ele faz

**1. Confere todo dia, às 9h30.** Depois da conciliação com o Asaas (1h30) e da rotina dos repasses (9h). Procura:

| Item | De onde vem | Novo? |
|---|---|---|
| Mensalidade de academia vencida sem confirmação | `cobrancas_b2b`, com a regra do bloqueio | já na tela |
| Aviso do Asaas com erro nos últimos 7 dias | `asaas_webhook_events` | já na tela |
| Pendência da conciliação | `razao_pendencias` | já na tela |
| Repasse de parceira a conferir ou que falhou | `repasses_parceira` | já na tela |
| Conciliação que não rodou nas últimas 26 horas, ou rodou com erro | `razao_conciliacoes` | sim |
| Academia com mensalidade definida e nenhuma cobrança emitida | `organizations` e `cobrancas_b2b` | sim, hoje só na lista |

**2. Avisa por e-mail, só quando muda.** Um e-mail com tudo o que é novo. O mesmo item volta em dois casos: o prazo venceu, ou a academia chegou ao último dia antes do bloqueio.

**3. Explica.** Cada item diz o que houve, o que pode acontecer e o próximo passo. É texto fixo por tipo, escrito por nós.

**4. Manda o resumo na segunda**, no mesmo e-mail do dia: o que entrou na semana, o que vence nos próximos 7 dias, o que está em atraso, os repasses, as pendências abertas e resolvidas e **o que mudou em preço, repasse e configuração de cobrança**, com quem mudou. Sai também na semana zerada, para o silêncio não ser confundido com defeito.

## O que ele não faz

- Não fala com academia, parceira nem aluno.
- Não move dinheiro nem muda valor: nada de transferir, estornar, cobrar, dar desconto, mudar preço ou fechar o mês.
- Não escreve no razão e não fecha pendência.
- Não acompanha cobrança de aluno, que já tem rotina própria.

## Decisões propostas

1. **Sem IA nesta etapa.** São seis tipos de item, e a causa já vem da regra que o achou. O texto fixo não erra conta, não custa e não manda dado a ninguém. A IA entra se aparecer caso real que o texto fixo não explique.
2. **Uma definição só.** `situacao_financeira()` no banco devolve os itens com a chave, o tipo, o valor, o prazo e o estado; a tela e o agente leem dela. Hoje a conta é feita na tela, e uma cópia no agente um dia diria outra coisa. O repasse só volta para o Sócio. Se a função falhar, a tela mostra o erro, nunca "Em dia".
3. **Só os sócios recebem** (`emails_superadmin`). Incluir o nível Financeiro depois é trocar por `emails_da_area('financeiro')`, sem os repasses.
4. **Assina "Equipe Financeira da ArkeFit"**, como a Letícia e o Bruno assinam como equipe.
5. **Nasce desligado**, com o interruptor na "Situação de hoje". Só o Sócio liga, e a troca vai à auditoria. Com o agente desligado, a tela funciona igual.

## Na tela

A "Situação de hoje" ganha:
- a explicação de cada item, ao abrir;
- desde quando o item está ali ("novo hoje", "há 3 dias");
- uma linha do agente: ligado ou desligado, a última conferência e o último aviso enviado.

Sem tela nova e sem aba.

## Por dentro

- **Função** `agente-financeiro`, no molde da `vigia-resumo`: o token das rotinas, `servir`, `registrarExecucao`, `resumoDoErro` no log e chave de idempotência por dia no Resend.
- **Tabela** `agente_financeiro_itens`: chave do item (única), tipo, visto desde, visto por último, avisado em, motivo do aviso e resolvido em. Item que some é marcado como resolvido; se voltar, avisa de novo. O aviso é reservado antes do envio, e a falha do Resend solta a reserva. RLS: a área Financeiro lê, menos os repasses; só o servidor grava.
- **Configuração** `agente_financeiro_ativo`, com faixa de 0 a 1, e `definir_agente_financeiro()`, só do Sócio com as duas etapas.
- **Rotina** `arke-agente-financeiro`, `30 12 * * *` (GMT). Se ela parar, o alerta de rotinas que já existe avisa.
- **No e-mail:** nome de academia, valor e prazo. Nunca dado de aluno, chave PIX, CPF ou nome da parceira, que pode ser pessoa física.
- **Preço dos planos:** a troca em `planos_b2b_precos` não vai à auditoria hoje (conferido no banco em 16/12: a tabela não tem gatilho). O gatilho entra nesta migration, porque o resumo depende dele.
- **Central de Ajuda** (`vm-financeiro`), `docs/registro/agentes.md`, CLAUDE.md (a lista dos agentes) e o acesso das chamadas novas, no mesmo PR.

## Como provar

1. O banco, em transação desfeita: cada tipo aparece e some, quem lê o quê, sem as duas etapas recusa, e a fictícia fica fora.
2. Testes das regras: não repete, volta quando o prazo vence, avisa de novo quando o item retorna, segunda sem movimento sai. Com defeitos plantados.
3. A corrente real: a função publicada, com itens temporários e envio a um endereço de teste, tudo apagado no fim. Os sócios não recebem e-mail de prova.
4. A tela no computador e no celular.

A ArkeFit ainda não tem cobrança real. No começo o agente fala pouco: o normal é só o resumo da segunda.

## Depois

- **Etapa 2, o mês:** a lista de conferência do fechamento, o pacote do contador, os feriados no prazo das pendências e o relatório mensal de atendimento que o Asaas pode pedir.
- **Etapa 3, a cobrança das academias:** lembretes por e-mail, primeiro em rascunho.
- **Etapa 4, mais autonomia:** só com casos reais.
