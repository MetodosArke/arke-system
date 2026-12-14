import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarPlus, Copy, Handshake, Plus, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { QrDoLink } from "@/components/superadmin/QrDoLink";
import { useToast } from "@/hooks/use-toast";
import { useAcessoArkefit } from "@/hooks/useAcessoArkefit";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { linkDoDiaDeAvaliacao } from "@/lib/crmComercial";
import { pendenciaDaParceira } from "@/lib/comissaoParceira";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";
import { decimal, lerReais, reais } from "@/lib/numeros";

type Parceira = {
  id: string;
  nome: string;
  status: string;
  forma_recebimento: string | null;
  tem_carteira: boolean;
  chave_pix_final: string | null;
  comissao_definida: boolean;
  comissao_percentual: number | null;
  dias: number;
  indicados: number;
  aderiram: number;
  ganhos_total: number | null;
};

type Repasse = {
  id: string;
  parceira: string;
  periodo: string;
  valor: number;
  saldo_anterior: number;
  status: string;
  motivo_segurado: string | null;
  falha_motivo: string | null;
  chave_pix: string | null;
  chave_pix_tipo: string | null;
  pago_em: string | null;
  itens: { indicado: string; mensalidade: number; percentual: number; valor: number; data: string; estorno: boolean }[];
};

const ROTULO_REPASSE: Record<string, string> = {
  aguardando_aprovacao: "Aguardando a conferência",
  segurado: "Segurado",
  transferindo: "Transferindo",
  pago: "Pago",
  falhou: "Falhou: confira de novo",
  saldo_devedor: "Saldo devedor",
};

/**
 * As academias parceiras do Módulo Parceiro (01/12/2026): o cadastro, os dias
 * de avaliação (com o link e o QR Code) e, para o Sócio, a comissão, o
 * recebimento e os repasses do mês, que só saem com a autorização dele.
 */
export default function SuperAdminParceiras() {
  const { pode } = useAcessoArkefit();
  const socio = pode("socio");
  const parceiras = useQuery({
    queryKey: ["vm-parceiras"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("parceiras_da_arkefit");
      if (error) throw error;
      return (data ?? []) as Parceira[];
    },
  });

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Handshake className="h-5 w-5 text-primary" aria-hidden /> Academias parceiras
        </h1>
        <p className="text-sm text-muted-foreground">
          A academia parceira recebe o dia de avaliações da ArkeFit e ganha a comissão do Método de cada indicado que aderir.
        </p>
      </div>
      <Tabs defaultValue="parceiras">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="parceiras">Parceiras</TabsTrigger>
          <TabsTrigger value="dias">Dias de avaliação</TabsTrigger>
          {socio && <TabsTrigger value="repasses">Repasses do mês</TabsTrigger>}
        </TabsList>
        <TabsContent value="parceiras" className="space-y-3">
          <AbaParceiras parceiras={parceiras} socio={socio} />
        </TabsContent>
        <TabsContent value="dias" className="space-y-3">
          <AbaDias parceiras={parceiras.data ?? []} />
        </TabsContent>
        {socio && (
          <TabsContent value="repasses" className="space-y-3">
            <AbaRepasses />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function AbaParceiras({ parceiras, socio }: { parceiras: ReturnType<typeof useQuery<Parceira[]>>; socio: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [nova, setNova] = useState({ nome: "", gestor_nome: "", gestor_email: "" });
  const [editando, setEditando] = useState<Parceira | null>(null);

  const criar = useMutation({
    mutationFn: async (v: typeof nova) => {
      const { data, error } = await supabase.functions.invoke<{ aviso?: string | null; error?: string }>("criar-organizacao-superadmin", {
        body: { nome: v.nome.trim(), tipo: "academia", gestor_nome: v.gestor_nome.trim(), gestor_email: v.gestor_email.trim(), plano_b2b: "custom", status: "ativo", parceira: true },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível cadastrar a parceira."));
      if (data?.error) throw new Error(data.error);
      return data?.aviso ?? null;
    },
    onSuccess: (aviso) => {
      toast({ title: "Parceira cadastrada", description: aviso ?? "O responsável recebeu o convite para criar a senha." });
      setNova({ nome: "", gestor_nome: "", gestor_email: "" });
      void queryClient.invalidateQueries({ queryKey: ["vm-parceiras"] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível cadastrar", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Nova parceira</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="parc-nome">Academia ou personal</Label>
            <Input id="parc-nome" value={nova.nome} onChange={(e) => setNova((v) => ({ ...v, nome: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="parc-gestor">Responsável</Label>
            <Input id="parc-gestor" value={nova.gestor_nome} onChange={(e) => setNova((v) => ({ ...v, gestor_nome: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="parc-email">E-mail do responsável</Label>
            <Input id="parc-email" type="email" value={nova.gestor_email} onChange={(e) => setNova((v) => ({ ...v, gestor_email: e.target.value }))} />
          </div>
          <Button className="self-end" disabled={criar.isPending || !nova.nome.trim() || !nova.gestor_email.trim()} onClick={() => criar.mutate(nova)}>
            <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Cadastrar
          </Button>
        </CardContent>
      </Card>

      {parceiras.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {parceiras.error && <ErroAoCarregar oQue="as parceiras" onTentarDeNovo={() => void parceiras.refetch()} tentando={parceiras.isFetching} />}
      {!parceiras.isLoading && !parceiras.error && (parceiras.data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma parceira ainda. A parceira pode ser uma academia ou um personal (pessoa física, com CPF).</p>
      )}
      {(parceiras.data ?? []).map((p) => {
        const pendencia = pendenciaDaParceira({
          status: p.status,
          forma: p.forma_recebimento,
          temCarteira: p.tem_carteira,
          temChavePix: !!p.chave_pix_final,
          comissaoDefinida: p.comissao_definida,
        });
        return (
          <Card key={p.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{p.nome}</p>
                <p className="text-xs text-muted-foreground">
                  {p.dias} {p.dias === 1 ? "dia" : "dias"} de avaliação · {p.indicados} indicados · {p.aderiram} aderiram
                  {p.comissao_percentual !== null ? ` · comissão de ${decimal(p.comissao_percentual, 2)}%` : ""}
                  {p.ganhos_total !== null ? ` · ${reais(p.ganhos_total)} em comissões` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {p.forma_recebimento === "split"
                    ? `Split no Asaas · ${p.tem_carteira ? "carteira conectada" : "sem carteira (conecte na ficha da organização)"}`
                    : p.forma_recebimento === "repasse"
                      ? `Repasse por PIX · ${p.chave_pix_final ? `chave final ${p.chave_pix_final}` : "sem chave"}`
                      : "Forma de recebimento não definida"}
                </p>
                {pendencia && (
                  <p className="flex items-center gap-1 text-xs text-warning">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden /> {pendencia}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={p.status === "ativo" ? "default" : "secondary"}>{p.status === "ativo" ? "Ativa" : p.status}</Badge>
                {socio && (
                  <Button size="sm" variant="outline" onClick={() => setEditando(p)}>
                    Comissão e recebimento
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
      {editando && <DialogoComissao parceira={editando} onFechar={() => setEditando(null)} />}
    </>
  );
}

function DialogoComissao({ parceira, onFechar }: { parceira: Parceira; onFechar: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    percentual: parceira.comissao_percentual !== null ? String(parceira.comissao_percentual).replace(".", ",") : "",
    forma: parceira.forma_recebimento ?? "repasse",
    chave: "",
    tipo: "CNPJ",
  });
  const salvar = useMutation({
    mutationFn: async (f: typeof form) => {
      const pct = f.percentual.trim() ? lerReais(f.percentual) : null;
      const { error: e1 } = await supabase.rpc("definir_comissao_parceira", { _organization_id: parceira.id, _percentual: pct });
      if (e1) throw e1;
      const mudaRecebimento = f.forma !== parceira.forma_recebimento || (f.forma === "repasse" && f.chave.trim());
      if (mudaRecebimento) {
        const { error: e2 } = await supabase.rpc("definir_recebimento_parceira", {
          _organization_id: parceira.id,
          _forma: f.forma,
          _chave_pix: f.forma === "repasse" ? f.chave.trim() : null,
          _tipo_chave: f.forma === "repasse" ? f.tipo : null,
        });
        if (e2) throw e2;
      }
    },
    onSuccess: () => {
      toast({ title: "Parceira atualizada", description: "A comissão nova vale para as assinaturas novas; as que já existem seguem travadas." });
      void queryClient.invalidateQueries({ queryKey: ["vm-parceiras"] });
      onFechar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" }),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Comissão e recebimento · {parceira.nome}</DialogTitle>
          <DialogDescription>Do Sócio, com as duas etapas. Tudo vai à Auditoria.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="parc-pct">Comissão (% de cada mensalidade do Método)</Label>
            <Input id="parc-pct" inputMode="decimal" placeholder="Vazio: não recebe" value={form.percentual} onChange={(e) => setForm((f) => ({ ...f, percentual: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="parc-forma">Como recebe</Label>
            <select id="parc-forma" className="w-full rounded-md border bg-background px-2 py-2 text-sm" value={form.forma} onChange={(e) => setForm((f) => ({ ...f, forma: e.target.value }))}>
              <option value="split">Split no Asaas (conta própria; a carteira se conecta na ficha da organização)</option>
              <option value="repasse">Repasse mensal por PIX (com a sua autorização)</option>
            </select>
          </div>
          {form.forma === "repasse" && (
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="parc-tipo">Tipo da chave</Label>
                <select id="parc-tipo" className="w-full rounded-md border bg-background px-2 py-2 text-sm" value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value }))}>
                  <option value="CNPJ">CNPJ</option>
                  <option value="CPF">CPF</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="PHONE">Telefone</option>
                  <option value="EVP">Aleatória</option>
                </select>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="parc-chave">Chave PIX {parceira.chave_pix_final ? `(atual termina em ${parceira.chave_pix_final}; vazio mantém)` : ""}</Label>
                <Input id="parc-chave" value={form.chave} onChange={(e) => setForm((f) => ({ ...f, chave: e.target.value }))} />
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onFechar}>
            Cancelar
          </Button>
          <Button disabled={salvar.isPending} onClick={() => salvar.mutate(form)}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AbaDias({ parceiras }: { parceiras: Parceira[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [novo, setNovo] = useState({ parceira: "", data: hojeBrasilia(), local: "" });
  const nomes = useMemo(() => new Map(parceiras.map((p) => [p.id, p.nome])), [parceiras]);
  const dias = useQuery({
    queryKey: ["vm-dias-avaliacao"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dias_de_avaliacao")
        .select("id, organization_id, data, local, codigo")
        .order("data", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
  const criar = useMutation({
    mutationFn: async (v: typeof novo) => {
      if (!v.parceira) throw new Error("Escolha a academia parceira.");
      const { error } = await supabase.from("dias_de_avaliacao").insert({ organization_id: v.parceira, data: v.data, local: v.local.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Dia de avaliações marcado", description: "O link e o QR Code já estão na lista." });
      setNovo((v) => ({ ...v, local: "" }));
      void queryClient.invalidateQueries({ queryKey: ["vm-dias-avaliacao"] });
    },
    onError: (e: Error) => toast({ title: "Não foi possível marcar", description: e.message, variant: "destructive" }),
  });
  const copiar = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link do dia copiado" });
    } catch {
      toast({ title: "Não foi possível copiar", description: link, variant: "destructive" });
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Marcar dia de avaliações</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="dia-parceira">Academia parceira</Label>
            <select id="dia-parceira" className="w-full rounded-md border bg-background px-2 py-2 text-sm" value={novo.parceira} onChange={(e) => setNovo((v) => ({ ...v, parceira: e.target.value }))}>
              <option value="">Escolha</option>
              {parceiras.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="dia-data">Data</Label>
            <Input id="dia-data" type="date" value={novo.data} onChange={(e) => setNovo((v) => ({ ...v, data: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="dia-local">Local (opcional)</Label>
            <Input id="dia-local" value={novo.local} onChange={(e) => setNovo((v) => ({ ...v, local: e.target.value }))} />
          </div>
          <Button className="self-end" disabled={criar.isPending} onClick={() => criar.mutate(novo)}>
            <CalendarPlus className="mr-1.5 h-4 w-4" aria-hidden /> Marcar
          </Button>
        </CardContent>
      </Card>
      {dias.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {dias.error && <ErroAoCarregar oQue="os dias de avaliação" onTentarDeNovo={() => void dias.refetch()} tentando={dias.isFetching} />}
      {!dias.isLoading && !dias.error && (dias.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum dia de avaliações marcado.</p>}
      {(dias.data ?? []).map((d) => {
        const link = linkDoDiaDeAvaliacao(window.location.origin, d.codigo);
        const parceira = nomes.get(d.organization_id) ?? "Academia parceira";
        return (
          <Card key={d.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="font-medium">
                  {parceira} · {formatarDataBR(d.data)}
                </p>
                <p className="break-all text-xs text-muted-foreground">{d.local ? `${d.local} · ` : ""}{link}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => void copiar(link)}>
                  <Copy className="mr-1.5 h-4 w-4" aria-hidden /> Copiar link
                </Button>
                <QrDoLink link={link} titulo={`Mapa ARKE na ${parceira}`} />
              </div>
            </CardContent>
          </Card>
        );
      })}
      <p className="text-xs text-muted-foreground">
        Quem responde pelo link do dia vira lead da pessoa física no Pipeline, indicado por esta academia. Depois do Mapa, a Leitura
        Postural se faz pela ficha do lead no Pipeline.
      </p>
    </>
  );
}

function AbaRepasses() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [autorizando, setAutorizando] = useState<Repasse | null>(null);
  const [segurando, setSegurando] = useState<Repasse | null>(null);
  const [motivo, setMotivo] = useState("");
  const repasses = useQuery({
    queryKey: ["vm-repasses-parceira"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("repasses_para_conferencia");
      if (error) throw error;
      return (data ?? []) as unknown as Repasse[];
    },
  });
  const recarregar = () => void queryClient.invalidateQueries({ queryKey: ["vm-repasses-parceira"] });
  const transferir = useMutation({
    mutationFn: async (r: Repasse) => {
      const { data, error } = await supabase.functions.invoke<{ ok?: boolean; error?: string }>("parceira-repasse-transferir", {
        body: { repasse_id: r.id, valor_conferido: Number(r.valor) },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "A transferência não saiu."));
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast({ title: "Transferência enviada ao Asaas", description: "Fica como paga quando o Asaas avisar que caiu." });
      setAutorizando(null);
      recarregar();
    },
    onError: (e: Error) => {
      toast({ title: "A transferência não saiu", description: e.message, variant: "destructive" });
      recarregar();
    },
  });
  const segurar = useMutation({
    mutationFn: async (v: { repasse: Repasse; motivo: string }) => {
      const { error } = await supabase.rpc("segurar_repasse_parceira", { _repasse_id: v.repasse.id, _motivo: v.motivo });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Repasse segurado", description: "A parceira vê o motivo em Ganhos." });
      setSegurando(null);
      setMotivo("");
      recarregar();
    },
    onError: (e: Error) => toast({ title: "Não foi possível segurar", description: e.message, variant: "destructive" }),
  });

  return (
    <>
      <p className="text-sm text-muted-foreground">
        Todo mês, no dia do repasse, a rotina soma as comissões de cada parceira por PIX. Nada sai sem você conferir e autorizar aqui.
      </p>
      {repasses.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {repasses.error && <ErroAoCarregar oQue="os repasses" onTentarDeNovo={() => void repasses.refetch()} tentando={repasses.isFetching} />}
      {!repasses.isLoading && !repasses.error && (repasses.data ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum repasse para conferir.</p>}
      {(repasses.data ?? []).map((r) => {
        const conferivel = ["aguardando_aprovacao", "segurado", "falhou"].includes(r.status);
        return (
          <Card key={r.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
                <span>
                  {r.parceira} · {formatarDataBR(r.periodo, { month: "long", year: "numeric" })}
                </span>
                <span className="tabular-nums">{reais(r.valor)}</span>
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {ROTULO_REPASSE[r.status] ?? r.status}
                {r.motivo_segurado ? `: ${r.motivo_segurado}` : ""}
                {r.falha_motivo ? ` (${r.falha_motivo})` : ""}
                {r.pago_em ? ` em ${formatarDataBR(r.pago_em)}` : ""}
                {r.chave_pix ? ` · PIX ${r.chave_pix_tipo}: ${r.chave_pix}` : " · sem chave PIX"}
              </p>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="divide-y rounded-md border text-xs">
                {r.itens.map((i, n) => (
                  <div key={n} className="flex justify-between gap-2 px-3 py-1.5">
                    <span>
                      {i.indicado} · {formatarDataBR(i.data)} · {reais(i.mensalidade)} a {decimal(i.percentual, 2)}%{i.estorno ? " · estorno" : ""}
                    </span>
                    <span className="tabular-nums">{reais(i.valor)}</span>
                  </div>
                ))}
                {Number(r.saldo_anterior) !== 0 && (
                  <div className="flex justify-between px-3 py-1.5">
                    <span>Saldo de meses anteriores</span>
                    <span className="tabular-nums">{reais(r.saldo_anterior)}</span>
                  </div>
                )}
              </div>
              {conferivel && (
                <div className="flex flex-wrap gap-2">
                  <Button disabled={!r.chave_pix} onClick={() => setAutorizando(r)}>
                    <Send className="mr-1.5 h-4 w-4" aria-hidden /> Autorizar transferência
                  </Button>
                  {r.status !== "segurado" && (
                    <Button variant="outline" onClick={() => setSegurando(r)}>
                      Segurar
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={!!autorizando} onOpenChange={(v) => !v && setAutorizando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar a transferência</DialogTitle>
            <DialogDescription>Confira de novo: o dinheiro sai da conta da ArkeFit no Asaas.</DialogDescription>
          </DialogHeader>
          {autorizando && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Valor</dt>
              <dd className="font-semibold tabular-nums">{reais(autorizando.valor)}</dd>
              <dt className="text-muted-foreground">Para</dt>
              <dd>{autorizando.parceira}</dd>
              <dt className="text-muted-foreground">Chave PIX</dt>
              <dd className="break-all">
                {autorizando.chave_pix_tipo}: {autorizando.chave_pix}
              </dd>
            </dl>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAutorizando(null)}>
              Voltar
            </Button>
            <Button disabled={transferir.isPending} onClick={() => autorizando && transferir.mutate(autorizando)}>
              Transferir {autorizando ? reais(autorizando.valor) : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!segurando} onOpenChange={(v) => !v && setSegurando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Segurar o repasse</DialogTitle>
            <DialogDescription>A parceira vê o motivo em Ganhos.</DialogDescription>
          </DialogHeader>
          <Label htmlFor="rep-motivo">Motivo</Label>
          <Input id="rep-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <DialogFooter>
            <Button disabled={segurar.isPending || !motivo.trim() || !segurando} onClick={() => segurando && segurar.mutate({ repasse: segurando, motivo })}>
              Segurar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
