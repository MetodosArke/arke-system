Em [Equipe ArkeFit](/superadmin/equipe) ficam as contas da ArkeFit: quem tem acesso, com qual nível, e em que ponto cada conta está. É também onde se cadastra o registro profissional de quem atende o Método (veja [Mentoria](ajuda:vm-mentoria)) e o cadastro completo de cada pessoa, para o contrato social, a contabilidade e o pagamento.

## Os acessos

Há dois jeitos de estar na equipe:

- **Sócio**: a Visão Master inteira, inclusive a equipe e o dinheiro, e a gestão de qualquer academia. É o acesso dos sócios.
- **Equipe contratada**: um ou mais **níveis**. Cada nível abre só as telas da área dele. A pessoa pode ter mais de um nível (por exemplo, Mentor e Suporte).

### O que cada nível vê

**Suporte** atende as academias:

- a **Visão Geral**, com a lista das academias e dos autônomos, sem os valores (MRR e assinaturas atrasadas não aparecem);
- os **chamados de suporte** e as avaliações do atendimento;
- a **Implantação** e os chamados do Bruno;
- os **Equipamentos**: as catracas de todas as academias, os acessos e a biometria em números;
- o **Vigia**, só para ler;
- as **rotinas** da plataforma;
- invalidar o token do Gateway Local de uma academia.

O Suporte nunca vê: dinheiro, dado de aluno ou de saúde, a atividade detalhada de cada academia, a Mentoria e a equipe. E não faz o que é do Sócio: simular perfil, dar trial, trocar o e-mail do gestor, suspender, excluir ou encerrar academia, aprovar ou dispensar ações do Vigia, ligar os agentes.

**Mentor** atende os alunos do Método ARKE, de todas as academias:

- a **Mentoria**: a carteira, a fila de chamados e as conversas;
- a **ficha do aluno**: o acolhimento (o Mapa ARKE e, para quem tem, a anamnese antiga), treino, dieta, check-ins, metas, fase, progressão e a instrução presencial à academia;
- a **prescrição**: treino com **CREF** e dieta com **CRN** cadastrados aqui. Sem o registro, o Mentor acompanha e conversa, mas não publica.

O Mentor nunca vê: aluno do plano Free (é da academia), dinheiro (mensalidades, pagamentos), as academias, a equipe e a operação dos mentores. E não define o mentor de cada aluno: isso é do Sócio. Quando o aluno sai do Método, ele some da Mentoria.

**Comercial** cuida de quem ainda vai ser cliente e do cadastro das academias:

- o [Pipeline comercial](ajuda:vm-comercial): os contatos de todos os canais, mover, editar e excluir, e o que a Letícia mandou a cada um;
- **acionar a Letícia** num contato de WhatsApp, telefone, indicação ou prospecção;
- o **funil de conversão** na Visão Geral;
- a **Visão Geral**, com a lista das academias e dos autônomos, sem os valores;
- a **academia nova**, sempre **ativa** (veja [Cadastrar uma academia nova](ajuda:vm-nova-academia));
- o **cadastro da academia**: nome, tipo, CNPJ e telefone, em **Editar Informações**;
- os **profissionais autônomos**: convidar, editar e reenviar o convite.

O Comercial nunca vê: dinheiro (indicadores, receita, MRR, mensalidade, repasse, cobranças), dado de aluno ou de saúde, a Mentoria e a equipe. E não faz o que é do Sócio: **ligar ou desligar a Letícia**, dar trial, mudar o status, suspender, excluir ou encerrar academia, converter uma academia em profissional autônomo, simular perfil.

**Financeiro** cuida do dinheiro da plataforma:

- o [Financeiro](ajuda:vm-financeiro) inteiro, menos os repasses das parceiras: o que pede ação, a receita, as academias, os saldos e o fechamento do mês;
- na **Visão Geral**, os **indicadores** (MRR, ARR, inadimplência, retenção) e, na lista das academias, o **MRR** e as **assinaturas atrasadas** de cada uma;
- o **plano** de cada academia (o limite de alunos vai junto);
- na ficha da academia: a **mensalidade B2B** (o valor negociado e a assinatura no Asaas), a **taxa de implantação**, o **repasse do Método** (o da academia e a exceção por nível) e a **conta das cobranças**;
- o **Faturamento**: emitir uma cobrança B2B avulsa;
- em [Webhooks e rotinas](ajuda:vm-webhooks-rotinas), os **avisos do Asaas** e a **reconciliação**;
- o aviso por e-mail quando a carteira de recebimento de uma academia é trocada.

O Financeiro nunca vê: dado de aluno ou de saúde, o Pipeline, a Mentoria e a equipe. E não faz o que é do Sócio: mudar o **status** da academia, **suspender**, cancelar, excluir ou encerrar, dar **trial**, marcar academia fictícia, simular perfil. A mensalidade e o repasse se gravam pela ficha, e cada troca fica na [Auditoria](/superadmin/auditoria), com o antes e o depois.

A pessoa pode ter mais de um nível: o Comercial e o Financeiro juntos veem as duas áreas.

## Convidar alguém para a equipe

1. Clique em **Convidar para a equipe**.
2. Informe o **nome** e o **e-mail** da pessoa.
3. Escolha o **acesso**: **Equipe contratada** (e marque os níveis) ou **Sócio**.
4. Para o **Mentor**, informe o **CREF** e o **CRN**, se já tiver. Dá para preencher depois, em **Editar**.
5. Clique em **Enviar o convite**.

Só um sócio, com a verificação em duas etapas, convida. O e-mail precisa ser um que **ainda não tenha conta no ArkeFit**: se já tiver (de um aluno, de alguém da equipe de uma academia), o convite é recusado. Peça outro e-mail à pessoa, de preferência o da ArkeFit. Ligar o acesso da ArkeFit a uma conta que já existe deixaria entrar quem criou aquela conta, que pode não ser o dono do e-mail.

Convide como **Sócio** só quem é sócio. Para quem foi contratado, use os níveis: eles abrem só o que a pessoa precisa.

Os outros sócios recebem um e-mail com quem convidou, o nome de quem entrou, o acesso e a data. Se você receber esse aviso e não reconhecer o convite, tire o acesso na hora (abaixo) e fale com quem convidou por outro canal.

## O que a pessoa recebe

1. Um e-mail **Você foi convidado**, com o botão **Aceitar convite**. O link leva à tela de criar a senha.
2. Depois da senha, a Visão Master pede a **verificação em duas etapas**: ela escaneia um QR Code com um aplicativo autenticador no celular e digita o código (veja [Entrar com verificação em duas etapas](ajuda:vm-duas-etapas)). Isso vale para todos os níveis, sempre.
3. Ela entra direto na tela do nível dela: o Mentor, na Mentoria; o Suporte, o Comercial e o Financeiro, na Visão Geral. O menu mostra só o que ela abre.

Até configurar as duas etapas, a conta **não tem nenhum acesso da ArkeFit**: o banco só aceita o sócio e o nível numa sessão verificada.

## Em que ponto está cada conta

- **Convite enviado**: a pessoa ainda não criou a senha. O botão **Reenviar convite** manda um link novo, com o mesmo efeito. Use quando o primeiro e-mail sumiu ou o link venceu.
- **Sem as duas etapas**: criou a senha, mas ainda não cadastrou o aplicativo autenticador. Peça a ela para entrar de novo: a tela do QR Code aparece logo depois da senha.
- **Ativo**: senha e duas etapas configuradas.

## Mudar os níveis ou o registro

Em **Editar**, na pessoa da equipe contratada, marque ou desmarque os níveis e ajuste o CREF e o CRN. Ela fica com **ao menos um nível**: para tirar todo o acesso, use **Tirar o acesso** (abaixo), que derruba as sessões e avisa os sócios. **Inativo** suspende o acesso sem apagar os níveis.

No sócio, **Editar** tem a chave **Atende como mentor**: é ela que põe o sócio na lista de quem pode receber alunos do Método.

## Exigir CREF e CRN

A chave **Exigir CREF e CRN dos sócios para prescrever** é da fase de testes. Desligada, os sócios publicam treino e dieta do Método sem registro. O **Mentor contratado prescreve sempre com o registro**, com a chave ligada ou desligada.

## Tirar o acesso

1. Clique em **Tirar o acesso** na pessoa.
2. Confirme.

Na hora, a pessoa perde os papéis e os níveis da ArkeFit, fica inativa na equipe e as sessões abertas dela caem. A conta continua existindo, sem nenhum acesso, e o que ela publicou para os alunos do Método continua valendo. Os outros sócios recebem um e-mail, e a retirada fica na [Auditoria](/superadmin/auditoria).

Duas recusas, que valem também fora da tela:

- **o próprio acesso**: ninguém tira o próprio. Peça a outro sócio;
- **o último sócio**: a ArkeFit nunca fica sem uma conta de sócio com as duas etapas. Convide outro sócio antes.

> Devolver o acesso a uma conta que já foi retirada ainda não é possível pela tela, porque o e-mail dela já tem conta. Fale com o responsável técnico.

## Editar o nome

Clique em **Editar nome** na pessoa. É o nome que aparece na equipe e em todo o sistema. Só um sócio, com a verificação em duas etapas, muda o nome de alguém (o próprio inclusive). O nome completo dos documentos fica no cadastro, abaixo.

## O cadastro de cada pessoa

Clique em **Cadastro** na pessoa. O painel traz os dados que o contrato social, a contabilidade e o pagamento pedem, em seções:

- **Identificação:** nome completo, nome social, CPF, RG (número, órgão, UF e emissão), nascimento, nacionalidade, naturalidade, estado civil, regime de bens (para quem é casado ou vive em união estável), profissão e o nome da mãe e do pai;
- **Contato:** telefone e um e-mail de contato. Ele não muda o e-mail de entrada no sistema;
- **Endereço:** digite o CEP e o endereço se completa;
- **Documentos:** PIS, PASEP ou NIT, a CTPS e o título de eleitor;
- **Vínculo com a ArkeFit:** sócio, CLT, PJ, autônomo (RPA) ou estágio, o cargo, a entrada e a saída. Para PJ, o CNPJ e a razão social; para sócio, a participação no capital e se é sócio administrador;
- **Pagamento:** a remuneração combinada (pró-labore, salário ou valor do contrato), o banco, a agência, a conta e a chave PIX.

Só o nome completo é obrigatório: preencha o que tiver em mãos e salve. Se a página fechar no meio, ao abrir de novo o painel oferece **Restaurar** a edição que não foi salva.

### Quem vê e quem muda

- **Os sócios**, com a verificação em duas etapas, veem e mudam o cadastro de qualquer pessoa da equipe, inclusive de quem já saiu.
- **A própria pessoa** vê o próprio cadastro inteiro e muda os dados dela: identificação, contato, endereço, documentos e onde recebe. O vínculo, a remuneração, a participação e as observações ela só lê; para mudar, fala com um sócio.
- **Mais ninguém**: nem a equipe contratada de outro nível, nem as academias. Em perfil simulado, o cadastro não abre.

Cada gravação vai para a [Auditoria](/superadmin/auditoria) como **Dados cadastrais da equipe ArkeFit alterados**, com quem mudou, de quem e **quais campos**, nunca os valores.

## Meu cadastro

Na sua própria conta, o botão se chama **Meu cadastro**. Mantenha seus dados em dia, principalmente a conta e a chave PIX onde você recebe.

## Anexos

No fim do cadastro, em **Anexos**, escolha o documento (RG ou CNH, CPF, comprovante de residência, contrato ou outro), escolha o arquivo e clique em **Anexar**. Vale PDF, JPG ou PNG, até 10 MB. A foto do celular é reduzida antes de enviar, sem perder a leitura.

- **Abrir** gera um link que vale por um minuto: o documento nunca fica num endereço público.
- A própria pessoa anexa e abre os documentos dela. **Apagar** é só dos sócios: para trocar um documento, anexe o novo e peça a um sócio para apagar o antigo.

## Exportar para a contabilidade

- **Baixar ficha**, no cadastro, gera a planilha de uma pessoa, de cima para baixo: a identificação, a filiação, o endereço e o contato, os documentos, o vínculo e o pagamento. A própria pessoa baixa a dela.
- **Baixar fichas da equipe**, no alto da tela Equipe ArkeFit, gera a planilha de todos: uma linha por pessoa, nas mesmas colunas, e a ficha de cada um numa aba. Só os sócios baixam. Quem ainda não tem cadastro fica de fora.

Cada download vai para a [Auditoria](/superadmin/auditoria) como **Fichas da equipe ArkeFit baixadas**, com quem baixou e de quem. A planilha tem CPF, endereço e conta bancária: mande à contabilidade por um canal seguro e apague a cópia do computador depois.

## Os avisos por e-mail

Os avisos que a plataforma manda à ArkeFit vão sempre aos sócios. Dois vão também a quem cuida da área, se a conta estiver ativa (senha e duas etapas):

- **as rotinas e as catracas fora do ar** vão também ao **Suporte**;
- **a troca da carteira de recebimento** de uma academia vai também ao **Financeiro**.

Os outros (o contato novo do site, os chamados, o Vigia, o encerramento) seguem só para os sócios.

## Auditoria

O convite (**Convite para a equipe ArkeFit**), a mudança de níveis e de registro (**Níveis e registro da equipe ArkeFit alterados**, com o antes e o depois) e a retirada (**Acesso à equipe ArkeFit retirado**) vão para a [Auditoria](/superadmin/auditoria) com quem fez, em quem e o acesso, sem o e-mail. A troca do nome, o cadastro completo (**Dados cadastrais da equipe ArkeFit alterados**) e os downloads das fichas também, sempre sem os dados da pessoa.
