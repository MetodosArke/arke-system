import { useSearchParams } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { buildSectionsParceira } from "@/lib/menuPainel";
import { cn } from "@/lib/utils";

/** O que cada item do plano faz, numa frase (a vitrine da academia parceira). */
const O_QUE_FAZ: Record<string, string> = {
  dashboard: "A Home: o dia da academia num olhar, com o que precisa de atenção.",
  atendimento: "A fila de atendimento: cada pendência de aluno com responsável, prazo e desfecho.",
  mensagens: "O chat da equipe com os alunos, no app.",
  alunos: "A ficha de cada aluno: treino, dieta, avaliação física, frequência e situação.",
  funil: "O funil de vendas: cada interessado do primeiro contato à matrícula.",
  ronda: "A Ronda Diária: quem precisa de uma ligação hoje para não sair.",
  treinos: "A prescrição de treinos, com o acervo de exercícios e o snapshot imutável.",
  dietas: "A prescrição de dietas pela nutricionista da academia, inclusive por PDF.",
  engajamento: "Desafios, competições e o feed da academia.",
  comunicados: "Os avisos da academia para os alunos, por push e e-mail.",
  "checkin-qr": "O check-in por QR Code na recepção.",
  loja: "A loja da academia: produtos e vendas no balcão.",
  "gestao-360": "A Gestão 360°: a evasão, a receita e a equipe em números.",
  "relatorio-semanal": "O resumo da semana, por e-mail, para a gestão.",
  acompanhamento: "O Acompanhamento ARKE: o que a equipe da ArkeFit fez pela sua academia.",
  equipe: "A equipe: os acessos de cada pessoa, por papel.",
  financeiro: "O financeiro: mensalidades, cobrança automática e comissões.",
  organizacao: "A organização: os planos, a marca no app e os dados da academia.",
  catracas: "As catracas: a liberação pelo app, com a biometria de quem autorizou.",
  "configuracoes/integracoes": "As integrações com os sistemas que a academia já usa.",
};

/**
 * A vitrine da academia parceira (Módulo Parceiro, 01/12/2026): os itens do
 * menu com cadeado levam aqui, que mostra o que cada um faz e o botão para
 * falar com a ArkeFit. É a porta para o plano completo.
 */
export default function ParceiraVitrine() {
  const [busca] = useSearchParams();
  const escolhido = busca.get("item");
  const secoes = buildSectionsParceira().filter((s) => s.items.every((i) => i.bloqueado));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Lock className="h-5 w-5 text-primary" aria-hidden /> Disponível no plano ArkeFit
        </h1>
        <p className="text-sm text-muted-foreground">
          Sua academia já está dentro do sistema como parceira. Com o plano ArkeFit, a equipe toda usa o painel e os alunos usam o
          app, para acompanhar cada um e reduzir a evasão.
        </p>
        <Button asChild size="sm" className="mt-2">
          <a href="mailto:suporte@arkefit.com.br?subject=Quero%20conhecer%20o%20plano%20ArkeFit">
            <Mail className="mr-1.5 h-4 w-4" aria-hidden /> Falar com a ArkeFit
          </a>
        </Button>
      </div>
      {secoes.map((s) => (
        <Card key={s.label}>
          <CardContent className="grid gap-2 p-4 sm:grid-cols-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:col-span-2">{s.label.replace(" · plano ArkeFit", "")}</p>
            {s.items.map((i) => {
              const chave = new URLSearchParams(i.path.split("?")[1]).get("item") ?? "";
              return (
                <div
                  key={i.path}
                  className={cn("flex gap-3 rounded-lg border p-3", chave === escolhido && "border-primary bg-primary/10")}
                  aria-current={chave === escolhido ? "true" : undefined}
                >
                  <i.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                  <div>
                    <p className="text-sm font-medium">{i.label}</p>
                    <p className="text-xs text-muted-foreground">{O_QUE_FAZ[chave] ?? "Parte do sistema completo da ArkeFit."}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
