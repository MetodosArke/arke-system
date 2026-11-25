import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { Headset, Loader2, Phone, Send, Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import { emLotes, filtrarGarimpo, lerCsv, linhasDoGarimpo, paraOPrime, type LinhaDoGarimpo } from "@/lib/importarBasePrime";
import { STATUS_DA_BASE, JANELA_FECHADA } from "../../../supabase/functions/prime-prospeccao/fluxo";

/**
 * Visão Master → Prospecção (área comercial, 24/11/2026): a base de academias,
 * as ligações da Roberta e as conversas de quem aceitou, tudo no Prime, o
 * sistema da Icon Prime. A tela só mostra e opera, pela função
 * `prime-prospeccao`; a chave do Prime nunca chega ao navegador
 * (docs/INTEGRACAO_PRIME.md).
 */

const ROTULO_STATUS: Record<string, string> = {
  livre: "Livre",
  na_fila: "Na fila",
  nao_atendeu: "Não atendeu",
  caixa_postal: "Caixa postal",
  whatsapp_enviado: "WhatsApp enviado",
  retornar: "Retornar",
  aceitou: "Aceitou",
  sem_interesse: "Sem interesse",
  numero_errado: "Número errado",
};

const ROTULO_EVENTO: Record<string, string> = {
  ligacao_resultado: "Resultado de ligação",
  mensagem_recebida: "Mensagem no WhatsApp",
  contato_novo: "Contato novo",
  conversa_passada: "Conversa passada para a equipe",
  horario_marcado: "Horário marcado",
  avaliacao_recebida: "Avaliação recebida",
};

const QUEM_FALOU: Record<string, string> = { contato: "Contato", ia: "IA", equipe: "Equipe" };

async function prime<T>(corpo: Record<string, unknown>, padrao: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke("prime-prospeccao", { body: corpo });
  if (error) throw new Error(await mensagemDeErroEdge(error, padrao));
  return data as T;
}

const dataHora = (v: string | null | undefined) => (v ? formatarDataBR(v, { dateStyle: "short", timeStyle: "short" }) : "—");

function Carregando({ texto }: { texto: string }) {
  return (
    <div role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {texto}
    </div>
  );
}

// ---------------------------------------------------------------- Resumo
type EventoPrime = { id: string; evento: string; quando: string | null; recebido_em: string; dados: Record<string, unknown> };

function resumoDoEvento(e: EventoPrime): string {
  const d = e.dados ?? {};
  const contato = (d.contato ?? null) as { nome?: string } | null;
  const base = (d.empresa_da_base ?? null) as { nome?: string } | null;
  const quem = [contato?.nome, base?.nome].filter(Boolean).join(" · ");
  const resultado = typeof d.resultado === "string" ? ROTULO_STATUS[d.resultado] ?? d.resultado : null;
  return [resultado, quem].filter(Boolean).join(" — ") || "—";
}

function AbaResumo() {
  const resumo = useQuery({
    queryKey: ["prospeccao-prime-resumo"],
    queryFn: () => prime<{ resumo: Record<string, number> }>({ acao: "resumo" }, "Não foi possível ler o resumo da base."),
  });
  const eventos = useQuery({
    queryKey: ["prospeccao-prime-eventos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prime_eventos")
        .select("id, evento, quando, recebido_em, dados")
        .order("recebido_em", { ascending: false })
        .limit(30);
      if (error) throw error;
      return (data ?? []) as EventoPrime[];
    },
  });

  return (
    <div className="space-y-4">
      {resumo.isLoading ? (
        <Carregando texto="Lendo a base no Prime…" />
      ) : resumo.isError ? (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">{(resumo.error as Error).message}</CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total na base</p>
              <p className="text-2xl font-semibold tabular-nums">{resumo.data?.resumo?.total ?? 0}</p>
            </CardContent>
          </Card>
          {STATUS_DA_BASE.map((s) => (
            <Card key={s}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{ROTULO_STATUS[s]}</p>
                <p className="text-2xl font-semibold tabular-nums">{resumo.data?.resumo?.[s] ?? 0}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Últimos avisos do Prime</CardTitle>
          <CardDescription>Os 30 mais recentes. Os avisos ficam 12 meses.</CardDescription>
        </CardHeader>
        <CardContent>
          {eventos.isLoading ? (
            <Carregando texto="Carregando os avisos…" />
          ) : eventos.isError ? (
            <ErroAoCarregar oQue="os avisos do Prime" onTentarDeNovo={() => eventos.refetch()} tentando={eventos.isFetching} />
          ) : !eventos.data?.length ? (
            <p className="text-sm text-muted-foreground">Nenhum aviso ainda. Eles chegam quando a Roberta liga e quando alguém escreve no WhatsApp.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {eventos.data.map((e) => (
                <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2">
                  <span className="font-medium text-foreground">{ROTULO_EVENTO[e.evento] ?? e.evento}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{resumoDoEvento(e)}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{dataHora(e.quando ?? e.recebido_em)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- Base
type EmpresaDaBase = {
  id: string;
  cnpj: string;
  nome: string;
  cidade: string | null;
  segmento: string | null;
  status: string;
  status_em: string | null;
  retornar_em: string | null;
  tentativas: number;
  anotacao: string | null;
  criado_em: string;
};

function AbaBase() {
  const [status, setStatus] = useState<string>("todos");
  const [segmento, setSegmento] = useState("");
  const [cidade, setCidade] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [filtros, setFiltros] = useState({ status: "", segmento: "", cidade: "", cnpj: "" });
  const [aberta, setAberta] = useState<string | null>(null);

  const base = useInfiniteQuery({
    queryKey: ["prospeccao-prime-base", filtros],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      prime<{ empresas: EmpresaDaBase[]; proximo: string | null }>(
        { acao: "listar_base", ...filtros, limite: 50, cursor: pageParam },
        "Não foi possível ler a base.",
      ),
    getNextPageParam: (ultima) => ultima.proximo ?? null,
  });
  const empresas = useMemo(() => base.data?.pages.flatMap((p) => p.empresas ?? []) ?? [], [base.data]);

  const aplicar = () => setFiltros({ status: status === "todos" ? "" : status, segmento: segmento.trim(), cidade: cidade.trim(), cnpj: cnpj.replace(/\D/g, "") });

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-3 p-4 sm:grid-cols-5">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              {STATUS_DA_BASE.map((s) => (
                <SelectItem key={s} value={s}>
                  {ROTULO_STATUS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input placeholder="Segmento" aria-label="Segmento" value={segmento} onChange={(e) => setSegmento(e.target.value)} />
          <Input placeholder="Cidade" aria-label="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} />
          <Input placeholder="CNPJ" aria-label="CNPJ" value={cnpj} onChange={(e) => setCnpj(e.target.value)} />
          <Button onClick={aplicar}>Filtrar</Button>
        </CardContent>
      </Card>

      {base.isLoading ? (
        <Carregando texto="Lendo a base no Prime…" />
      ) : base.isError ? (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">{(base.error as Error).message}</CardContent>
        </Card>
      ) : empresas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma academia com esses filtros.</p>
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {empresas.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left text-sm hover:bg-muted/50"
                  onClick={() => setAberta(aberta === e.id ? null : e.id)}
                  aria-expanded={aberta === e.id}
                >
                  <span className="min-w-0 flex-1 font-medium text-foreground">{e.nome}</span>
                  <span className="text-muted-foreground">{e.cidade ?? "—"}</span>
                  <Badge variant={e.status === "aceitou" ? "default" : "secondary"}>{ROTULO_STATUS[e.status] ?? e.status}</Badge>
                  <span className="tabular-nums text-muted-foreground">{dataHora(e.status_em ?? e.criado_em)}</span>
                </button>
                {aberta === e.id && (
                  <div className="space-y-1 bg-muted/30 px-4 pb-3 text-sm">
                    <p className="text-muted-foreground">
                      CNPJ {e.cnpj} · {e.segmento ?? "sem segmento"} · {e.tentativas} {e.tentativas === 1 ? "tentativa" : "tentativas"}
                      {e.retornar_em ? ` · retornar em ${dataHora(e.retornar_em)}` : ""}
                    </p>
                    <p className="whitespace-pre-wrap text-foreground">{e.anotacao || "Sem anotação da Roberta ainda."}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {base.hasNextPage && (
        <Button variant="outline" onClick={() => base.fetchNextPage()} disabled={base.isFetchingNextPage}>
          {base.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Aceites
type ContatoPrime = { id: string; nome: string | null; etapa: string; interesse: string | null; atualizado_em: string };
type Mensagem = { id: string; de: string; texto: string; quando: string };
type ContatoComConversa = { contato: ContatoPrime; conversa: { id?: string; estado: string; janela_aberta: boolean; mensagens: Mensagem[] } | null };

function Conversa({ contatoId }: { contatoId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const navigate = useNavigate();
  const chave = ["prospeccao-prime-contato", contatoId];
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => prime<ContatoComConversa>({ acao: "ver_contato", contato_id: contatoId }, "Não foi possível abrir a conversa."),
  });

  const enviar = async (mensagem: string) => {
    setEnviando(true);
    try {
      await prime({ acao: "enviar_mensagem", contato_id: contatoId, texto: mensagem }, "Não foi possível enviar a mensagem.");
      setTexto("");
      toast({ title: "Mensagem enviada", description: "A conversa passou para a equipe, e a IA parou nela." });
      await queryClient.invalidateQueries({ queryKey: chave });
    } catch (e) {
      toast({ title: "Mensagem não enviada", description: (e as Error).message, variant: "destructive" });
    } finally {
      setEnviando(false);
    }
  };

  if (consulta.isLoading) return <Carregando texto="Abrindo a conversa…" />;
  if (consulta.isError) return <p className="py-4 text-sm text-destructive">{(consulta.error as Error).message}</p>;
  const conversa = consulta.data?.conversa ?? null;
  const aberta = conversa?.janela_aberta === true;

  return (
    <div className="space-y-3">
      {/* No Prime embutido, na conversa; sem conversa ainda, só a caixa. */}
      <Button variant="outline" size="sm" onClick={() => navigate(`/superadmin/atendimento${conversa?.id ? `?c=${encodeURIComponent(conversa.id)}` : ""}`)}>
        <Headset className="mr-2 h-4 w-4" aria-hidden /> Abrir conversa no Atendimento
      </Button>
      {!conversa?.mensagens.length ? (
        <p className="text-sm text-muted-foreground">Ainda não há conversa no WhatsApp com este contato.</p>
      ) : (
        <ul className="max-h-96 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
          {conversa.mensagens.map((m) => (
            <li key={m.id} className={m.de === "contato" ? "mr-8" : "ml-8"}>
              <p className="text-xs text-muted-foreground">
                {QUEM_FALOU[m.de] ?? m.de} · {dataHora(m.quando)}
              </p>
              <p className={`whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm ${m.de === "contato" ? "bg-muted text-foreground" : "bg-primary/10 text-foreground"}`}>
                {m.texto}
              </p>
            </li>
          ))}
        </ul>
      )}
      {aberta ? (
        <form
          className="space-y-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (texto.trim()) void enviar(texto.trim());
          }}
        >
          <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000} placeholder="Responder pelo WhatsApp da ArkeFit" aria-label="Resposta" />
          <p className="text-xs text-muted-foreground">Ao responder, a conversa passa para a equipe e a IA para nela.</p>
          <Button type="submit" disabled={enviando || !texto.trim()}>
            <Send className="mr-2 h-4 w-4" aria-hidden /> {enviando ? "Enviando…" : "Enviar"}
          </Button>
        </form>
      ) : (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">{JANELA_FECHADA}</p>
      )}
    </div>
  );
}

function AbaAceites() {
  const [aberto, setAberto] = useState<string | null>(null);
  const contatos = useInfiniteQuery({
    queryKey: ["prospeccao-prime-aceites"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      prime<{ contatos: ContatoPrime[]; proximo: string | null }>(
        { acao: "listar_contatos", limite: 50, cursor: pageParam },
        "Não foi possível ler quem aceitou.",
      ),
    getNextPageParam: (ultima) => ultima.proximo ?? null,
  });
  const lista = useMemo(() => contatos.data?.pages.flatMap((p) => p.contatos ?? []) ?? [], [contatos.data]);

  if (contatos.isLoading) return <Carregando texto="Lendo quem aceitou…" />;
  if (contatos.isError)
    return (
      <Card>
        <CardContent className="py-6 text-sm text-destructive">{(contatos.error as Error).message}</CardContent>
      </Card>
    );
  if (!lista.length) return <p className="text-sm text-muted-foreground">Ninguém aceitou na ligação ainda.</p>;

  return (
    <div className="space-y-3">
      <Card>
        <ul className="divide-y divide-border">
          {lista.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-left text-sm hover:bg-muted/50"
                onClick={() => setAberto(aberto === c.id ? null : c.id)}
                aria-expanded={aberto === c.id}
              >
                <Phone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 font-medium text-foreground">{c.nome ?? "Sem nome"}</span>
                <Badge variant="secondary">{c.etapa}</Badge>
                <span className="tabular-nums text-muted-foreground">{dataHora(c.atualizado_em)}</span>
              </button>
              {aberto === c.id && (
                <div className="px-4 pb-4">
                  {c.interesse && <p className="mb-2 text-sm text-muted-foreground">Interesse: {c.interesse}</p>}
                  <Conversa contatoId={c.id} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
      {contatos.hasNextPage && (
        <Button variant="outline" onClick={() => contatos.fetchNextPage()} disabled={contatos.isFetchingNextPage}>
          {contatos.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
        </Button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Importar
type Recusada = { linha?: number; cnpj?: string; erro: string };
type Totais = { novas: number; ja_existiam: number; recusadas: Recusada[] };

function AbaImportar() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [linhas, setLinhas] = useState<LinhaDoGarimpo[]>([]);
  const [descartes, setDescartes] = useState({ semTelefone: 0, invalidas: 0 });
  const [uf, setUf] = useState("");
  const [cidade, setCidade] = useState("");
  const [tirarRedes, setTirarRedes] = useState(true);
  const [nomeBase, setNomeBase] = useState("");
  const [enviados, setEnviados] = useState<{ feitos: number; total: number } | null>(null);
  const [totais, setTotais] = useState<Totais | null>(null);

  const filtradas = useMemo(() => filtrarGarimpo(linhas, { uf: uf.trim() || null, cidade: cidade.trim() || null, tirarRedes }), [linhas, uf, cidade, tirarRedes]);

  const lerArquivo = async (arquivo: File | undefined) => {
    setTotais(null);
    if (!arquivo) return;
    const r = linhasDoGarimpo(lerCsv(await arquivo.text()));
    setLinhas(r.linhas);
    setDescartes({ semTelefone: r.semTelefone, invalidas: r.invalidas });
    if (!nomeBase) setNomeBase(`Academias ${hojeBrasilia().slice(0, 7)}`);
  };

  const subir = async () => {
    const lotes = emLotes(filtradas.map(paraOPrime));
    const soma: Totais = { novas: 0, ja_existiam: 0, recusadas: [] };
    setEnviados({ feitos: 0, total: lotes.length });
    try {
      for (let i = 0; i < lotes.length; i++) {
        const r = await prime<Totais>({ acao: "subir_base", base: nomeBase.trim(), segmento: "Academia", empresas: lotes[i] }, "Não foi possível subir o lote.");
        soma.novas += r.novas ?? 0;
        soma.ja_existiam += r.ja_existiam ?? 0;
        soma.recusadas.push(...(r.recusadas ?? []));
        setEnviados({ feitos: i + 1, total: lotes.length });
      }
      setTotais(soma);
      await queryClient.invalidateQueries({ queryKey: ["prospeccao-prime-resumo"] });
    } catch (e) {
      setTotais(soma);
      toast({ title: "A importação parou", description: (e as Error).message, variant: "destructive" });
    } finally {
      setEnviados(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">CSV do garimpo</CardTitle>
          <CardDescription>
            O arquivo academias-brasil-&lt;data&gt;.csv é lido aqui no navegador. Só o recorte filtrado vai ao Prime, em lotes de 1000. CNPJ que já está na base não duplica.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input type="file" accept=".csv,text/csv" aria-label="Arquivo CSV" onChange={(e) => void lerArquivo(e.target.files?.[0])} />
          {linhas.length > 0 && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input placeholder="UF (ex.: SP)" aria-label="UF" value={uf} maxLength={2} onChange={(e) => setUf(e.target.value)} />
                <Input placeholder="Cidade" aria-label="Cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} />
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={tirarRedes} onChange={(e) => setTirarRedes(e.target.checked)} /> Tirar redes e franquias
                </label>
              </div>
              <p className="text-sm text-muted-foreground">
                {linhas.length} no arquivo · {filtradas.length} no recorte · ficaram de fora {descartes.semTelefone} sem telefone e {descartes.invalidas} sem CNPJ ou nome.
              </p>
              {filtradas.length > 0 && (
                <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border text-sm">
                  {filtradas.slice(0, 50).map((l) => (
                    <li key={l.cnpj} className="flex flex-wrap gap-x-3 px-3 py-1.5">
                      <span className="min-w-0 flex-1 text-foreground">{l.nome}</span>
                      <span className="text-muted-foreground">{l.cidade ?? "—"}</span>
                      <span className="text-muted-foreground">{l.celular ? "celular" : "fixo"}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <Input className="max-w-sm" placeholder="Nome da base" aria-label="Nome da base" value={nomeBase} maxLength={80} onChange={(e) => setNomeBase(e.target.value)} />
                <Button onClick={() => void subir()} disabled={!filtradas.length || !nomeBase.trim() || enviados !== null}>
                  <Upload className="mr-2 h-4 w-4" aria-hidden /> Subir {filtradas.length} ao Prime
                </Button>
              </div>
              {enviados && (
                <div role="status" className="space-y-1">
                  <Progress value={(enviados.feitos / enviados.total) * 100} aria-label="Progresso do envio" />
                  <p className="text-xs text-muted-foreground">
                    Lote {enviados.feitos} de {enviados.total}
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {totais && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Resultado do envio</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-foreground">
              {totais.novas} novas · {totais.ja_existiam} já estavam na base · {totais.recusadas.length} recusadas
            </p>
            {totais.recusadas.length > 0 && (
              <ul className="max-h-48 overflow-y-auto rounded-lg border border-border p-2 text-muted-foreground">
                {totais.recusadas.map((r, i) => (
                  <li key={i}>
                    {r.cnpj ?? `linha ${r.linha ?? "?"}`}: {r.erro}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function SuperAdminProspeccao() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Prospecção</h1>
        <p className="text-sm text-muted-foreground">
          A base de academias, as ligações da Roberta e as conversas de quem aceitou, no Prime. O primeiro contato é sempre a ligação: o WhatsApp só entra depois do aceite.
        </p>
      </div>
      <Tabs defaultValue="resumo">
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
          <TabsTrigger value="base">Base</TabsTrigger>
          <TabsTrigger value="aceites">Aceites</TabsTrigger>
          <TabsTrigger value="importar">Importar</TabsTrigger>
        </TabsList>
        <TabsContent value="resumo">
          <AbaResumo />
        </TabsContent>
        <TabsContent value="base">
          <AbaBase />
        </TabsContent>
        <TabsContent value="aceites">
          <AbaAceites />
        </TabsContent>
        <TabsContent value="importar">
          <AbaImportar />
        </TabsContent>
      </Tabs>
    </div>
  );
}
