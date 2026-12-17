O [Financeiro](/superadmin/financeiro) junta numa página só tudo o que é dinheiro da ArkeFit, de cima para baixo: o que pede ação, o que entrou, as academias, os repasses e o fechamento do mês. Abre para o nível **Financeiro** e para o **Sócio**.

## Situação de hoje

No alto, a tela diz **Em dia** ou quantas coisas pedem ação. A lista junta:

- **Inadimplência**: a mensalidade de uma academia que venceu sem confirmação. São 7 dias de tolerância, e o painel da equipe dela bloqueia no 8º. **Ver a academia** abre a ficha;
- **Cobrança**: a academia tem mensalidade definida, e nenhuma cobrança foi emitida;
- **Aviso do Asaas**: um aviso de pagamento que falhou nos últimos 7 dias. **Ver os avisos** abre [Webhooks e rotinas](ajuda:vm-webhooks-rotinas);
- **Conciliação**: o que o sistema e o Asaas não contam igual, ou a conferência que não rodou ou deu erro. Na diferença, **Resolver** abre a pendência, para assumir com ação e prazo ou fechar com o desfecho;
- **Repasse**: o repasse de uma parceira esperando a conferência (só o Sócio).

Cada item diz desde quando está ali. **O que fazer** abre a explicação: o que pode acontecer e o próximo passo.

**Em dia** só aparece quando tudo foi conferido. Se a conferência falhar, a tela avisa e oferece tentar de novo.

Embaixo ficam a hora da última conciliação com o Asaas, que roda toda madrugada, e **Ver as resolvidas**.

### O agente financeiro

O agente confere essa mesma lista todo dia, às 9h30, e avisa os sócios por e-mail. Só um sócio liga ou desliga, no interruptor ao pé da lista. Desligado, a tela funciona igual, e ninguém recebe e-mail.

- **No dia a dia**, o e-mail só sai quando há algo novo. O mesmo item volta uma única vez: quando o prazo dele vence, ou no último dia antes do bloqueio da academia.
- **Na segunda**, sai sempre, com o resumo dos 7 dias anteriores: o que entrou, o que vence, o que está em atraso, os repasses, as pendências e o que mudou em preço, repasse e configuração, com quem mudou.

O agente só observa. Ele não cobra, não transfere, não fecha pendência e não fala com academia, parceira nem aluno.

## Receita da ArkeFit

Só o dinheiro da ArkeFit, já sem a tarifa do Asaas: a **mensalidade das academias** e a **nossa parte do Método**. O que o aluno paga à academia não entra, porque não é da ArkeFit. O gráfico mostra os últimos 6 ou 12 meses, e **Em atraso** aparece quando há mensalidade vencida.

## Academias

As academias clientes pelo lado do dinheiro: a mensalidade, o pagamento, a nossa parte do Método e a conta no Asaas. Busque pelo nome ou filtre por **Com pendência** e **Falta conectar**. Ficam fora as de demonstração, as de homologação, as parceiras e as encerradas.

**Abrir** leva à ficha da academia, onde se mudam a mensalidade, a taxa de implantação, o repasse do Método e a conta das cobranças. Na ficha, **Faturamento B2B** emite uma cobrança avulsa da ArkeFit para a academia.

**Preços e taxas** (só o Sócio) abre as [Configurações](ajuda:vm-configuracoes), onde mora o preço dos planos.

## Repasses das parceiras (só o Sócio)

Todo dia 10 (ajustável em Configurações, `dia_repasse_parceira`), a rotina soma, por parceira de repasse, as comissões confirmadas antes do mês corrente, menos os estornos de meses já pagos, mais o saldo devedor anterior, e cria o repasse **aguardando a conferência**. A rotina nunca transfere.

Em cada repasse, confira o detalhe (indicado, mensalidade, porcentagem, valor) e a chave PIX. **Autorizar transferência** mostra de novo o valor e o destino; ao confirmar, o servidor reconta o valor, trava o destino, grava quem autorizou e cria a transferência PIX no Asaas, da conta da ArkeFit. Um repasse só tem uma transferência viva: um segundo clique é recusado. Quando o Asaas avisa que caiu, fica **Pago**; se falhar, volta para a conferência. **Segurar** pede o motivo, que a parceira vê.

## Saldos e fechamento do mês

Os dois totais separam o **dinheiro da ArkeFit** do **dinheiro das academias** no Asaas. Abra uma academia para ver as contas dela.

Escolha a **competência** para baixar o **CSV da ArkeFit**, que vai ao contador, e o **CSV das academias**, para conferência. **Ver o balancete** mostra as mesmas linhas na tela.

**Fechar o mês** aparece depois que o mês termina.

> O fechamento não se desfaz e vale também para os meses anteriores. O que chegar depois entra no mês aberto. Resolva as pendências antes de fechar.
