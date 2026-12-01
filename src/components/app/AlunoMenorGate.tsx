import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CarregandoTela } from "@/components/CarregandoPagina";
import { AutorizacaoResponsavel } from "@/components/responsavel/AutorizacaoResponsavel";
import { chaveMenorDeIdade, useMenorDeIdade } from "@/components/responsavel/useMenorDeIdade";
import { portaoDoMenor, PROPOSITO_QUE_APROVA_O_APP } from "@/lib/menorDeIdade";
import { formatarDataBR } from "@/lib/dataBrasilia";

/**
 * Aluno menor de idade: tudo só com a aprovação do responsável (decisão de
 * 01/12/2026). O app inteiro do menor, Free ou Método, fica nesta tela de
 * espera até o responsável aprovar pelo link do e-mail. A aprovação é o aceite
 * de saúde que já existe (`PROPOSITO_QUE_APROVA_O_APP`).
 *
 * A tela mostra o estado do pedido e deixa pedir de novo (o mesmo
 * `responsavel-pedido`); a recepção também reenvia, pela ficha. O adulto, quem
 * não tem data de nascimento (vale a trava da data, como antes) e a leitura que
 * falhou passam direto (`portaoDoMenor`).
 *
 * Gate de experiência: quem recusa o que é sensível é o banco.
 */
export function AlunoMenorGate({ children }: { children: React.ReactNode }) {
  const { alunoId, organization, metodoArkeAtivo, signOut } = useAuth();
  const queryClient = useQueryClient();
  const menor = useMenorDeIdade(alunoId);
  const portao = portaoDoMenor({
    carregando: !!alunoId && menor.carregando,
    falhou: menor.falhou,
    situacao: menor.situacao,
    aprovado: !!menor.aceiteVigente(PROPOSITO_QUE_APROVA_O_APP),
  });

  if (!alunoId || !organization || portao === "seguir") return <>{children}</>;
  if (portao === "esperar") return <CarregandoTela />;

  const vencido =
    !menor.pedidoAberto && menor.ultimoPedido && !menor.ultimoPedido.respondido_em && !menor.ultimoPedido.cancelado_em
      ? menor.ultimoPedido
      : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="items-center text-center">
          <UserRound className="mb-2 h-10 w-10 text-primary" aria-hidden="true" />
          <CardTitle>Aguardando a aprovação do seu responsável</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">
            Você tem menos de 18 anos. Para usar o app da {organization.nome}, o seu responsável legal (pai, mãe ou quem
            responde por você) precisa aprovar, pelo link que vai ao e-mail dele. Assim que ele aprovar, o app abre.
          </p>
          {vencido && (
            <p className="text-xs text-warning">
              O último pedido, enviado a {vencido.responsavel_nome} em {formatarDataBR(vencido.enviado_em)}, venceu em{" "}
              {formatarDataBR(vencido.expira_em)} sem resposta. Envie de novo abaixo.
            </p>
          )}
          <AutorizacaoResponsavel alunoId={alunoId} organizationId={organization.id} noMetodo={metodoArkeAtivo} />
          <p className="text-xs text-muted-foreground">A recepção da academia também pode enviar o pedido de novo.</p>
          <div className="flex flex-col gap-2">
            <Button variant="outline" onClick={() => void queryClient.invalidateQueries({ queryKey: chaveMenorDeIdade(alunoId) })}>
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" /> Já aprovou? Verificar de novo
            </Button>
            <Button variant="ghost" onClick={() => void signOut()}>
              Sair
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
