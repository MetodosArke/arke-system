import type { FaixaTemperatura } from "@/lib/temperaturaLead";
import type { FaseRondaArkefit } from "@/lib/rondaArkefit";

/** Um item da Ronda da ArkeFit, com o que a tela soma ao que vem do banco. */
export type ItemRondaArkefit = {
  id: string;
  data: string;
  fase: FaseRondaArkefit;
  motivo: string;
  nome: string;
  telefone: string | null;
  responsavel_id: string | null;
  lead_id: string | null;
  organization_id: string | null;
  aluno_id: string | null;
  feito_em: string | null;
  /** A frente: a do lead; academia para a organização; pessoa física para o aluno do Método direto. */
  frente: string;
  /** O nome do negócio para o roteiro: a academia do lead, ou o nome da organização. */
  negocio: string | null;
  /** A etapa do lead (nula fora dos leads, ou para quem não lê o Pipeline). */
  lead_status: string | null;
  temperatura: { pontos: number; faixa: FaixaTemperatura } | null;
  responsavel_nome: string | null;
};

export const COLUNAS_ITEM = "id, data, fase, motivo, nome, telefone, responsavel_id, lead_id, organization_id, aluno_id, feito_em";
