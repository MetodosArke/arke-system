import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Landmark } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAcessoArkefit } from "@/hooks/useAcessoArkefit";
import { useAcademiasDaCarteira, type Tenant } from "@/hooks/useAcademiasDaCarteira";
import { useToast } from "@/hooks/use-toast";
import { OrganizacaoPerfilSheet } from "@/components/superadmin/OrganizacaoPerfilSheet";
import { FaturamentoB2b } from "@/components/superadmin/FaturamentoB2b";
import { SituacaoDeHoje } from "@/components/superadmin/financeiro/SituacaoDeHoje";
import { ReceitaDaArkefit } from "@/components/superadmin/financeiro/ReceitaDaArkefit";
import { AcademiasDoFinanceiro } from "@/components/superadmin/financeiro/AcademiasDoFinanceiro";
import { RepassesDasParceiras } from "@/components/superadmin/financeiro/RepassesDasParceiras";
import { Saldos } from "@/components/superadmin/financeiro/Saldos";
import { FechamentoDoMes } from "@/components/superadmin/financeiro/FechamentoDoMes";
import { CHAVE_FINANCEIRO } from "@/components/superadmin/financeiro/consultas";

/**
 * O Financeiro único (16/12/2026): tudo do dinheiro da ArkeFit numa página só,
 * sem abas. Só a área Financeiro, com as duas etapas; os repasses das
 * parceiras, só o Sócio. Quem decide é o RLS e as RPCs.
 */
export default function SuperAdminFinanceiro() {
  const { pode } = useAcessoArkefit();
  const socio = pode("socio");
  const { toast } = useToast();
  const qc = useQueryClient();
  const carteira = useAcademiasDaCarteira();
  const [ficha, setFicha] = useState<Tenant | null>(null);
  const [faturando, setFaturando] = useState<Tenant | null>(null);

  const abrir = (id: string) => {
    const t = carteira.data?.find((x) => x.organization_id === id);
    if (t) return setFicha(t);
    if (carteira.isError) void carteira.refetch();
    toast({
      title: carteira.isError ? "Não foi possível abrir a ficha" : "A ficha ainda está carregando",
      description: "Tente de novo em instantes.",
      variant: carteira.isError ? "destructive" : undefined,
    });
  };
  // O que se muda na ficha (mensalidade, repasse, conta) muda a lista.
  const reler = () => void qc.invalidateQueries({ queryKey: [CHAVE_FINANCEIRO] });

  return (
    <div className="space-y-8">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Landmark className="h-6 w-6 text-primary" aria-hidden="true" /> Financeiro
      </h1>
      <SituacaoDeHoje socio={socio} onAbrirAcademia={abrir} />
      <ReceitaDaArkefit />
      <AcademiasDoFinanceiro socio={socio} onAbrir={abrir} />
      {socio && (
        <section id="repasses-parceiras" aria-labelledby="titulo-repasses" className="scroll-mt-4 space-y-3">
          <h2 id="titulo-repasses" className="text-lg font-bold">
            Repasses das parceiras
          </h2>
          <RepassesDasParceiras />
        </section>
      )}
      <section aria-labelledby="titulo-saldos" className="space-y-3">
        <h2 id="titulo-saldos" className="text-lg font-bold">
          Saldos e fechamento do mês
        </h2>
        <Saldos />
        <FechamentoDoMes />
      </section>

      <OrganizacaoPerfilSheet
        tenant={ficha}
        onOpenChange={(aberta) => {
          if (aberta) return;
          setFicha(null);
          reler();
        }}
        onFaturamento={() => {
          setFaturando(ficha);
          setFicha(null);
        }}
      />
      <Dialog open={!!faturando} onOpenChange={(aberto) => !aberto && setFaturando(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Faturamento</DialogTitle>
            <DialogDescription>{faturando?.nome}</DialogDescription>
          </DialogHeader>
          {faturando && (
            <FaturamentoB2b
              organizationId={faturando.organization_id}
              cnpjCpf={faturando.cnpj_cpf ?? ""}
              telefone={faturando.telefone ?? ""}
              avisoDoCadastro={
                pode("cadastro")
                  ? "Falta o CNPJ/CPF ou o telefone da academia, que o Asaas exige para cobrar. Cadastre na Visão Geral, em Editar Informações."
                  : "Falta o CNPJ/CPF ou o telefone da academia, que o Asaas exige para cobrar. Peça a quem cuida do cadastro (o Comercial ou um sócio)."
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
