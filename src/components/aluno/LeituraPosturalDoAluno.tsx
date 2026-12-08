import { useState } from "react";
import { CheckCircle2, PersonStanding } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { AvisoPerfilSimulado } from "@/components/AvisoPerfilSimulado";
import AutoleituraPostural from "@/components/mapa/AutoleituraPostural";
import { EstimativaParaAPessoa } from "@/components/mapa/EstimativaParaAPessoa";
import { useEstimativaVisivel } from "@/hooks/useEstimativaVisivel";
import { emPerfilSimulado } from "@/lib/impersonation";
import { medirLeitura } from "@/lib/leituraPostural";
import type { LeituraDoMapa } from "@/lib/mapa/autoleitura";
import type { Json } from "@/integrations/supabase/types";

/**
 * A leitura postural do aluno do Método, feita no próprio celular (a foto
 * nunca sai do aparelho: vão ao mentor só os pontos do corpo e as medidas).
 * Serve ao fim do acolhimento (com "Agora não", em `onPular`) e à tela do
 * Mapa, para quem pulou. Grava pela função do banco, que confere o aluno, o
 * consentimento de saúde e o menor.
 */
export function LeituraPosturalDoAluno({ onPular }: { onPular?: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const simulado = emPerfilSimulado();
  const estimativaVisivel = useEstimativaVisivel();
  const [etapa, setEtapa] = useState<"convite" | "lendo" | "feita">("convite");
  const [erro, setErro] = useState<string | null>(null);
  const [silhueta, setSilhueta] = useState<LeituraDoMapa["silhueta"]>(null);

  const gravar = useMutation({
    mutationFn: async (leitura: LeituraDoMapa) => {
      const { error } = await supabase.rpc("gravar_autoleitura_do_aluno", {
        _versao_regra: leitura.versao_regra,
        _medidas: { lista: medirLeitura(leitura.pontos) } as unknown as Json,
        _achados: leitura.achados as unknown as Json,
        _pontos: leitura.pontos as unknown as Json,
        _silhueta: (leitura.silhueta ?? null) as unknown as Json,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível guardar a leitura.");
    },
    onSuccess: (_, leitura) => {
      setErro(null);
      setSilhueta(leitura.silhueta);
      setEtapa("feita");
      toast({ title: "Leitura postural guardada", description: "Só os pontos do corpo saíram do aparelho." });
      // O relatório aberto depois já traz a leitura nova.
      void queryClient.invalidateQueries({ queryKey: ["relatorio-mapa-leitura"] });
    },
    onError: (e: Error) => setErro(e.message),
  });

  if (etapa === "lendo") {
    return (
      <AutoleituraPostural
        quem="o seu mentor ARKE"
        aceite="A leitura usa o consentimento de saúde que você já deu no Método. As fotos são lidas neste aparelho e não saem dele: vão ao seu mentor só os pontos do corpo e as medidas."
        rotuloEnviar="Enviar a leitura"
        enviando={gravar.isPending}
        erro={erro}
        onEnviar={(l) => gravar.mutate(l)}
        onPular={() => setEtapa("convite")}
      />
    );
  }

  if (etapa === "feita") {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-1.5 text-sm text-success">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Leitura postural guardada. O seu mentor já pode ler.
        </p>
        {estimativaVisivel.data === true && silhueta && <EstimativaParaAPessoa silhueta={silhueta} />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm">
        <PersonStanding className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Quer fazer a sua leitura postural agora? São quatro fotos tiradas no seu celular, que não saem dele: o seu mentor recebe só os pontos do
          corpo.
        </span>
      </p>
      {simulado && <AvisoPerfilSimulado />}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={simulado} onClick={() => setEtapa("lendo")}>
          {onPular ? "Fazer agora" : "Fazer a leitura postural"}
        </Button>
        {onPular && (
          <Button size="sm" variant="ghost" onClick={onPular}>
            Agora não
          </Button>
        )}
      </div>
    </div>
  );
}
