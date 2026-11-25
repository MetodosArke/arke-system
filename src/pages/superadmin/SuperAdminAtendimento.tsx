import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Loader2, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { linkDoAtendimento } from "../../../supabase/functions/prime-prospeccao/fluxo";

/**
 * Visão Master → Atendimento (área comercial, 25/11/2026): o Prime da Icon
 * Prime embutido, com a marca da ArkeFit, em `atendimento.arkefit.com.br`. O
 * link de entrada vale 2 minutos e uma vez só: a tela pede um novo a cada
 * abertura e não guarda (docs/INTEGRACAO_PRIME.md, Etapa 2).
 */
export default function SuperAdminAtendimento() {
  const [params] = useSearchParams();
  const conversa = params.get("c");

  const link = useQuery({
    queryKey: ["atendimento-prime-link", conversa],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("prime-prospeccao", { body: { acao: "abrir_prime", conversa_id: conversa } });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível abrir o atendimento."));
      const url = linkDoAtendimento((data as { url?: unknown } | null)?.url);
      if (!url) throw new Error("O Prime devolveu um link fora do atendimento da ArkeFit.");
      return url;
    },
    // Link de uso único: nunca do cache, nunca de novo sozinho (recarregaria o iframe).
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (link.isLoading)
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Abrindo o atendimento…
      </div>
    );
  if (link.isError)
    return (
      <div role="alert" className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="max-w-md text-sm text-destructive">{(link.error as Error).message}</p>
        <Button size="sm" variant="outline" onClick={() => void link.refetch()} disabled={link.isFetching}>
          <RotateCw className="mr-2 h-4 w-4" aria-hidden /> Tentar de novo
        </Button>
      </div>
    );

  return (
    <div className="-m-3 flex flex-col sm:-m-4 md:-m-6">
      <div className="flex justify-end border-b border-border px-3 py-1">
        {/* O iframe é de outro domínio: a tela não vê se o link venceu. "Entrar de novo" pede outro. */}
        <Button variant="ghost" size="sm" onClick={() => void link.refetch()} disabled={link.isFetching}>
          <RotateCw className="mr-2 h-4 w-4" aria-hidden /> Entrar de novo
        </Button>
      </div>
      <iframe
        key={link.data}
        src={link.data}
        title="Atendimento ArkeFit"
        allow="microphone; clipboard-write"
        className="h-[calc(100dvh-7.5rem)] w-full border-0"
      />
    </div>
  );
}
