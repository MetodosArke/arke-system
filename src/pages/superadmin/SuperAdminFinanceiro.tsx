import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Landmark, Download, AlertTriangle, CheckCircle2, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { reais } from "@/lib/numeros";
import { todasAsLinhas } from "@/lib/paginar";
import { formatarDataBR, hojeBrasilia, inicioDoMesBrasilia } from "@/lib/dataBrasilia";
import { centavosDoAjuste, conferirBalancete, linhasDoBalancete, rotuloConta, saldoParaLeitura, separarPorDono, type LinhaBalancete } from "@/lib/balancete";
import { useToast } from "@/hooks/use-toast";
import { baixarCsv } from "@/lib/exportarPlanilha";

/**
 * O backoffice financeiro (degrau 3 do motor de pagamentos; spec
 * docs/superpowers/specs/2026-12-14-backoffice-financeiro-design.md). Só a área
 * Financeiro, com as duas etapas: quem decide é o RLS e as RPCs do razão.
 */

const ROTULO_PENDENCIA: Record<string, string> = {
  diferenca: "Diferença",
  sem_origem: "Movimento sem origem",
  falha_lancamento: "Falha de lançamento",
  disputa: "Chargeback",
};
const ROTULO_DESFECHO: Record<string, string> = {
  ajustado: "Ajustado no razão",
  explicado: "Explicado",
  resolvido_no_provedor: "Resolvido no Asaas",
};

/** Para onde vai a contrapartida do ajuste; as mesmas que razao_pendencia_fechar aceita. */
const CONTAS_DO_AJUSTE = ["taxas_provedor", "despesas_provedor", "transferencias", "ajustes_conciliacao"];

const centavosEmReais = (c: number | null | undefined) => reais((c ?? 0) / 100);

function Saldos() {
  const consulta = useQuery({
    queryKey: ["financeiro-razao-saldos"],
    queryFn: () =>
      todasAsLinhas((de, ate) =>
        supabase.from("razao_saldos").select("conta_id, organization_id, organizacao, tipo, recurso, saldo_centavos").range(de, ate),
      ),
  });
  const grupos = useMemo(() => {
    const m = new Map<string, { nome: string; contas: typeof linhas }>();
    const linhas = consulta.data ?? [];
    for (const l of linhas) {
      const chave = l.organization_id ?? "arkefit";
      if (!m.has(chave)) m.set(chave, { nome: l.organization_id ? l.organizacao ?? "Academia" : "ArkeFit", contas: [] });
      m.get(chave)!.contas.push(l);
    }
    return [...m.values()].sort((a, b) => (a.nome === "ArkeFit" ? -1 : b.nome === "ArkeFit" ? 1 : a.nome.localeCompare(b.nome)));
  }, [consulta.data]);

  if (consulta.isError) return <ErroAoCarregar oQue="os saldos" onTentarDeNovo={() => consulta.refetch()} tentando={consulta.isFetching} />;
  if (consulta.isLoading) return <p role="status" className="p-4 text-sm text-muted-foreground">Carregando os saldos...</p>;
  if (grupos.length === 0) return <p className="p-4 text-sm text-muted-foreground">O razão ainda não tem lançamentos.</p>;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {grupos.map((g) => (
        <Card key={g.nome}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              {g.nome}{" "}
              <Badge variant="outline" className="ml-1 font-normal">
                {g.nome === "ArkeFit" ? "dinheiro próprio" : "dinheiro de cliente"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm tabular-nums">
              <tbody>
                {g.contas.map((c) => (
                  <tr key={c.conta_id} className="border-b last:border-0">
                    <td className="py-1.5">{rotuloConta(c.tipo ?? "")}</td>
                    <td className="py-1.5 text-right">{centavosEmReais(saldoParaLeitura(c.tipo ?? "", c.saldo_centavos ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

type Pendencia = {
  id: string;
  tipo: string;
  referencia: string;
  centavos: number;
  motivo: string;
  prazo: string;
  acao: string | null;
  responsavel: string | null;
  desfecho: string | null;
  desfecho_texto: string | null;
  fechada_em: string | null;
  organization_id: string | null;
};

function Pendencias() {
  const [verFechadas, setVerFechadas] = useState(false);
  const [aberta, setAberta] = useState<Pendencia | null>(null);
  const consulta = useQuery({
    queryKey: ["financeiro-razao-pendencias", verFechadas],
    queryFn: () =>
      todasAsLinhas((de, ate) => {
        let q = supabase
          .from("razao_pendencias")
          .select("id, tipo, referencia, centavos, motivo, prazo, acao, responsavel, desfecho, desfecho_texto, fechada_em, organization_id")
          .order("prazo", { ascending: true })
          .range(de, ate);
        q = verFechadas ? q.not("fechada_em", "is", null) : q.is("fechada_em", null);
        return q;
      }),
  });
  const hoje = hojeBrasilia();
  const lista = consulta.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={verFechadas ? "outline" : "default"} onClick={() => setVerFechadas(false)}>
          Abertas
        </Button>
        <Button size="sm" variant={verFechadas ? "default" : "outline"} onClick={() => setVerFechadas(true)}>
          Fechadas
        </Button>
      </div>
      {consulta.isError ? (
        <ErroAoCarregar oQue="as pendências" onTentarDeNovo={() => consulta.refetch()} tentando={consulta.isFetching} />
      ) : consulta.isLoading ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">Carregando as pendências...</p>
      ) : lista.length === 0 ? (
        <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          {verFechadas ? "Nenhuma pendência fechada ainda." : "Em dia: nenhuma pendência aberta."}
        </p>
      ) : (
        <ul className="space-y-2">
          {lista.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setAberta(p)}
                className="w-full rounded-md border p-3 text-left hover:bg-muted/50 focus-visible:outline focus-visible:outline-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{ROTULO_PENDENCIA[p.tipo] ?? p.tipo}</Badge>
                  <span className="text-sm font-medium tabular-nums">{centavosEmReais(p.centavos)}</span>
                  {!p.fechada_em && p.prazo < hoje && (
                    <span className="flex items-center gap-1 text-xs text-destructive">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" /> prazo vencido
                    </span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {p.fechada_em ? ROTULO_DESFECHO[p.desfecho ?? ""] : `prazo ${formatarDataBR(p.prazo)}`}
                  </span>
                </div>
                <p className="mt-1 text-sm">{p.motivo}</p>
                <p className="text-xs text-muted-foreground">
                  {p.organization_id ? "Conta da academia" : "Conta da ArkeFit"} · {p.referencia}
                  {p.acao ? ` · ação: ${p.acao}` : ""}
                </p>
                <span className="mt-2 inline-flex rounded-md border px-3 py-1.5 text-sm font-medium text-primary">
                  {p.fechada_em ? "Ver o desfecho" : "Resolver"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {aberta && <DialogoPendencia pendencia={aberta} onFechar={() => setAberta(null)} />}
    </div>
  );
}

function DialogoPendencia({ pendencia, onFechar }: { pendencia: Pendencia; onFechar: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [acao, setAcao] = useState(pendencia.acao ?? "");
  const [prazo, setPrazo] = useState(pendencia.prazo);
  const [desfecho, setDesfecho] = useState<string>("explicado");
  const [texto, setTexto] = useState("");
  const [ajuste, setAjuste] = useState("");
  const [conta, setConta] = useState("ajustes_conciliacao");
  const [proxima, setProxima] = useState("");
  const fechada = !!pendencia.fechada_em;

  const recarregar = () => qc.invalidateQueries({ queryKey: ["financeiro-razao-pendencias"] });

  const assumir = useMutation({
    mutationFn: async (d: { acao: string; prazo: string }) => {
      const { error } = await supabase.rpc("razao_pendencia_assumir", { _pendencia: pendencia.id, _acao: d.acao, _prazo: d.prazo });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Ação registrada" });
      recarregar();
      onFechar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível registrar", description: e.message, variant: "destructive" }),
  });

  const fechar = useMutation({
    mutationFn: async (d: { desfecho: string; texto: string; ajuste: number | null; conta: string; proxima: string }) => {
      const { error } = await supabase.rpc("razao_pendencia_fechar", {
        _pendencia: pendencia.id,
        _desfecho: d.desfecho,
        _texto: d.texto,
        _ajuste_centavos: d.ajuste ?? undefined,
        _conta: d.conta,
        _proxima_checagem: d.proxima || undefined,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Pendência fechada" });
      recarregar();
      qc.invalidateQueries({ queryKey: ["financeiro-razao-saldos"] });
      onFechar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível fechar", description: e.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{ROTULO_PENDENCIA[pendencia.tipo] ?? pendencia.tipo}</DialogTitle>
        </DialogHeader>
        <div className="space-y-1 text-sm">
          <p>{pendencia.motivo}</p>
          <p className="text-muted-foreground">
            {pendencia.referencia} · {centavosEmReais(pendencia.centavos)}
          </p>
          {fechada && (
            <p>
              <b>{ROTULO_DESFECHO[pendencia.desfecho ?? ""]}:</b> {pendencia.desfecho_texto}
            </p>
          )}
        </div>
        {!fechada && (
          <div className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Ação e prazo</legend>
              <Input aria-label="Ação" placeholder="O que vai ser feito" value={acao} onChange={(e) => setAcao(e.target.value)} />
              <Input aria-label="Prazo" type="date" min={hojeBrasilia()} value={prazo} onChange={(e) => setPrazo(e.target.value)} />
              <Button size="sm" variant="outline" disabled={assumir.isPending || !acao.trim()} onClick={() => assumir.mutate({ acao, prazo })}>
                Assumir com esta ação
              </Button>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Desfecho</legend>
              <Select value={desfecho} onValueChange={setDesfecho}>
                <SelectTrigger aria-label="Desfecho">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ROTULO_DESFECHO).map(([v, r]) => (
                    <SelectItem key={v} value={v}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {desfecho === "ajustado" && (
                <>
                  <Input
                    aria-label="Valor do ajuste no saldo do Asaas (negativo diminui)"
                    placeholder="Ajuste em R$ (negativo diminui o saldo)"
                    inputMode="decimal"
                    value={ajuste}
                    onChange={(e) => setAjuste(e.target.value)}
                  />
                  <div className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Lançar contra a conta</span>
                    <Select value={conta} onValueChange={setConta}>
                      <SelectTrigger aria-label="Conta do ajuste">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CONTAS_DO_AJUSTE.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c === "ajustes_conciliacao" ? "Sem classificação (ajustes de conciliação)" : rotuloConta(c)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </>
              )}
              <Textarea aria-label="Motivo do desfecho" placeholder="Por que fecha assim" value={texto} onChange={(e) => setTexto(e.target.value)} />
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Próxima checagem (opcional)</span>
                <Input type="date" min={hojeBrasilia()} value={proxima} onChange={(e) => setProxima(e.target.value)} />
              </label>
            </fieldset>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Voltar
          </Button>
          {!fechada && (
            <Button
              disabled={fechar.isPending || !texto.trim() || (desfecho === "ajustado" && centavosDoAjuste(ajuste) === null)}
              onClick={() =>
                fechar.mutate({
                  desfecho,
                  texto,
                  ajuste: desfecho === "ajustado" ? centavosDoAjuste(ajuste) : null,
                  conta,
                  proxima,
                })
              }
            >
              Fechar pendência
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Fechamento() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [mes, setMes] = useState(inicioDoMesBrasilia().slice(0, 7));
  const consulta = useQuery({
    queryKey: ["financeiro-razao-balancete", mes],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("razao_balancete", { _mes: `${mes}-01` });
      if (error) throw error;
      return (data ?? []) as LinhaBalancete[];
    },
  });
  const situacao = useQuery({
    queryKey: ["financeiro-razao-fechamentos"],
    queryFn: async () => {
      const [ultimo, abertas] = await Promise.all([
        supabase.from("razao_fechamentos").select("mes, fechado_em, pendencias_abertas").order("mes", { ascending: false }).limit(1),
        supabase.from("razao_pendencias").select("id", { count: "exact", head: true }).is("fechada_em", null),
      ]);
      if (ultimo.error) throw ultimo.error;
      if (abertas.error) throw abertas.error;
      return { ultimo: ultimo.data[0] ?? null, abertas: abertas.count ?? 0 };
    },
  });
  const fecharMes = useMutation({
    mutationFn: async (m: string) => {
      const { error } = await supabase.rpc("razao_fechar_mes", { _mes: `${m}-01`, _ciente: true });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Mês fechado", description: "O que chegar depois entra no mês aberto." });
      setConfirmando(false);
      qc.invalidateQueries({ queryKey: ["financeiro-razao-fechamentos"] });
      qc.invalidateQueries({ queryKey: ["financeiro-razao-balancete"] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível fechar o mês", description: e.message, variant: "destructive" }),
  });
  const linhas = consulta.data ?? [];
  const erros = conferirBalancete(linhas);
  const { arkefit, academias } = separarPorDono(linhas);
  const ultimoFechado = situacao.data?.ultimo?.mes.slice(0, 7) ?? "";
  const fechado = !!ultimoFechado && mes <= ultimoFechado;
  const terminou = !!mes && mes < hojeBrasilia().slice(0, 7);
  const abertas = situacao.data?.abertas ?? 0;

  const baixar = (nome: string, parte: LinhaBalancete[]) => baixarCsv(`${nome}-${mes}.csv`, linhasDoBalancete(`${mes}-01`, parte));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">
          <span className="mb-1 block font-medium">Competência</span>
          <Input type="month" value={mes} onChange={(e) => setMes(e.target.value)} className="w-52" />
        </label>
        <Button size="sm" onClick={() => baixar("arkefit-balancete", arkefit)} disabled={arkefit.length === 0 || erros.length > 0}>
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> CSV da ArkeFit (contador)
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => baixar("academias-balancete", academias)}
          disabled={academias.length === 0 || erros.length > 0}
        >
          <Download className="mr-1.5 h-4 w-4" aria-hidden="true" /> CSV das academias (conferência)
        </Button>
        {situacao.data && terminou && !fechado && (
          <Button size="sm" variant="outline" disabled={!consulta.isSuccess || erros.length > 0} onClick={() => setConfirmando(true)}>
            <Lock className="mr-1.5 h-4 w-4" aria-hidden="true" /> Fechar o mês
          </Button>
        )}
      </div>
      {situacao.isError ? (
        <ErroAoCarregar oQue="a situação do fechamento" onTentarDeNovo={() => situacao.refetch()} tentando={situacao.isFetching} />
      ) : (
        situacao.data && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            {fechado && <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />}
            {fechado
              ? "Mês fechado: estes números não mudam mais. O que chegou depois entrou no mês aberto."
              : terminou
                ? "Mês aberto: um lançamento atrasado ainda pode mudar estes números."
                : "Mês em andamento: só dá para fechar depois que ele terminar."}
          </p>
        )
      )}
      {confirmando && (
        <Dialog open onOpenChange={(o) => !o && setConfirmando(false)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Fechar {mes.split("-").reverse().join("/")}?</DialogTitle>
            </DialogHeader>
            <p className="text-sm">
              O fechamento não se desfaz e vale também para os meses anteriores. Estorno, taxa ou ajuste que chegar depois entra no
              mês aberto.
            </p>
            {abertas > 0 && (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-warning">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {abertas === 1 ? "Há 1 pendência aberta" : `Há ${abertas} pendências abertas`}. O ideal é resolver antes de mandar ao
                contador.
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmando(false)}>
                Voltar
              </Button>
              <Button disabled={fecharMes.isPending} onClick={() => fecharMes.mutate(mes)}>
                {abertas > 0 ? "Fechar mesmo assim" : "Fechar o mês"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {consulta.isError ? (
        <ErroAoCarregar oQue="o balancete" onTentarDeNovo={() => consulta.refetch()} tentando={consulta.isFetching} />
      ) : consulta.isLoading ? (
        <p role="status" className="p-4 text-sm text-muted-foreground">Carregando o balancete...</p>
      ) : linhas.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Nenhum lançamento até esta competência.</p>
      ) : (
        <>
          {erros.length > 0 && (
            <p role="alert" className="text-sm text-destructive">
              O balancete não fecha: {erros.join("; ")}. Abra as pendências antes de mandar ao contador.
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-sm tabular-nums [&_td]:pr-4 [&_th]:pr-4">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-1.5">Dono</th>
                  <th>Conta</th>
                  <th className="text-right">Saldo inicial</th>
                  <th className="text-right">Débitos</th>
                  <th className="text-right">Créditos</th>
                  <th className="text-right">Saldo final</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.conta_id} className="border-b last:border-0">
                    <td className="py-1.5">{l.organization_id ? l.organizacao : "ArkeFit"}</td>
                    <td>{rotuloConta(l.tipo)}</td>
                    <td className="text-right">{centavosEmReais(l.saldo_inicial)}</td>
                    <td className="text-right">{centavosEmReais(l.debitos)}</td>
                    <td className="text-right">{centavosEmReais(l.creditos)}</td>
                    <td className="text-right">{centavosEmReais(l.saldo_final)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Sinal contábil: positivo é saldo devedor (o que se tem ou se gastou); negativo é saldo credor, como a receita.
          </p>
        </>
      )}
    </div>
  );
}

export default function SuperAdminFinanceiro() {
  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex items-center gap-2">
        <Landmark className="h-6 w-6 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-semibold">Financeiro</h1>
      </div>
      <p className="max-w-2xl text-sm text-muted-foreground">
        O razão espelha o que está no Asaas: o dinheiro de cliente (o das academias) separado do da ArkeFit. Toda diferença da
        conciliação diária vira uma pendência, que só fecha com o desfecho.
      </p>
      <Tabs defaultValue="pendencias">
        <TabsList>
          <TabsTrigger value="pendencias">Pendências</TabsTrigger>
          <TabsTrigger value="saldos">Saldos</TabsTrigger>
          <TabsTrigger value="fechamento">Fechamento do mês</TabsTrigger>
        </TabsList>
        <TabsContent value="pendencias">
          <Pendencias />
        </TabsContent>
        <TabsContent value="saldos">
          <Saldos />
        </TabsContent>
        <TabsContent value="fechamento">
          <Fechamento />
        </TabsContent>
      </Tabs>
    </div>
  );
}
