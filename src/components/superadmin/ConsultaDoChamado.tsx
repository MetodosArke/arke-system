import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarClock, ClipboardCheck, ExternalLink, FileText, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { decimal } from "@/lib/numeros";
import { ROTULO_STATUS_CONSULTA, rotuloConsulta, type StatusConsulta } from "@/lib/agendaMetodo";

export type ConsultaResumo = {
  id: string;
  tipo: string;
  status: string;
  data_prevista: string;
  marcada_para: string | null;
  link_chamada: string | null;
  preconsulta_preenchida?: boolean;
};

const ESCALA = ["", "Muito baixa", "Baixa", "Média", "Boa", "Muito boa"];

/** O instante do banco no formato do datetime-local, na hora do aparelho. */
function paraCampoDataHora(valor: string | null): string {
  if (!valor) return "";
  const d = new Date(valor);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const dataHora = (iso: string) =>
  formatarDataBR(iso, { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * A consulta do Método dentro do chamado (fila) ou da ficha: a data, o link
 * da chamada (o vídeo é por fora) e as três ações do mentor — marcar ou
 * remarcar, ver a pré-consulta e registrar. Marcar e registrar vão pelas
 * funções do banco, que conferem a equipe do Método e o aluno no Método.
 */
export function AcoesDaConsulta({
  consulta,
  alunoNome,
  onMudou,
}: {
  consulta: ConsultaResumo;
  alunoNome: string;
  onMudou: () => void;
}) {
  const { toast } = useToast();
  const [marcando, setMarcando] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  const [vendoPre, setVendoPre] = useState(false);
  const [quando, setQuando] = useState("");
  const [link, setLink] = useState("");
  const [desfecho, setDesfecho] = useState<"feita" | "faltou">("feita");
  const [resumo, setResumo] = useState("");
  const [passo, setPasso] = useState("");
  const marcada = consulta.status === "marcada" || consulta.status === "remarcada";
  const nome = rotuloConsulta(consulta.tipo);

  const marcar = useMutation({
    mutationFn: async (f: { quando: string; link: string }) => {
      const { error } = await supabase.rpc("marcar_consulta_metodo", {
        _consulta_id: consulta.id,
        // datetime-local vem na hora do aparelho; o Date a converte para o instante certo.
        _quando: new Date(f.quando).toISOString(),
        _link: f.link.trim() || undefined,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível marcar a consulta.");
    },
    onSuccess: () => {
      toast({ title: marcada ? "Consulta remarcada" : "Consulta marcada", description: "O aluno vê a data e o link no app." });
      setMarcando(false);
      onMudou();
    },
    onError: (e: Error) => toast({ title: "Não foi possível marcar", description: e.message, variant: "destructive" }),
  });

  const registrar = useMutation({
    mutationFn: async (f: { desfecho: "feita" | "faltou"; resumo: string; passo: string }) => {
      const { error } = await supabase.rpc("registrar_consulta_metodo", {
        _consulta_id: consulta.id,
        _desfecho: f.desfecho,
        _resumo: f.resumo.trim() || undefined,
        _proximo_passo: f.passo.trim() || undefined,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível registrar a consulta.");
    },
    onSuccess: (_d, f) => {
      toast({
        title: "Consulta registrada",
        description: f.desfecho === "feita" ? "O chamado fechou e a próxima consulta já está na agenda." : "A mesma consulta ficou prevista para daqui a 2 dias.",
      });
      setRegistrando(false);
      setResumo("");
      setPasso("");
      onMudou();
    },
    onError: (e: Error) => toast({ title: "Não foi possível registrar", description: e.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <CalendarClock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        <span className="font-medium">{nome.charAt(0).toUpperCase() + nome.slice(1)}</span>
        <span className="text-muted-foreground">
          · {ROTULO_STATUS_CONSULTA[consulta.status as StatusConsulta] ?? consulta.status}
          {marcada && consulta.marcada_para
            ? ` para ${dataHora(consulta.marcada_para)}`
            : ` · prevista para ${formatarDataBR(consulta.data_prevista, { day: "2-digit", month: "2-digit" })}`}
        </span>
        {marcada && consulta.preconsulta_preenchida !== undefined && (
          <span className={consulta.preconsulta_preenchida ? "text-success" : "text-warning"}>
            · pré-consulta {consulta.preconsulta_preenchida ? "preenchida" : "ainda em branco"}
          </span>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {marcada && consulta.link_chamada && (
          <Button size="sm" variant="outline" asChild>
            <a href={consulta.link_chamada} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Abrir a chamada
            </a>
          </Button>
        )}
        <Button
          size="sm"
          variant={marcada ? "outline" : "default"}
          onClick={() => {
            setQuando(paraCampoDataHora(consulta.marcada_para));
            setLink(consulta.link_chamada ?? "");
            setMarcando(true);
          }}
        >
          <CalendarClock className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          {marcada ? "Remarcar" : "Marcar a consulta"}
        </Button>
        {marcada && (
          <Button size="sm" variant="outline" onClick={() => setVendoPre(true)}>
            <FileText className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Ver pré-consulta
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={() => setRegistrando(true)}>
          <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          Registrar
        </Button>
      </div>

      <Dialog open={marcando} onOpenChange={(a) => !a && setMarcando(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{marcada ? "Remarcar" : "Marcar"} a {nome}</DialogTitle>
            <DialogDescription>
              {alunoNome}. O vídeo é por fora (Google Meet ou similar): cole o link da chamada. O aluno vê a data e o link no app e
              recebe o pedido da pré-consulta 3 dias antes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="consulta-quando">Data e hora</Label>
              <Input id="consulta-quando" type="datetime-local" value={quando} onChange={(e) => setQuando(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="consulta-link">Link da chamada (opcional)</Label>
              <Input id="consulta-link" type="url" inputMode="url" placeholder="https://meet.google.com/..." value={link} onChange={(e) => setLink(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setMarcando(false)}>
              Voltar
            </Button>
            <Button disabled={!quando || marcar.isPending} onClick={() => marcar.mutate({ quando, link })}>
              {marcar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              {marcada ? "Remarcar" : "Marcar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={registrando} onOpenChange={(a) => !a && setRegistrando(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar a {nome}</DialogTitle>
            <DialogDescription>
              {alunoNome}. O resumo fica no histórico do aluno e fecha o chamado; a próxima consulta da jornada entra na agenda sozinha.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2" role="radiogroup" aria-label="Como terminou">
              {(["feita", "faltou"] as const).map((d) => (
                <Button key={d} type="button" size="sm" role="radio" aria-checked={desfecho === d} variant={desfecho === d ? "default" : "outline"} onClick={() => setDesfecho(d)}>
                  {d === "feita" ? "Consulta feita" : "O aluno faltou"}
                </Button>
              ))}
            </div>
            {desfecho === "feita" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="consulta-resumo">Resumo da consulta</Label>
                  <Textarea id="consulta-resumo" rows={4} maxLength={4000} value={resumo} onChange={(e) => setResumo(e.target.value)} placeholder="O que foi conversado e decidido" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="consulta-passo">Próximo passo (opcional)</Label>
                  <Input id="consulta-passo" maxLength={1000} value={passo} onChange={(e) => setPasso(e.target.value)} placeholder="Ex.: ajustar o treino de pernas até sexta" />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRegistrando(false)}>
              Voltar
            </Button>
            <Button
              disabled={registrar.isPending || (desfecho === "feita" && !resumo.trim())}
              onClick={() => registrar.mutate({ desfecho, resumo, passo })}
            >
              {registrar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={vendoPre} onOpenChange={setVendoPre}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pré-consulta — {alunoNome}</DialogTitle>
            <DialogDescription>O que o aluno preencheu para a {nome}, e o que ficou em branco.</DialogDescription>
          </DialogHeader>
          {vendoPre && <PreconsultaPreenchida consultaId={consulta.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

type Preconsulta = {
  peso_kg: number | null;
  cintura_cm: number | null;
  leitura_postural_id: string | null;
  como_esta: string | null;
  conquistas: string | null;
  dificuldades: string | null;
  energia: number | null;
  sono: number | null;
  respondida_em: string;
};

/** A pré-consulta, item por item; o que ficou em branco aparece como em branco. */
export function PreconsultaPreenchida({ consultaId }: { consultaId: string }) {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["preconsulta-metodo", consultaId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preconsultas_metodo")
        .select("peso_kg, cintura_cm, leitura_postural_id, como_esta, conquistas, dificuldades, energia, sono, respondida_em")
        .eq("consulta_id", consultaId)
        .maybeSingle();
      if (error) throw error;
      return data as Preconsulta | null;
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-6" role="status">
        <Loader2 className="h-5 w-5 animate-spin text-primary" aria-label="Carregando a pré-consulta" />
      </div>
    );
  }
  if (error) return <ErroAoCarregar oQue="a pré-consulta" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;
  if (!data) return <p className="text-sm text-muted-foreground">O aluno ainda não preencheu nada.</p>;

  const branco = <span className="text-warning">em branco</span>;
  const itens: [string, ReactNode][] = [
    ["Peso", data.peso_kg != null ? `${decimal(data.peso_kg, 1)} kg` : branco],
    ["Cintura", data.cintura_cm != null ? `${decimal(data.cintura_cm, 1)} cm` : branco],
    ["Leitura postural", data.leitura_postural_id ? "Refeita no celular (aba Evolução)" : "Não refeita (opcional)"],
    ["Como está sendo seguir o plano", data.como_esta ?? branco],
    ["Conquistas", data.conquistas ?? branco],
    ["Dificuldades", data.dificuldades ?? branco],
    ["Energia", data.energia ? `${data.energia} — ${ESCALA[data.energia]}` : branco],
    ["Sono", data.sono ? `${data.sono} — ${ESCALA[data.sono]}` : branco],
  ];
  return (
    <dl className="space-y-2 text-sm">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="grid grid-cols-[9rem_1fr] gap-2 border-b border-border pb-2 last:border-0">
          <dt className="text-muted-foreground">{rotulo}</dt>
          <dd className="whitespace-pre-wrap break-words">{valor}</dd>
        </div>
      ))}
      <p className="pt-1 text-xs text-muted-foreground">Atualizada em {dataHora(data.respondida_em)}.</p>
    </dl>
  );
}
