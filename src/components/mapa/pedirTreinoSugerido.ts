import { supabase } from "@/integrations/supabase/client";

/**
 * Depois do Mapa, pede o treino sugerido (publicar-treino-boas-vindas). A
 * função não sobrepõe treino que já existe. Uma falha aqui não desfaz o Mapa:
 * o mentor ou o professor publica o treino do mesmo jeito.
 */
export async function pedirTreinoSugerido(): Promise<"publicado" | "orientacao" | null> {
  const { data, error } = await supabase.functions.invoke<{ published?: boolean; reason?: string }>("publicar-treino-boas-vindas", { body: {} });
  if (error || !data) return null;
  if (data.published) return "publicado";
  return data.reason === "precisa_orientacao" ? "orientacao" : null;
}

export const AVISO_TREINO_SUGERIDO = {
  publicado: "O seu treino sugerido já está em Treinos, para você começar.",
  orientacao: "Fale com o seu mentor ou professor antes de começar: a equipe já foi avisada para montar o seu treino com você.",
} as const;
