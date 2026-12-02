import { useQuery } from "@tanstack/react-query";
import { Ruler, ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { ROTULO_MEDIDA, VERSAO_REGRA, type ChaveMedida } from "@/lib/leituraPostural";
import { useEstimativaVisivel } from "@/hooks/useEstimativaVisivel";
import { prontoParaLigar } from "@/lib/calibracaoComposicao";
import { decimal } from "@/lib/numeros";

/**
 * A calibração do leitor de postura (Módulo Parceiro, 01/12/2026): por achado
 * e por versão da regra, quantas leituras o tiveram, quantas o profissional
 * conferiu, a porcentagem de concordância e os comentários. É com isso que o
 * Jean ajusta as faixas (`src/lib/leituraPostural.ts`, versão nova). Sem nome
 * de ninguém e sem foto.
 */
const erro = (n: number | null, un: string) => (n === null ? "sem medida" : `${decimal(n, 1)} ${un}`);

/**
 * A estimativa do corpo por foto (02/12/2026): o erro médio de cada medida
 * contra a fita e do % contra a bioimpedância, por versão da regra. Com 50
 * conferências na cintura e o erro dentro do limite, está pronta para ligar;
 * quem liga é o responsável, em `plataforma_config`.
 */
function EstimativaDoCorpo() {
  const visivel = useEstimativaVisivel();
  const calibracao = useQuery({
    queryKey: ["vm-calibracao-composicao-corporal"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("calibracao_composicao_corporal");
      if (error) throw error;
      return data ?? [];
    },
  });
  const linhas = calibracao.data ?? [];
  return (
    <section className="space-y-3" aria-labelledby="calibracao-corpo">
      <div className="space-y-1">
        <h2 id="calibracao-corpo" className="flex items-center gap-2 text-lg font-bold">
          <ScanLine className="h-5 w-5 text-primary" aria-hidden /> Estimativa do corpo por foto
        </h2>
        <p className="text-sm text-muted-foreground">
          A equipe lança a fita (pescoço, cintura e quadril) e, se houver, a bioimpedância ao lado da estimativa de cada leitura. Aqui está o erro
          médio por versão da regra. Ligar para a pessoa pede 50 conferências na cintura, erro de até 3 cm nela e, havendo bioimpedância, de até
          3,5 pontos no % de gordura.
        </p>
        <p className="text-sm">
          Para a pessoa:{" "}
          <strong>{visivel.isLoading ? "…" : visivel.data ? "ligada" : "desligada"}</strong>. A chave é <code>estimativa_corporal_visivel</code>{" "}
          em <code>plataforma_config</code> (0 desliga, 1 liga).
        </p>
      </div>
      {calibracao.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {calibracao.error && (
        <ErroAoCarregar oQue="a calibração da estimativa" onTentarDeNovo={() => void calibracao.refetch()} tentando={calibracao.isFetching} />
      )}
      {!calibracao.isLoading && !calibracao.error && linhas.length === 0 && (
        <p className="text-sm text-muted-foreground">Ainda não há conferências com a fita.</p>
      )}
      {linhas.length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {linhas.map((c) => {
              const { pronto, faltam } = prontoParaLigar(c);
              return (
                <div key={c.versao_regra} className="space-y-2 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      Regra v{c.versao_regra} <span className="text-xs text-muted-foreground">· {c.conferencias} conferências</span>
                    </p>
                    <Badge variant={pronto ? "default" : "outline"}>{pronto ? "Pronto para ligar" : "Em calibração"}</Badge>
                  </div>
                  <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Cintura ({c.com_cintura} com fita)</dt>
                      <dd className="tabular-nums">{erro(c.erro_cintura_cm, "cm")}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Quadril ({c.com_quadril} com fita)</dt>
                      <dd className="tabular-nums">{erro(c.erro_quadril_cm, "cm")}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Pescoço ({c.com_pescoco} com fita)</dt>
                      <dd className="tabular-nums">{erro(c.erro_pescoco_cm, "cm")}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">% de gordura ({c.com_bio} com bioimpedância)</dt>
                      <dd className="tabular-nums">{erro(c.erro_gordura_pct, "pontos")}</dd>
                    </div>
                  </dl>
                  {!pronto && <p className="text-xs text-muted-foreground">Falta: {faltam.join("; ")}.</p>}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </section>
  );
}

export default function SuperAdminCalibracao() {
  const calibracao = useQuery({
    queryKey: ["vm-calibracao-leitor"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("calibracao_leitor_postural");
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Ruler className="h-5 w-5 text-primary" aria-hidden /> Calibração do leitor de postura
        </h1>
        <p className="text-sm text-muted-foreground">
          Na revisão de cada leitura, o profissional concorda ou não com cada achado. Concordância baixa num achado pede revisar a
          faixa dele numa versão nova da regra (hoje, a v{VERSAO_REGRA}).
        </p>
      </div>
      {calibracao.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {calibracao.error && <ErroAoCarregar oQue="a calibração" onTentarDeNovo={() => void calibracao.refetch()} tentando={calibracao.isFetching} />}
      {!calibracao.isLoading && !calibracao.error && (calibracao.data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Ainda não há leituras com achados.</p>
      )}
      {(calibracao.data ?? []).length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {(calibracao.data ?? []).map((c) => (
              <div key={`${c.versao_regra}-${c.chave}`} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium">
                    {ROTULO_MEDIDA[c.chave as ChaveMedida] ?? c.chave} <span className="text-xs text-muted-foreground">· regra v{c.versao_regra}</span>
                  </p>
                  <p className="text-sm tabular-nums">
                    {c.concordancia === null ? "sem conferência" : `${decimal(c.concordancia, 1)}% de concordância`}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">
                  {c.leituras} {c.leituras === 1 ? "leitura" : "leituras"} com o achado · {c.conferidas} conferidas · {c.concordo} concordam
                </p>
                {c.comentarios.length > 0 && (
                  <ul className="list-disc pl-5 text-xs text-muted-foreground">
                    {c.comentarios.slice(0, 5).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <EstimativaDoCorpo />
    </div>
  );
}
