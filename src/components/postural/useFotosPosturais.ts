import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { VISTAS, caminhoDaFoto, type LeituraGravada, type Vista } from "@/lib/leituraPostural";

/**
 * Os endereços assinados (1 hora) das fotos guardadas de uma leitura. Sem
 * fotos guardadas, nada: o desenho sai só com os pontos. A regra do Storage
 * decide quem vê (`pode_ver_foto_postural`): o aluno, as dele; a equipe, só
 * com a autorização vigente.
 */
export function useFotosPosturais(leitura: LeituraGravada | null | undefined) {
  return useQuery({
    queryKey: ["fotos-posturais", leitura?.id],
    enabled: !!leitura?.fotos_guardadas,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const vistas = VISTAS.filter((v) => leitura!.pontos[v]);
      const { data, error } = await supabase.storage
        .from("avaliacao-postural")
        .createSignedUrls(vistas.map((v) => caminhoDaFoto(leitura!, v)), 3600);
      if (error) throw error;
      const urls: Partial<Record<Vista, string>> = {};
      vistas.forEach((v, i) => {
        const url = data?.[i]?.signedUrl;
        if (url) urls[v] = url;
      });
      return urls;
    },
  });
}
