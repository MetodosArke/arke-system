import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { perfisDosUsuarios } from "@/lib/perfis";
import { invalidarRonda } from "@/lib/rondaDiaria";

const SEM = "sem-professor";

/** Os professores ativos da academia, com o nome (ficha, lote e filtro da Ronda). */
export function useProfessoresDaAcademia(organizationId: string | null) {
  return useQuery({
    queryKey: ["professores-da-academia", organizationId],
    enabled: !!organizationId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organization_members")
        .select("user_id")
        .eq("organization_id", organizationId!)
        .eq("role", "professor")
        .eq("status", "active");
      if (error) throw error;
      const perfis = await perfisDosUsuarios((data ?? []).map((m) => m.user_id));
      return (data ?? []).map((m) => ({ id: m.user_id, nome: perfis.get(m.user_id)?.full_name ?? "Professor" }));
    },
  });
}

/**
 * O professor de referência de um aluno (ficha) ou de vários (lote). Gestão e
 * recepção; grava só por `definir_professor_referencia` (Ronda Diária).
 */
export function ProfessorReferencia({
  organizationId,
  alunoIds,
  valorAtual,
  aoMudar,
}: {
  organizationId: string;
  alunoIds: string[];
  valorAtual: string | null;
  aoMudar?: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const professores = useProfessoresDaAcademia(organizationId);
  const definir = useMutation({
    mutationFn: async (professorId: string | null) => {
      const { error } = await supabase.rpc("definir_professor_referencia", {
        _organization_id: organizationId,
        _aluno_ids: alunoIds,
        _professor_id: professorId,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível salvar o professor.");
    },
    onSuccess: () => {
      toast({ title: "Professor de referência salvo" });
      invalidarRonda(queryClient);
      aoMudar?.();
    },
    onError: (e: Error) => toast({ title: "Não salvou", description: e.message, variant: "destructive" }),
  });

  return (
    <Select
      value={valorAtual ?? SEM}
      onValueChange={(v) => definir.mutate(v === SEM ? null : v)}
      disabled={definir.isPending || professores.isLoading || professores.isError}
    >
      <SelectTrigger aria-label="Professor de referência">
        <SelectValue placeholder="Professor de referência" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SEM}>Sem professor (Ronda geral)</SelectItem>
        {(professores.data ?? []).map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
