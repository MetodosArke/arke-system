import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, MessageCircle, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { ROTULO_CANAL, ROTULO_FASE, ROTULO_RESULTADO, invalidarRonda, linkWhatsApp, montarScript, type CanalRonda, type ResultadoRonda } from "@/lib/rondaDiaria";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

type Contato = { id: string; canal: CanalRonda; resultado: ResultadoRonda; objecao: string | null; agendado_para: string | null; comentario: string; created_at: string };
type Registro = { canal: CanalRonda; resultado: ResultadoRonda; comentario: string; objecao: string; agendadoPara: string };

const DATA_HORA: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" };

/**
 * Coluna 3 da Ronda: a ficha da pessoa, o script, o WhatsApp do aparelho, o
 * registro do contato (só por `registrar_contato_ronda`), a indicação e o
 * histórico. Nada é enviado pelo sistema: o botão só abre o WhatsApp com o
 * número e o texto prontos.
 */
export function FichaRonda({ item, somenteLeitura, organizationId, academia }: { item: ItemRonda; somenteLeitura: boolean; organizationId: string; academia: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Registro>({ canal: "ligacao", resultado: "registro", comentario: "", objecao: "", agendadoPara: "" });
  const [verScript, setVerScript] = useState(false);
  const [indicacao, setIndicacao] = useState({ aberto: false, nome: "", telefone: "" });

  const alvo = item.aluno_id ? { coluna: "aluno_id" as const, id: item.aluno_id } : { coluna: "lead_id" as const, id: item.lead_id ?? "" };

  const historico = useQuery({
    queryKey: ["ronda-historico", alvo.coluna, alvo.id],
    queryFn: async (): Promise<Contato[]> => {
      const { data, error } = await supabase
        .from("ronda_contatos")
        .select("id, canal, resultado, objecao, agendado_para, comentario, created_at")
        .eq(alvo.coluna, alvo.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Contato[];
    },
  });

  const script = useQuery({
    queryKey: ["ronda-script", organizationId, item.fase],
    queryFn: async (): Promise<string> => {
      const { data, error } = await supabase
        .from("ronda_scripts")
        .select("organization_id, texto")
        .eq("fase", item.fase)
        .or(`organization_id.eq.${organizationId},organization_id.is.null`);
      if (error) throw error;
      const daAcademia = (data ?? []).find((s) => s.organization_id === organizationId);
      return (daAcademia ?? (data ?? [])[0])?.texto ?? "";
    },
  });

  const texto = montarScript(script.data ?? "", { nome: item.nome, academia });
  const whatsapp = linkWhatsApp(item.telefone, texto);

  const registrar = useMutation({
    mutationFn: async (r: Registro) => {
      const { error } = await supabase.rpc("registrar_contato_ronda", {
        _item_id: item.id,
        _canal: r.canal,
        _resultado: r.resultado,
        _comentario: r.comentario,
        _objecao: r.resultado === "objecao" ? r.objecao : null,
        // datetime-local vem na hora do aparelho; o Date a converte para o instante certo.
        _agendado_para: r.resultado === "agendado" && r.agendadoPara ? new Date(r.agendadoPara).toISOString() : null,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível registrar o contato.");
    },
    onSuccess: () => {
      toast({ title: "Contato registrado" });
      setForm((f) => ({ ...f, comentario: "", objecao: "", agendadoPara: "" }));
      invalidarRonda(queryClient);
    },
    onError: (e: Error) => toast({ title: "Contato não registrado", description: e.message, variant: "destructive" }),
  });

  const indicar = useMutation({
    mutationFn: async (dados: { nome: string; telefone: string }) => {
      const { error } = await supabase.from("leads").insert({
        organization_id: organizationId,
        nome: dados.nome,
        telefone: dados.telefone || null,
        origem: "Indicação",
        etapa: "novo",
        observacao: `Indicado por ${item.nome}`,
      });
      if (error) throw new Error("Não foi possível criar a indicação.");
    },
    onSuccess: () => {
      toast({ title: "Indicação criada no Funil" });
      setIndicacao({ aberto: false, nome: "", telefone: "" });
      invalidarRonda(queryClient);
    },
    onError: (e: Error) => toast({ title: "Indicação não criada", description: e.message, variant: "destructive" }),
  });

  const contatos = historico.data ?? [];
  const contagem = (c: CanalRonda) => contatos.filter((h) => h.canal === c).length;
  const objecoes = contatos.filter((h) => h.resultado === "objecao");

  return (
    <div className="space-y-4 rounded-lg border border-border p-4">
      <div>
        <p className="text-lg font-semibold text-foreground">{item.nome}</p>
        <p className="text-sm text-muted-foreground">
          {ROTULO_FASE[item.fase]} · {item.motivo}
        </p>
        {item.aluno_id && (
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Último acesso</dt>
              <dd className="text-foreground">{formatarDataBR(item.ultimo_acesso)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Próximo vencimento</dt>
              <dd className="text-foreground">{formatarDataBR(item.proximo_vencimento)}</dd>
            </div>
          </dl>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(ROTULO_CANAL) as CanalRonda[]).map((c) => (
          <div key={c} className="rounded-md bg-muted/50 p-2 text-center">
            <p className="text-xs text-muted-foreground">{ROTULO_CANAL[c]}</p>
            <p className="text-lg font-semibold tabular-nums text-foreground">{contagem(c)}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setVerScript((v) => !v)} aria-expanded={verScript}>
          <FileText className="mr-2 h-4 w-4" aria-hidden /> Script
        </Button>
        <a
          href={whatsapp ?? undefined}
          role="link"
          target="_blank"
          rel="noreferrer"
          aria-disabled={!whatsapp}
          onClick={(e) => {
            if (!whatsapp) e.preventDefault();
          }}
          className={`inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm ${whatsapp ? "text-foreground hover:bg-muted" : "pointer-events-none text-muted-foreground opacity-60"}`}
        >
          <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> Abrir no WhatsApp
        </a>
        {item.aluno_id && !somenteLeitura && (
          <Button variant="outline" size="sm" onClick={() => setIndicacao((i) => ({ ...i, aberto: !i.aberto }))} aria-expanded={indicacao.aberto}>
            <UserPlus className="mr-2 h-4 w-4" aria-hidden /> Fazer indicação
          </Button>
        )}
      </div>
      {!whatsapp && <p className="text-xs text-muted-foreground">Sem telefone cadastrado.</p>}
      {verScript &&
        (script.isError ? (
          <ErroAoCarregar oQue="o script" onTentarDeNovo={() => void script.refetch()} tentando={script.isFetching} />
        ) : (
          <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm text-foreground">{texto || "Sem script para esta fase."}</p>
        ))}

      {indicacao.aberto && (
        <form
          className="space-y-2 rounded-md border border-border p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (indicacao.nome.trim()) indicar.mutate({ nome: indicacao.nome.trim(), telefone: indicacao.telefone.trim() });
          }}
        >
          <Input placeholder="Nome de quem foi indicado" value={indicacao.nome} onChange={(e) => setIndicacao((i) => ({ ...i, nome: e.target.value }))} aria-label="Nome da indicação" />
          <Input placeholder="Telefone" value={indicacao.telefone} onChange={(e) => setIndicacao((i) => ({ ...i, telefone: e.target.value }))} aria-label="Telefone da indicação" />
          <Button type="submit" size="sm" disabled={indicar.isPending || !indicacao.nome.trim()}>
            Criar no Funil
          </Button>
        </form>
      )}

      {!somenteLeitura && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            registrar.mutate(form);
          }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <Select value={form.canal} onValueChange={(v) => setForm((f) => ({ ...f, canal: v as CanalRonda }))}>
              <SelectTrigger aria-label="Canal">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROTULO_CANAL) as CanalRonda[]).map((c) => (
                  <SelectItem key={c} value={c}>
                    {ROTULO_CANAL[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={form.resultado} onValueChange={(v) => setForm((f) => ({ ...f, resultado: v as ResultadoRonda }))}>
              <SelectTrigger aria-label="Resultado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(ROTULO_RESULTADO) as ResultadoRonda[]).map((r) => (
                  <SelectItem key={r} value={r}>
                    {ROTULO_RESULTADO[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.resultado === "objecao" && (
            <Input placeholder="Qual foi a objeção?" value={form.objecao} onChange={(e) => setForm((f) => ({ ...f, objecao: e.target.value }))} aria-label="Objeção" />
          )}
          {form.resultado === "agendado" && (
            <Input type="datetime-local" value={form.agendadoPara} onChange={(e) => setForm((f) => ({ ...f, agendadoPara: e.target.value }))} aria-label="Data e hora do retorno" />
          )}
          <Textarea placeholder="Comentário sobre o contato" value={form.comentario} onChange={(e) => setForm((f) => ({ ...f, comentario: e.target.value }))} aria-label="Comentário" maxLength={2000} />
          <Button
            type="submit"
            disabled={
              registrar.isPending ||
              !form.comentario.trim() ||
              (form.resultado === "objecao" && !form.objecao.trim()) ||
              (form.resultado === "agendado" && !form.agendadoPara)
            }
          >
            Registrar contato
          </Button>
        </form>
      )}

      <div className="space-y-2">
        <p className="text-sm font-semibold text-foreground">Histórico de contatos</p>
        {historico.isLoading ? (
          <p className="text-sm text-muted-foreground" role="status">
            Carregando o histórico…
          </p>
        ) : historico.isError ? (
          <ErroAoCarregar oQue="o histórico" onTentarDeNovo={() => void historico.refetch()} tentando={historico.isFetching} />
        ) : !contatos.length ? (
          <p className="text-sm text-muted-foreground">Nenhum contato registrado ainda.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {contatos.map((h) => (
              <li key={h.id} className="rounded-md bg-muted/40 p-2">
                <span className="text-xs text-muted-foreground">
                  {formatarDataBR(h.created_at, DATA_HORA)} · {ROTULO_CANAL[h.canal]} · {ROTULO_RESULTADO[h.resultado]}
                  {h.agendado_para ? ` para ${formatarDataBR(h.agendado_para, DATA_HORA)}` : ""}
                </span>
                <p className="text-foreground">{h.comentario}</p>
              </li>
            ))}
          </ul>
        )}
        {objecoes.length > 0 && (
          <>
            <p className="pt-2 text-sm font-semibold text-foreground">Objeções</p>
            <ul className="space-y-1 text-sm">
              {objecoes.map((o) => (
                <li key={o.id} className="text-foreground">
                  {o.objecao}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
