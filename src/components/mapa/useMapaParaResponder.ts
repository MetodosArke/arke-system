import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMapasDoAluno, useMeuMapaDeLead, useRespostasDoMapa } from "@/components/mapa/consultasMapa";
import { useMensalidadesConfirmadas } from "@/components/app/consultasMensalidade";
import { faixaDaIdade, perguntasDoTamanho, type Tamanho } from "@/lib/mapa/conteudo";
import { caminhoEConquista, primeiroCheckDoMapa, type Respostas } from "@/lib/mapa/calculo";
import { mapaPendente } from "@/lib/mapa/checkRota";
import { voltaPedeMapaNovo } from "@/lib/cicloPago";
import { idadeEm } from "@/lib/menorDeIdade";
import { dataBrasilia, hojeBrasilia } from "@/lib/dataBrasilia";
import { mensagemDoBanco } from "@/lib/erroDoBanco";

/**
 * O Mapa que o aluno vai responder pelo app: o tamanho, as perguntas que
 * faltam e o envio. Serve à tela do Mapa (`AlunoMapa`) e ao acolhimento do
 * Método (`Onboarding`), que desde 01/12/2026 é o Mapa Completo.
 *
 * - O tamanho é o da academia (Padrão, salvo outra escolha); no Método, o
 *   Completo.
 * - Quem tem um Mapa recente menor vê só as perguntas que faltam ("completar").
 * - Quem não tem Mapa recente, mas fez o Mapa como lead nos últimos 90 dias
 *   (o mesmo e-mail), começa com aquelas respostas e vê só o que falta
 *   (14/12/2026). Envia como aluno, com o aceite do app.
 * - A faixa de idade sai da data de nascimento, sem perguntar.
 */
export function useMapaParaResponder(o: { alunoId: string | null; organizationId: string | null | undefined; completo: boolean }) {
  const queryClient = useQueryClient();
  const hoje = hojeBrasilia();

  const contexto = useQuery({
    queryKey: ["mapa-contexto-aluno", o.alunoId, o.organizationId],
    enabled: !!o.alunoId && !!o.organizationId,
    queryFn: async () => {
      const [{ data: aluno, error: e1 }, { data: org, error: e2 }] = await Promise.all([
        supabase.from("alunos").select("data_nascimento").eq("id", o.alunoId!).single(),
        supabase.from("organizations").select("mapa_tamanho").eq("id", o.organizationId!).maybeSingle(),
      ]);
      if (e1) throw e1;
      if (e2) throw e2;
      return { nascimento: aluno.data_nascimento as string | null, tamanho: ((org?.mapa_tamanho as Tamanho | undefined) ?? "padrao") as Tamanho };
    },
  });
  const mapas = useMapasDoAluno(o.alunoId);
  const confirmadas = useMensalidadesConfirmadas(o.alunoId);
  const ultimo = mapas.data?.[0] ?? null;
  const tamanho: Tamanho = o.completo ? "completo" : (contexto.data?.tamanho ?? "padrao");
  const respondidoEm = ultimo ? dataBrasilia(new Date(ultimo.respondido_em)) : null;
  const pendente =
    mapas.data && confirmadas.data
      ? mapaPendente(respondidoEm, hoje, {
          voltaPedeMapaNovo: voltaPedeMapaNovo(confirmadas.data, respondidoEm),
          tamanhoDoUltimo: ultimo?.tamanho ?? null,
          tamanhoAlvo: tamanho,
        })
      : undefined;
  // As respostas do último Mapa recente: para completar, e para o acolhimento
  // saber se o Completo já está respondido. Sem as respostas (quem retirou o
  // consentimento de saúde teve as respostas apagadas), refaz inteiro.
  const recente = !!ultimo && (pendente === null || pendente === "completar");
  const anteriores = useRespostasDoMapa(ultimo?.id, recente);
  const completar = pendente === "completar" && !!anteriores.data;
  // Sem Mapa próprio recente: as respostas que a pessoa deu como lead. Uma
  // falha aqui não prende ninguém: o Mapa só começa vazio, como antes.
  const doLead = useMeuMapaDeLead(pendente === "fazer");
  const respostasDoLead = useMemo(() => {
    if (pendente !== "fazer" || !doLead.data) return {};
    const deste = new Set(perguntasDoTamanho(tamanho).map((p) => String(p.n)));
    return Object.fromEntries(Object.entries(doLead.data).filter(([n]) => deste.has(n)));
  }, [pendente, doLead.data, tamanho]);
  /** O último Mapa já é deste tamanho, recente e com as respostas guardadas. */
  const jaRespondido = pendente === null && !!ultimo && ultimo.tamanho === tamanho && !!anteriores.data;

  const faixa = useMemo(() => {
    const idade = contexto.data?.nascimento ? idadeEm(contexto.data.nascimento, hoje) : null;
    return idade == null ? null : faixaDaIdade(idade);
  }, [contexto.data?.nascimento, hoje]);

  const iniciais: Respostas = useMemo(
    () => ({ ...respostasDoLead, ...(completar ? (anteriores.data ?? {}) : {}), ...(faixa != null ? { "1": [faixa] } : {}) }),
    [respostasDoLead, completar, anteriores.data, faixa],
  );
  const perguntas = perguntasDoTamanho(tamanho).filter((p) => !(String(p.n) in iniciais));

  /** Grava o Mapa (as iniciais mais as respostas novas) pela função do banco. */
  async function enviarMapa(respostas: Respostas) {
    const tudo = { ...iniciais, ...respostas };
    const { caminho, conquista } = caminhoEConquista(tudo);
    const { error } = await supabase.rpc("responder_mapa", {
      _aluno_id: o.alunoId!,
      _tamanho: tamanho,
      _respostas: tudo,
      _caminho: caminho ?? "",
      _primeira_conquista: conquista ?? (null as unknown as number),
      _faixa_idade: (Array.isArray(tudo["1"]) ? tudo["1"][0] : null) ?? (null as unknown as number),
      _primeiro_check: primeiroCheckDoMapa(tudo),
    });
    if (error) throw new Error(mensagemDoBanco(error, "Não foi possível enviar o Mapa. Tente de novo."));
    void queryClient.invalidateQueries({ queryKey: ["mapas-do-aluno", o.alunoId] });
  }

  const carregando = contexto.isLoading || mapas.isLoading || confirmadas.isLoading || (recente && anteriores.isLoading) || (pendente === "fazer" && doLead.isLoading);
  const erro = contexto.error || mapas.error || confirmadas.error || anteriores.error;
  const tentarDeNovo = () => {
    void contexto.refetch();
    void mapas.refetch();
    void confirmadas.refetch();
    if (recente) void anteriores.refetch();
  };

  return { carregando, erro, tentarDeNovo, tamanho, pendente, completar, jaRespondido, iniciais, perguntas, enviarMapa };
}
