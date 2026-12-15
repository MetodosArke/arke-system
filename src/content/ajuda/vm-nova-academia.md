O caminho de uma academia nova, do contrato assinado ao primeiro aluno no app.

## 1. Criar a organização

Em [Visão Geral](/superadmin), **Nova Organização**:

- tipo (academia, studio ou profissional autônomo), nome da unidade e o endereço do link de matrícula;
- e-mail e nome do gestor principal: ele recebe o convite para criar a senha;
- o plano (Growth, Enterprise, Redes ou Custom) e a situação.

Se o e-mail do gestor **já tem conta** no ArkeFit (gestor de outra unidade, aluno de uma academia), a conta entra como gestão **pendente** e a pessoa recebe no e-mail o link de definir a senha. A gestão só vale depois que ela define a senha por esse link, que é o que prova que o e-mail é dela: uma conta pode ter sido criada antes por outra pessoa com aquele e-mail. Ao definir, as outras sessões abertas da conta caem. Se o e-mail não sair, peça a ela para usar **Esqueci minha senha** na tela de entrar.

Os planos:

- **Growth**: uma unidade, até 500 alunos ativos;
- **Enterprise**: uma unidade, a partir de 501 alunos;
- **Redes**: rede com até 3 unidades;
- **Custom**: rede com mais de 3 unidades, com valor negociado.

O limite de alunos acompanha o plano: trocar de Growth para Enterprise tira o teto de 500 sozinho.

**Rede com até 3 unidades:** cada unidade é uma organização. A principal fica no Redes e paga a mensalidade da rede. As outras também ficam no Redes, com o valor negociado **R$ 0,00** na Mensalidade B2B (passo 3): assim não nasce cobrança nelas, e a ficha mostra "Unidade de rede".

A organização nasce **ativa**. **Trial** é só para homologação: organização em trial não é cobrada, fala com o sandbox do Asaas e não pode ser usada por cliente. Só um sócio cria organização em trial; o nível **Comercial** cria a academia já ativa.

Quem cuida de cada passo: o **Comercial** (ou um sócio) cria a organização; o **Financeiro** (ou um sócio) define o repasse, a mensalidade e a taxa (os passos 2 e 3). Veja [Equipe ArkeFit](ajuda:vm-equipe-arkefit).

## 2. Repasse do Método

Na ficha da organização, **Repasse do Método**: quanto a ArkeFit fica de cada aluno do Método, negociado com a academia. Pode ser **valor fixo** ou **percentual** do preço cobrado, com exceção por nível (Integrado e Elite). A prévia mostra a divisão. A taxa do meio de pagamento é somada por cima.

**Aplicar a tabela de referência** copia a tabela de [Configurações](/superadmin/configuracoes) para esta academia: o Integrado vira o padrão e o nível com valor diferente ganha a exceção. Sobre um repasse já negociado, pede um segundo clique, porque substitui o que estava lá. Fica na Auditoria.

Sem repasse configurado, a academia não consegue vender o Método: a cobrança é recusada em vez de sair com uma divisão que ninguém combinou.

### Conta das cobranças

Na ficha, **Conta das cobranças**: a mensalidade e a avulsa **novas** saem da conta Asaas da própria academia, sem divisão e sem taxa (a tarifa do Asaas é cobrada direto dela). O Método continua na conta da ArkeFit, com a parte da academia por divisão. A ArkeFit não abre subcontas: toda academia usa a conta própria no Asaas.

- **É o padrão desde 13/10/2026:** liga sozinho quando a gestão conecta a chave da conta própria (na etapa Recebimentos da configuração, ou em Financeiro → Notas fiscais), conferida contra a carteira. Não há o que fazer na ficha para a academia nova.
- Ligar registra o aviso de pagamento (webhook) na conta da academia, com um token só dela, e fica na Auditoria (quem conectou a chave, ou quem ligou pela ficha).
- A ArkeFit não cobra taxa de processamento: o contrato com o Asaas não deixa cobrar do cliente final pelo serviço de pagamento. No Método, a tarifa do Asaas sai da parte da ArkeFit, e o repasse negociado já precisa contar com ela.
- Sem a conta conectada, a academia não emite mensalidade nem avulsa. Ligar é recusado se ainda houver assinatura de plano viva na conta da ArkeFit.
- Na ficha, a ArkeFit, com as duas etapas, liga de novo (registra o aviso outra vez) ou desliga, o que é recusado com assinatura ou avulsa em aberto na conta da academia. Desligada, a academia para de emitir.

## 3. Mensalidade B2B

Na ficha, **Mensalidade B2B**: o valor mensal da plataforma. Sem valor negociado, vale o preço de tabela do plano. A assinatura é criada quando o gestor conclui a configuração inicial; para academia que já estava no ar, crie pela ficha. A academia escolhe PIX, boleto ou cartão em cada fatura.

**Mudar o valor depois** (reajuste pelo IPCA, renegociação): mudar o valor negociado, ou o preço de tabela em [Configurações](/superadmin/configuracoes), não muda a assinatura que já existe. A ficha mostra o valor que está no Asaas e, quando ele é diferente do de hoje, o botão **Cobrar R$ … a partir de agora**. A fatura do mês que ainda não venceu já sai no valor novo; fatura já vencida e em aberto fica no valor antigo, e aí o valor novo vale a partir da próxima. A mudança fica na [Auditoria](/superadmin/auditoria). O contrato pede aviso de 30 dias antes do reajuste.

## 4. Taxa de implantação

Na ficha, **Taxa de implantação**: o valor vem preenchido com a referência (Configurações) e pode mudar em cada contrato; escolha à vista ou parcelado (até 12×) e a data do primeiro vencimento. Cada parcela é uma cobrança B2B, e o atraso entra na regra de inadimplência da academia.

Emitir duas vezes não cobra duas vezes: a segunda tentativa adota a taxa que já está no Asaas. Se a ficha avisar que há parcelas emitidas no Asaas e não registradas aqui, clique em **Registrar as parcelas que faltam**: o ARKE procura a taxa no Asaas e grava só o que faltou, sem emitir outra.

## 5. Acompanhar a configuração

O gestor faz as seis etapas da configuração inicial no painel dele, e recebe lembretes por e-mail se parar no meio. Para ver o que ele vê, use a **Simulação de Visão de Perfil**. Enquanto a configuração não termina, os alunos não entram no app e nada é cobrado deles.

## 6. Catracas

Se a academia tem catraca, agende o técnico com o [manual do Gateway Local](ajuda:gateway-local-tecnico).

> O slug escolhido vira o link público da academia (`/p/<slug>`) e o QR Code do primeiro acesso. Trocar depois quebra os QR Codes já impressos.
