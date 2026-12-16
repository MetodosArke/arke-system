/**
 * Central de Ajuda: a lista de artigos, quem vê cada um e a tela que cada um
 * explica. O texto mora em `src/content/ajuda/<slug>.md`, versionado com o
 * código — quando a tela muda, o artigo muda no mesmo PR. As imagens ficam em
 * `public/ajuda/telas/` e são geradas por `npm run ajuda:telas`, com dados
 * fictícios.
 *
 * Este arquivo é pequeno de propósito: o botão "?" do cabeçalho usa só ele. O
 * texto dos artigos só é baixado quando alguém abre a Central.
 */

export type PublicoAjuda = "gestor" | "recepcao" | "professor" | "nutricionista" | "autonomo" | "aluno" | "arkefit";

export type ArtigoAjuda = {
  slug: string;
  titulo: string;
  resumo: string;
  secao: string;
  publicos: PublicoAjuda[];
  /** Telas que o artigo explica: é para ele que o "?" do cabeçalho leva. */
  rotas?: string[];
  /** Artigo pensado para imprimir (manual técnico, guia de bolso). */
  imprimivel?: boolean;
};

const EQUIPE: PublicoAjuda[] = ["gestor", "recepcao", "professor", "nutricionista", "autonomo"];

export const ARTIGOS: ArtigoAjuda[] = [
  // ——— Painel da academia ———
  {
    slug: "painel-primeiros-passos",
    titulo: "Primeiros passos no painel",
    resumo: "O menu, o que cada papel enxerga, a tela inicial, como trocar de unidade e o que muda com a assinatura da academia pendente.",
    secao: "Primeiros passos",
    publicos: EQUIPE,
    rotas: ["/admin/dashboard", "/admin/perfil"],
  },
  {
    slug: "parceira-indicados",
    titulo: "Academia parceira: indicados e dias de avaliação",
    resumo: "Quem foi avaliado no dia de avaliações da ArkeFit, a etapa de cada indicado e o que fica disponível no plano completo.",
    secao: "Primeiros passos",
    publicos: ["gestor"],
    rotas: ["/admin/indicados", "/admin/dias-avaliacao", "/admin/vitrine"],
  },
  {
    slug: "parceira-ganhos",
    titulo: "Academia parceira: ganhos",
    resumo: "A comissão de cada mensalidade do Método dos seus indicados, pelo split do Asaas ou pelo repasse mensal por PIX, e a nota fiscal.",
    secao: "Primeiros passos",
    publicos: ["gestor"],
    rotas: ["/admin/ganhos"],
  },
  {
    slug: "assistente-academia",
    titulo: "O assistente da Central de Ajuda",
    resumo: "Pergunte como falaria com alguém da ArkeFit: os artigos que respondem, a situação na hora e o chamado quando não resolve.",
    secao: "Primeiros passos",
    publicos: EQUIPE,
    rotas: ["/admin/ajuda"],
  },
  {
    slug: "onboarding-academia",
    titulo: "Implantação da academia",
    resumo: "As seis etapas da configuração, a liberação do app, a primeira entrada, o kit de lançamento e o assistente de implantação.",
    secao: "Primeiros passos",
    publicos: ["gestor"],
    rotas: ["/admin/onboarding"],
  },
  {
    slug: "painel-autonomo",
    titulo: "O painel do profissional autônomo",
    resumo: "Configuração com CPF ou CNPJ, planos e cobrança, nota fiscal e a parceria entre personal e nutricionista.",
    secao: "Primeiros passos",
    publicos: ["autonomo"],
    rotas: ["/admin/onboarding", "/admin/organizacao"],
  },
  {
    slug: "cadastrar-aluno",
    titulo: "Cadastrar um aluno",
    resumo: "Cadastro pela ficha, CPF obrigatório e o que acontece depois de salvar.",
    secao: "Alunos",
    publicos: ["gestor", "recepcao", "autonomo"],
    rotas: ["/admin/alunos"],
  },
  {
    slug: "importar-alunos",
    titulo: "Importar alunos de outro sistema",
    resumo: "Planilha de EVO, Tecnofit, Next Fit ou Pacto: mapear colunas, retomar e corrigir falhas.",
    secao: "Alunos",
    publicos: ["gestor", "autonomo"],
    rotas: ["/admin/alunos/importar"],
  },
  {
    slug: "primeiro-acesso-aluno",
    titulo: "Convite de primeiro acesso e guia do aluno",
    resumo: "Um QR Code para a academia inteira, o guia impresso e o link individual.",
    secao: "Alunos",
    publicos: ["gestor", "recepcao", "autonomo"],
  },
  {
    slug: "situacao-do-aluno",
    titulo: "Situação do aluno: em dia, inadimplente e pausado",
    resumo: "Quem entra no app, a tolerância de 5 dias e a pausa com motivo.",
    secao: "Alunos",
    publicos: ["gestor", "recepcao"],
  },
  {
    slug: "ficha-do-aluno",
    titulo: "A ficha do aluno",
    resumo: "Tudo o que a equipe vê de um aluno num lugar só, bloco por bloco.",
    secao: "Alunos",
    publicos: EQUIPE,
    rotas: ["/admin/alunos/:alunoId"],
  },
  {
    slug: "fila-de-atendimento",
    titulo: "Atendimento: a fila e o desfecho",
    resumo: "De onde vêm as tarefas, o prazo de cada uma e por que só se encerra com desfecho.",
    secao: "Atendimento",
    publicos: EQUIPE,
    rotas: ["/admin"],
  },
  {
    slug: "mensagens",
    titulo: "Mensagens dos alunos",
    resumo: "A caixa de conversas de treino e dieta, com as não lidas no topo.",
    secao: "Atendimento",
    publicos: EQUIPE,
    rotas: ["/admin/mensagens"],
  },
  {
    slug: "prescrever-treino",
    titulo: "Prescrever um treino",
    resumo: "Divisões A a J, séries diferentes entre si, técnicas, publicação e a sugestão de progressão da carga.",
    secao: "Treino e dieta",
    publicos: ["gestor", "professor", "autonomo"],
    rotas: ["/admin/treinos"],
  },
  {
    slug: "acervo-exercicios",
    titulo: "Acervo de exercícios: vídeos e imagens",
    resumo: "Cadastrar exercício da academia, enviar vídeo ou imagem e usar link do YouTube.",
    secao: "Treino e dieta",
    publicos: ["gestor", "professor", "autonomo"],
  },
  {
    slug: "prescrever-dieta",
    titulo: "Prescrever uma dieta",
    resumo: "Refeições, alimentos da tabela, PDF e publicação para o aluno.",
    secao: "Treino e dieta",
    publicos: ["gestor", "nutricionista", "autonomo"],
    rotas: ["/admin/dietas"],
  },
  {
    slug: "avaliacao-fisica",
    titulo: "Avaliação física",
    resumo: "Medidas, dobras, perimetria e o que o aluno vê da própria evolução.",
    secao: "Treino e dieta",
    publicos: ["gestor", "professor", "nutricionista", "autonomo"],
  },
  {
    slug: "leitura-postural",
    titulo: "Leitura postural por foto",
    resumo: "Quatro fotos lidas no aparelho: os achados de postura com o ângulo, a revisão, as fotos só com a autorização do aluno e a comparação.",
    secao: "Treino e dieta",
    publicos: ["gestor", "professor", "nutricionista", "autonomo"],
  },
  {
    slug: "documentos-da-matricula",
    titulo: "Contrato de matrícula, PAR-Q e atestado",
    resumo: "O contrato que o aluno assina no app, o questionário de saúde e a conferência do atestado.",
    secao: "Alunos",
    publicos: ["gestor", "recepcao", "professor"],
  },
  {
    slug: "academia-organizacao",
    titulo: "Dados da academia, planos e precificação",
    resumo: "A tela Organização: perfil, planos da academia, contrato de matrícula e preço do Método.",
    secao: "Academia e equipe",
    publicos: ["gestor"],
    rotas: ["/admin/organizacao"],
  },
  {
    slug: "cobranca-do-aluno",
    titulo: "Cobrança do aluno: mensalidade, cartão e avulsa",
    resumo: "Matrícula em plano, taxa de matrícula, cartão automático, cobrança avulsa e segunda via.",
    secao: "Cobrança e financeiro",
    publicos: ["gestor", "recepcao"],
  },
  {
    slug: "financeiro",
    titulo: "Financeiro e fechamento do mês",
    resumo: "Lançamentos automáticos e manuais, comissões, folha e a exportação para o contador.",
    secao: "Cobrança e financeiro",
    publicos: ["gestor", "autonomo"],
    rotas: ["/admin/financeiro"],
  },
  {
    slug: "loja",
    titulo: "Loja: produtos e vendas",
    resumo: "Cadastrar produtos com preço e estoque, vender no balcão ou por cobrança ao aluno, e cancelar.",
    secao: "Cobrança e financeiro",
    publicos: ["gestor", "recepcao"],
    rotas: ["/admin/loja"],
  },
  {
    slug: "notas-fiscais",
    titulo: "Nota fiscal automática",
    resumo: "Ligar a emissão pela conta Asaas da academia, cadastro na prefeitura e notas emitidas.",
    secao: "Cobrança e financeiro",
    publicos: ["gestor"],
  },
  {
    slug: "checkin-qr",
    titulo: "Check-in por QR Code",
    resumo: "A tela da recepção que registra a presença de quem não passa pela catraca.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao"],
    rotas: ["/admin/checkin-qr"],
  },
  {
    slug: "comunicados",
    titulo: "Comunicados: avisos para alunos e equipe",
    resumo: "Avisar alunos e equipe de feriado, horário especial ou evento.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao", "autonomo"],
    rotas: ["/admin/comunicados"],
  },
  {
    slug: "funil-de-vendas",
    titulo: "Funil de vendas",
    resumo: "Interessados da aula experimental à matrícula, com temperatura, dias na etapa, filtros, a conversão de 30 dias e o motivo de quem não fechou.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao", "autonomo"],
    rotas: ["/admin/funil"],
  },
  {
    slug: "painel-mapa-arke",
    titulo: "Mapa ARKE",
    resumo: "O questionário de entrada: os três tamanhos, o aceite pelo botão Começar, o balcão, o link público, os 8 Pilares, os perfis e o que a recepção vê.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao", "professor", "nutricionista"],
  },
  {
    slug: "painel-check-de-rota",
    titulo: "Check de Rota",
    resumo: "As conversas de 30, 60 e 90 dias depois do Mapa: quem faz, o roteiro, as notas, o ajuste do plano e a indicação.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "professor"],
  },
  {
    slug: "painel-ronda-diaria",
    titulo: "Ronda Diária",
    resumo: "A lista do dia de com quem falar, em quadro: interessados, renovação, cobrança, faltosos, risco, pós-venda, aniversários e retornos, com o registro de cada contato, os números do dia e os resultados de 7 ou 30 dias.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao", "professor"],
    rotas: ["/admin/ronda"],
  },
  {
    slug: "painel-carteira-professor",
    titulo: "Minha Carteira",
    resumo: "Os alunos de referência do professor, quem mais precisa de atenção primeiro: dor relatada, ficha vencida ou antiga, dias sem treinar, Check de Rota e tarefas atrasadas, com o perfil do Mapa e como atender.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "professor"],
    rotas: ["/admin/carteira"],
  },
  {
    slug: "agenda-studio",
    titulo: "Agenda de aulas (studio)",
    resumo: "Turmas com horário e vagas, presença e fila de espera.",
    secao: "Recepção e frequência",
    publicos: ["gestor", "recepcao", "professor"],
    rotas: ["/admin/agenda"],
  },
  {
    slug: "catracas",
    titulo: "Catracas no dia a dia",
    resumo: "Por que a catraca libera ou barra, o que fazer quando cai e como liberar pela tela.",
    secao: "Catraca e biometria",
    publicos: ["gestor", "recepcao"],
    rotas: ["/admin/catracas"],
  },
  {
    slug: "biometria-cadastro",
    titulo: "Digital, rosto e cartão na catraca",
    resumo: "Autorização do aluno (app ou termo assinado), cadastro pela ficha e remoção.",
    secao: "Catraca e biometria",
    publicos: ["gestor", "recepcao"],
  },
  {
    slug: "gateway-local-tecnico",
    titulo: "Instalação do Gateway Local (manual técnico)",
    resumo: "Para o técnico: instalar o Gateway no computador da recepção e ligar as catracas.",
    secao: "Catraca e biometria",
    publicos: ["gestor", "arkefit"],
    imprimivel: true,
  },
  {
    slug: "equipe",
    titulo: "Equipe: cadastrar e definir papéis",
    resumo: "Gestor, recepção, professor e nutricionista: o que cada papel pode fazer.",
    secao: "Academia e equipe",
    publicos: ["gestor"],
    rotas: ["/admin/equipe"],
  },
  {
    slug: "relatorios-gestao",
    titulo: "Relatórios: Gestão 360°, Resumo da semana e Retenção",
    resumo: "De onde sai cada número e como usar cada tela.",
    secao: "Relatórios",
    publicos: ["gestor"],
    rotas: ["/admin/gestao-360", "/admin/relatorio-semanal", "/admin/retencao"],
  },
  {
    slug: "metodo-arke-academia",
    titulo: "Método ARKE na academia",
    resumo: "Free, Integrado e Elite; o que a ArkeFit faz pelo aluno e a tela Acompanhamento ARKE.",
    secao: "Relatórios",
    publicos: ["gestor", "recepcao"],
    rotas: ["/admin/acompanhamento"],
  },
  {
    slug: "engajamento",
    titulo: "Desafios, competições e feed",
    resumo: "Engajamento positivo: o que conta ponto e o que nunca tira ponto.",
    secao: "Relatórios",
    publicos: ["gestor", "professor"],
    rotas: ["/admin/engajamento"],
  },
  {
    slug: "integracoes-parceiros",
    titulo: "Wellhub e TotalPass",
    resumo: "Ligar o check-in dos agregadores e onde a chave fica guardada.",
    secao: "Academia e equipe",
    publicos: ["gestor"],
    rotas: ["/admin/configuracoes/integracoes"],
  },
  {
    slug: "duas-etapas-gestor",
    titulo: "Verificação em duas etapas",
    resumo: "O código do celular além da senha: onde ele é pedido e como ligar na entrada do painel.",
    secao: "Academia e equipe",
    publicos: ["gestor"],
  },
  {
    slug: "encerramento-e-exportacao",
    titulo: "Exportar os dados e encerrar o contrato",
    resumo: "A exportação completa, o aviso de encerramento e os 30 dias depois do término.",
    secao: "Academia e equipe",
    publicos: ["gestor"],
  },
  {
    slug: "privacidade-equipe",
    titulo: "Privacidade: o que a equipe faz com os dados",
    resumo: "Dado de saúde, consentimentos, pedidos do aluno e o que nunca fazer.",
    secao: "Academia e equipe",
    publicos: EQUIPE,
  },
  {
    slug: "menores-de-idade",
    titulo: "Aluno menor de idade e o responsável legal",
    resumo: "A data de nascimento, o link de autorização ao responsável, o termo da digital do menor e como retirar.",
    secao: "Academia e equipe",
    publicos: EQUIPE,
  },

  // ——— App do aluno ———
  {
    slug: "app-primeiro-acesso",
    titulo: "Primeiro acesso ao app",
    resumo: "Criar a senha pelo QR Code da academia, instalar o app no celular e entrar.",
    secao: "Começando",
    publicos: ["aluno"],
  },
  {
    slug: "app-tela-inicial",
    titulo: "A tela inicial",
    resumo: "A próxima ação, a pesquisa de satisfação, o progresso da semana e o botão de ajuda.",
    secao: "Começando",
    publicos: ["aluno"],
    rotas: ["/app"],
  },
  {
    slug: "app-seu-mapa",
    titulo: "Seu Mapa ARKE",
    resumo: "As perguntas de entrada, o aceite ao tocar em Começar, o treino sugerido, o hábito da semana, o cartão Seu Mapa em Evolução, quem vê as respostas e o Mapa de novo aos 90 dias.",
    secao: "Começando",
    publicos: ["aluno"],
    rotas: ["/app/mapa"],
  },
  {
    slug: "app-treino",
    titulo: "Fazer o treino",
    resumo: "Escolher a divisão, ver as séries e registrar como foi.",
    secao: "No dia a dia",
    publicos: ["aluno"],
    rotas: ["/app/treinos"],
  },
  {
    slug: "app-checkin-do-dia",
    titulo: "Check-in do dia e pedir ajuda",
    resumo: "Como está sendo seguir o plano, relatar dor e falar com alguém.",
    secao: "No dia a dia",
    publicos: ["aluno"],
  },
  {
    slug: "app-dieta-e-agua",
    titulo: "Dieta e água",
    resumo: "O plano alimentar, marcar as refeições seguidas e o diário de água.",
    secao: "No dia a dia",
    publicos: ["aluno"],
    rotas: ["/app/dieta"],
  },
  {
    slug: "app-presenca-qr",
    titulo: "Registrar presença pelo QR Code da academia",
    resumo: "Para academias sem catraca: aponte a câmera para a tela da recepção.",
    secao: "No dia a dia",
    publicos: ["aluno"],
  },
  {
    slug: "app-evolucao-e-desafios",
    titulo: "Evolução, desafios e feed",
    resumo: "Sua evolução é só sua; desafios e feed são para somar.",
    secao: "No dia a dia",
    publicos: ["aluno"],
    rotas: ["/app/evolucao", "/app/desafios", "/app/competicoes", "/app/feed", "/app/agenda"],
  },
  {
    slug: "app-pagamentos",
    titulo: "Mensalidade, cartão e segunda via",
    resumo: "Onde ver o que está em aberto, pagar a fatura e deixar no cartão.",
    secao: "Pagamentos e documentos",
    publicos: ["aluno"],
    rotas: ["/app/perfil"],
  },
  {
    slug: "app-documentos",
    titulo: "Contrato, PAR-Q e atestado",
    resumo: "Os documentos da matrícula que ficam na tela inicial até serem resolvidos.",
    secao: "Pagamentos e documentos",
    publicos: ["aluno"],
  },
  {
    slug: "app-metodo-arke",
    titulo: "Plano Free e Método ARKE",
    resumo: "O que vem no app da academia e o que o Método acrescenta.",
    secao: "Pagamentos e documentos",
    publicos: ["aluno"],
    rotas: ["/app/jornada", "/app/preconsulta/:consultaId", "/app/checkin-semanal"],
  },
  {
    slug: "app-biometria",
    titulo: "Sua digital e seu rosto na catraca, em linguagem simples",
    resumo: "O que é guardado, onde, por quanto tempo e como retirar a autorização.",
    secao: "Privacidade",
    publicos: ["aluno", "gestor", "recepcao"],
  },
  {
    slug: "app-privacidade",
    titulo: "Seus dados e a inteligência artificial",
    resumo: "Quem vê o quê, os dois interruptores de IA e como pedir cópia ou exclusão.",
    secao: "Privacidade",
    publicos: ["aluno"],
  },
  {
    slug: "app-menor-de-idade",
    titulo: "Menor de 18 anos: a autorização do seu responsável",
    resumo: "O que depende do responsável, como pedir pelo app, quem liga cada autorização e como retirar.",
    secao: "Privacidade",
    publicos: ["aluno"],
  },

  // ——— Visão Master ———
  {
    slug: "vm-duas-etapas",
    titulo: "Entrar com verificação em duas etapas",
    resumo: "Cadastrar o aplicativo autenticador e o que fazer se perder o celular.",
    secao: "Visão Master",
    publicos: ["arkefit"],
  },
  {
    slug: "vm-visao-geral",
    titulo: "Visão Geral e a ficha da organização",
    resumo: "Os números da plataforma, a faixa vermelha e tudo o que se configura por academia.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin"],
  },
  {
    slug: "vm-financeiro",
    titulo: "Financeiro da ArkeFit",
    resumo: "O que pede ação hoje, a receita, as academias, os repasses das parceiras, os saldos e o fechamento do mês.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/financeiro"],
  },
  {
    slug: "vm-nova-academia",
    titulo: "Implantar uma academia nova",
    resumo: "Criar a organização, repasse, mensalidade B2B, taxa de implantação e acompanhamento do onboarding.",
    secao: "Visão Master",
    publicos: ["arkefit"],
  },
  {
    slug: "vm-mentoria",
    titulo: "Mentoria: chamados, conversas, operação e equipe",
    resumo: "A fila da célula, as três saídas de um chamado, o painel de SLA, o que o Mentor contratado vê e quem da equipe pode prescrever.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/mentoria"],
  },
  {
    slug: "vm-equipe-arkefit",
    titulo: "Equipe ArkeFit: níveis, convite, cadastro e retirada do acesso",
    resumo:
      "Sócio e os níveis da equipe contratada (Suporte, Mentor, Comercial e Financeiro): o que cada um vê e nunca vê, os avisos por e-mail, o convite, as duas etapas, o cadastro completo (quem vê, os anexos, Meu cadastro), as fichas para a contabilidade e como tirar o acesso.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/equipe"],
  },
  {
    slug: "vm-equipamentos",
    titulo: "Equipamentos: Gateways, acessos e biometria",
    resumo: "Catracas de todas as academias, ações remotas e remoções paradas.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/equipamentos"],
  },
  {
    slug: "vm-vigia",
    titulo: "Vigia: a saúde técnica da plataforma",
    resumo: "O que ele corrige sozinho, o que pede aprovação e o resumo diário.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/vigia"],
  },
  {
    slug: "vm-engajamento",
    titulo: "Engajamento: a Pontuação ARKE de cada academia",
    resumo: "Quem treinou, fez check-in e cumpriu desafios, os pontos por aluno e, para o Sócio, o ranking dos alunos.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/engajamento"],
  },
  {
    slug: "vm-uso-ia",
    titulo: "Uso das IAs: chamadas, trava e custo",
    resumo: "Quanto cada IA foi chamada, quanto a trava recusou e quanto custou.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/ia"],
  },
  {
    slug: "vm-webhooks-rotinas",
    titulo: "Webhooks, rotinas e conferência com o Asaas",
    resumo: "O que cada evento fez no banco, rotinas paradas e assinaturas órfãs.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/webhooks"],
  },
  {
    slug: "vm-encerramento",
    titulo: "Encerrar uma academia",
    resumo: "Aviso de 30 dias, término, prazo de exportação e eliminação.",
    secao: "Visão Master",
    publicos: ["arkefit"],
  },
  {
    slug: "vm-implantacao",
    titulo: "Implantação das academias",
    resumo: "O agente de implantação, o andamento de cada academia e o chamado para ligar quando uma etapa para.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/implantacao"],
  },
  {
    slug: "vm-comercial",
    titulo: "Pipeline comercial",
    resumo: "O CRM da ArkeFit em três frentes (academias, pessoa física e profissionais): as etapas, a temperatura, o responsável, o registro de contatos, a Letícia e a pesquisa de mercado.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/comercial", "/superadmin/pesquisa"],
  },
  {
    slug: "vm-ronda",
    titulo: "Ronda da ArkeFit",
    resumo: "A lista do dia da equipe ArkeFit em kanban: vendas, clientes e retornos, com o registro de cada contato, os roteiros e os números do período.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/ronda"],
  },
  {
    slug: "vm-parceiras",
    titulo: "Academias parceiras e o dia de avaliações",
    resumo: "O cadastro da parceira, o dia de avaliações com o link e o QR Code, a comissão, e o recebimento por split ou por PIX.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/parceiras"],
  },
  {
    slug: "vm-calibracao",
    titulo: "Calibração do leitor de postura",
    resumo: "O concordo e o não concordo de cada achado na revisão da leitura, e a concordância por achado e por versão da regra.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/calibracao"],
  },
  {
    slug: "vm-atendimento",
    titulo: "Atendimento (Prime)",
    resumo: "O Prime da Icon Prime aberto dentro do ArkeFit: a base de academias, as ligações da Roberta e o WhatsApp da ArkeFit com quem aceitou.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/atendimento"],
  },
  {
    slug: "vm-configuracoes",
    titulo: "Configurações, acervo e auditoria",
    resumo: "Taxas, preços B2B, textos da plataforma, acervo global, o registro de ações sensíveis e a exportação do período para uma auditoria.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/configuracoes", "/superadmin/acervo", "/superadmin/auditoria"],
  },
  {
    slug: "vm-suporte",
    titulo: "Suporte: os chamados das academias",
    resumo: "As dúvidas que o assistente do painel não resolveu, o prazo e o desfecho, e quanto ele resolve sozinho.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/suporte"],
  },
  {
    slug: "vm-profissionais",
    titulo: "Profissionais autônomos",
    resumo: "Criar o painel do personal ou da nutricionista, cuidar do acesso do responsável e excluir o painel criado por engano.",
    secao: "Visão Master",
    publicos: ["arkefit"],
    rotas: ["/superadmin/profissionais"],
  },
  {
    slug: "vm-backup",
    titulo: "Restaurar um backup",
    resumo: "Quando restaurar, o que se perde e o passo a passo.",
    secao: "Visão Master",
    publicos: ["arkefit"],
  },
];

export type Area = "admin" | "app" | "superadmin";

/**
 * Quem a pessoa é, para a Central. No painel, o papel na organização; o
 * profissional autônomo vê os artigos dele e os da própria especialidade. A
 * ArkeFit vê tudo: é ela que responde às dúvidas das academias.
 */
export function publicosDaArea(
  area: Area,
  { papel, autonomo = false, especialidade = null }: { papel: string | null; autonomo?: boolean; especialidade?: string | null },
): PublicoAjuda[] {
  if (area === "superadmin") return ["arkefit", "gestor", "recepcao", "professor", "nutricionista", "autonomo", "aluno"];
  if (area === "app") return ["aluno"];
  if (autonomo) return ["autonomo", especialidade === "nutricionista" ? "nutricionista" : "professor"];
  switch (papel) {
    case "gestor":
    case "admin_arke":
      return ["gestor"];
    case "recepcao":
      return ["recepcao"];
    case "professor":
      return ["professor"];
    case "nutricionista":
      return ["nutricionista"];
    default:
      return [];
  }
}

export const artigosPara = (publicos: PublicoAjuda[]) =>
  ARTIGOS.filter((a) => a.publicos.some((p) => publicos.includes(p)));

export const artigoPorSlug = (slug: string | undefined, publicos: PublicoAjuda[]) =>
  artigosPara(publicos).find((a) => a.slug === slug) ?? null;

/** O artigo que explica a tela aberta, para o "?" do cabeçalho. */
export function artigoDaRota(pathname: string, publicos: PublicoAjuda[]): ArtigoAjuda | null {
  const caminho = pathname.replace(/\/+$/, "") || "/";
  // Rota com parâmetro (`/admin/alunos/:alunoId`) casa com qualquer valor naquele trecho.
  const casa = (rota: string) => {
    const a = rota.split("/");
    const b = caminho.split("/");
    return a.length === b.length && a.every((p, i) => p.startsWith(":") || p === b[i]);
  };
  return artigosPara(publicos).find((a) => a.rotas?.some(casa)) ?? null;
}

export const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/**
 * Busca sem acento e sem caixa. Todas as palavras precisam aparecer; título
 * vale mais que resumo, que vale mais que o corpo. Devolve um trecho do corpo
 * em volta da primeira palavra achada lá.
 */
export function buscarArtigos(
  termo: string,
  artigos: ArtigoAjuda[],
  textos: Record<string, string>,
): { artigo: ArtigoAjuda; trecho: string | null }[] {
  const palavras = normalizar(termo).split(/\s+/).filter((p) => p.length > 1);
  if (!palavras.length) return [];
  const resultados: { artigo: ArtigoAjuda; trecho: string | null; pontos: number }[] = [];
  for (const artigo of artigos) {
    const corpoOriginal = (textos[artigo.slug] ?? "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/[#>*`]/g, "");
    const titulo = normalizar(artigo.titulo);
    const resumo = normalizar(artigo.resumo);
    const corpo = normalizar(corpoOriginal);
    let pontos = 0;
    let todas = true;
    for (const p of palavras) {
      const noTitulo = titulo.includes(p);
      const noResumo = resumo.includes(p);
      const noCorpo = corpo.includes(p);
      if (!noTitulo && !noResumo && !noCorpo) {
        todas = false;
        break;
      }
      pontos += (noTitulo ? 10 : 0) + (noResumo ? 4 : 0) + (noCorpo ? 1 : 0);
    }
    if (!todas) continue;
    let trecho: string | null = null;
    const pos = palavras.map((p) => corpo.indexOf(p)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (pos !== undefined) {
      // A normalização não muda o tamanho do texto sem acento combinado, então
      // a posição vale para o original.
      const inicio = Math.max(0, pos - 60);
      trecho = `${inicio > 0 ? "…" : ""}${corpoOriginal.slice(inicio, pos + 100).replace(/\s+/g, " ").trim()}…`;
    }
    resultados.push({ artigo, trecho, pontos });
  }
  return resultados.sort((a, b) => b.pontos - a.pontos).map(({ artigo, trecho }) => ({ artigo, trecho }));
}
