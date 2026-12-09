import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { exigirGravacao } from "@/lib/gravacao";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UsersRound, UserPlus, Pencil, Power, UserX } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Enums } from "@/integrations/supabase/types";
import { FuncionarioPerfilSheet } from "@/components/admin/FuncionarioPerfilSheet";
import { useDuasEtapasNaAcao } from "@/components/duasEtapas/useDuasEtapasNaAcao";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";

type PapelEquipe = Extract<Enums<"app_role">, "gestor" | "professor" | "nutricionista" | "recepcao">;

const PAPEL_LABEL: Record<string, string> = {
  gestor: "Gestor",
  professor: "Personal",
  nutricionista: "Nutricionista",
  recepcao: "Recepção",
};

const PAPEIS_EDITAVEIS: PapelEquipe[] = ["gestor", "recepcao", "professor", "nutricionista"];

// "Aguardando o e-mail": a pessoa já tinha conta no ArkeFit, e o acesso só vale
// depois que ela define a senha pelo link que foi para o e-mail dela.
const STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  pending: "Aguardando o e-mail",
  inactive: "Inativo",
};

interface MembroRow {
  id: string;
  coordenador: boolean;
  user_id: string;
  role: string;
  status: string;
  full_name: string;
}

const EMPTY_EQUIPE: MembroRow[] = [];

export default function AdminEquipe() {
  const { organization, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [convidarAberto, setConvidarAberto] = useState(false);
  const [editando, setEditando] = useState<MembroRow | null>(null);
  const [removendo, setRemovendo] = useState<MembroRow | null>(null);
  const [inativando, setInativando] = useState<MembroRow | null>(null);
  const [perfilAberto, setPerfilAberto] = useState<MembroRow | null>(null);

  const {
    data: equipe = EMPTY_EQUIPE,
    isLoading,
    error: erroEquipe,
    refetch: recarregarEquipe,
    isFetching: recarregandoEquipe,
  } = useQuery({
    queryKey: ["admin-equipe", organization?.id],
    queryFn: async () => {
      const { data: membros, error } = await supabase
        .from("organization_members")
        .select("id, user_id, role, status, coordenador")
        .eq("organization_id", organization!.id)
        .in("role", ["gestor", "professor", "nutricionista", "recepcao"])
        .order("role");
      if (error) throw error;

      const userIds = membros.map((m) => m.user_id);
      const { data: profiles, error: erroPerfis } = userIds.length
        ? await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds)
        : { data: [] as { user_id: string; full_name: string }[], error: null };
      if (erroPerfis) throw erroPerfis;

      const nomeByUserId = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));
      return membros.map((m) => ({ ...m, full_name: nomeByUserId.get(m.user_id) ?? "—" }));
    },
    enabled: !!organization?.id,
  });

  const invalidarEquipe = () => queryClient.invalidateQueries({ queryKey: ["admin-equipe", organization?.id] });

  const alternarStatus = useMutation({
    mutationFn: async (membro: MembroRow) => {
      const novoStatus = membro.status === "active" ? "inactive" : "active";
      await exigirGravacao(supabase
        .from("organization_members")
        .update({ status: novoStatus })
        .eq("organization_id", organization!.id)
        .eq("user_id", membro.user_id).select("id"));
    },
    onSuccess: () => {
      toast({ title: "Status atualizado." });
      invalidarEquipe();
      setInativando(null);
    },
    onError: (error: Error) =>
      toast({ title: "Erro ao atualizar status", description: error.message, variant: "destructive" }),
  });

  // O coordenador aprova a ficha que mudou mais de 40% da sugerida pelo Mapa (09/12/2026).
  const alternarCoordenador = useMutation({
    mutationFn: async (membro: MembroRow) => {
      const { error } = await supabase.rpc("definir_coordenador", { _member_id: membro.id, _coordenador: !membro.coordenador });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Coordenador atualizado." });
      invalidarEquipe();
    },
    onError: (error: Error) => toast({ title: "Erro ao definir o coordenador", description: error.message, variant: "destructive" }),
  });

  const remover = useMutation({
    mutationFn: async (membro: MembroRow) => {
      const { error } = await supabase
        .from("organization_members")
        .delete()
        .eq("organization_id", organization!.id)
        .eq("user_id", membro.user_id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Acesso revogado." });
      invalidarEquipe();
      setRemovendo(null);
    },
    onError: (error: Error) =>
      toast({ title: "Erro ao remover membro", description: error.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UsersRound className="h-5 w-5 text-primary" />
          <h1 className="text-xl font-bold">Equipe</h1>
        </div>
        <Button size="sm" onClick={() => setConvidarAberto(true)} disabled={!organization}>
          <UserPlus className="h-4 w-4 mr-1.5" />
          Cadastrar Funcionário
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading && <p className="p-4 text-sm text-muted-foreground">Carregando...</p>}
          {erroEquipe && equipe.length === 0 && (
            <ErroAoCarregar oQue="a equipe" onTentarDeNovo={() => void recarregarEquipe()} tentando={recarregandoEquipe} />
          )}
          {!isLoading && !erroEquipe && equipe.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">Nenhum membro de equipe cadastrado ainda.</p>
          )}
          {equipe.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {equipe.map((membro) => (
                  <TableRow key={membro.user_id}>
                    <TableCell className="font-medium">
                      <button
                        type="button"
                        className="hover:underline underline-offset-2 text-left"
                        onClick={() => setPerfilAberto(membro)}
                      >
                        {membro.full_name}
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="secondary">{PAPEL_LABEL[membro.role] ?? membro.role}</Badge>
                        {membro.coordenador && <Badge>Coordenador</Badge>}
                        {membro.role === "professor" && membro.status === "active" && (
                          <Button
                            variant="link"
                            size="sm"
                            className="h-6 px-1 text-xs"
                            disabled={alternarCoordenador.isPending}
                            onClick={() => alternarCoordenador.mutate(membro)}
                          >
                            {membro.coordenador ? "Tirar coordenador" : "Tornar coordenador"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={membro.status === "active" ? "default" : "outline"}>
                        {STATUS_LABEL[membro.status] ?? "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {(() => {
                        const ehVoceMesmo = membro.user_id === user?.id;
                        return (
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Editar"
                              onClick={() => setEditando(membro)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title={
                                ehVoceMesmo
                                  ? "Você não pode inativar seu próprio acesso"
                                  : membro.status === "pending"
                                    ? "O acesso vale quando a pessoa definir a senha pelo link do e-mail"
                                    : membro.status === "active"
                                      ? "Inativar"
                                      : "Ativar"
                              }
                              disabled={
                                ehVoceMesmo ||
                                // O pendente só vira ativo pelo link do e-mail da pessoa (o banco recusa por fora).
                                membro.status === "pending" ||
                                (alternarStatus.isPending && alternarStatus.variables?.user_id === membro.user_id)
                              }
                              onClick={() =>
                                membro.status === "active" ? setInativando(membro) : alternarStatus.mutate(membro)
                              }
                            >
                              <Power className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive"
                              title={ehVoceMesmo ? "Você não pode remover seu próprio acesso" : "Remover"}
                              disabled={ehVoceMesmo}
                              onClick={() => setRemovendo(membro)}
                            >
                              <UserX className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CadastrarMembroDialog
        open={convidarAberto}
        onOpenChange={setConvidarAberto}
        onSuccess={invalidarEquipe}
      />

      <EditarMembroDialog membro={editando} onOpenChange={(open) => !open && setEditando(null)} onSuccess={invalidarEquipe} />

      <Dialog open={!!inativando} onOpenChange={(open) => !open && setInativando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inativar {inativando?.full_name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Isso bloqueia o login deste membro na organização até alguém reativá-lo. O acesso pode ser
            restaurado a qualquer momento clicando em "Ativar".
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInativando(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={alternarStatus.isPending}
              onClick={() => inativando && alternarStatus.mutate(inativando)}
            >
              {alternarStatus.isPending ? "Inativando..." : "Inativar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!removendo} onOpenChange={(open) => !open && setRemovendo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover {removendo?.full_name} da equipe?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Isso revoga imediatamente o acesso deste membro a esta organização. O convite pode ser refeito depois,
            se necessário.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemovendo(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={remover.isPending}
              onClick={() => removendo && remover.mutate(removendo)}
            >
              {remover.isPending ? "Removendo..." : "Remover"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <FuncionarioPerfilSheet
        membro={perfilAberto}
        onOpenChange={(open) => !open && setPerfilAberto(null)}
        onEditar={(membro) => {
          setPerfilAberto(null);
          setEditando(membro as MembroRow);
        }}
        onInativar={(membro) => {
          setPerfilAberto(null);
          if (membro.status === "active") {
            setInativando(membro as MembroRow);
          } else {
            alternarStatus.mutate(membro as MembroRow);
          }
        }}
        onRemover={(membro) => {
          setPerfilAberto(null);
          setRemovendo(membro as MembroRow);
        }}
      />
    </div>
  );
}

interface CadastroForm {
  full_name: string;
  email: string;
  telefone: string;
  cpf: string;
  papel: PapelEquipe | "";
}

const CADASTRO_INICIAL: CadastroForm = { full_name: "", email: "", telefone: "", cpf: "", papel: "" };

/** A resposta de `cadastrar-membro-equipe`: o convite novo, ou o acesso pendente de quem já tinha conta. */
type RespostaCadastro = { user_id: string; convite_enviado?: boolean; pendente?: boolean; aviso?: string | null };

function CadastrarMembroDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const { organization } = useAuth();
  const [form, setForm] = useState<CadastroForm>(CADASTRO_INICIAL);

  const cadastrar = useMutation({
    mutationFn: async (dados: CadastroForm) => {
      if (!dados.papel) throw new Error("Selecione o papel do funcionário.");
      if (!organization) throw new Error("Nenhuma organização vinculada.");
      const { data, error } = await supabase.functions.invoke<RespostaCadastro>("cadastrar-membro-equipe", {
        body: {
          email: dados.email,
          full_name: dados.full_name,
          telefone: dados.telefone,
          cpf: dados.cpf,
          papel: dados.papel,
          // A unidade escolhida no seletor: o servidor confere que você é gestor dela.
          organization_id: organization.id,
        },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível cadastrar o membro da equipe."));
      if (!data) throw new Error("Resposta inesperada do servidor.");
      return data;
    },
    onSuccess: (data, dados) => {
      onOpenChange(false);
      onSuccess();
      toast(
        data.pendente
          ? {
              title: data.aviso ? "Acesso pendente, e-mail não enviado" : "Acesso pendente",
              description:
                data.aviso ??
                `${dados.email} já tinha conta no ArkeFit. O acesso à equipe vale quando a pessoa definir a senha pelo link que foi para o e-mail dela.`,
              variant: data.aviso ? "destructive" : undefined,
            }
          : {
              title: "Convite enviado",
              description: `${dados.full_name} recebe em ${dados.email} o link para criar a senha e entrar.`,
            },
      );
      setForm(CADASTRO_INICIAL);
    },
    onError: (error: Error) => {
      toast({ title: "Não foi possível cadastrar o funcionário", description: error.message, variant: "destructive" });
    },
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cadastrar Funcionário</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground -mt-2">
            A pessoa recebe no e-mail o link para criar a própria senha. Se ela já tem conta no ArkeFit, o acesso à
            equipe vale depois que ela definir a senha por esse link: é o que confirma que o e-mail é dela.
          </p>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              cadastrar.mutate(form);
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="membro-nome">Nome completo</Label>
              <Input
                id="membro-nome"
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="membro-email">E-mail</Label>
              <Input
                id="membro-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="membro-telefone">Telefone</Label>
              <Input
                id="membro-telefone"
                value={form.telefone}
                onChange={(e) => setForm((f) => ({ ...f, telefone: e.target.value }))}
                placeholder="(11) 91234-5678"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="membro-cpf">CPF</Label>
              <Input
                id="membro-cpf"
                value={form.cpf}
                onChange={(e) => setForm((f) => ({ ...f, cpf: e.target.value }))}
                placeholder="000.000.000-00"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Papel</Label>
              <Select value={form.papel} onValueChange={(v) => setForm((f) => ({ ...f, papel: v as PapelEquipe }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o papel" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recepcao">Recepção</SelectItem>
                  <SelectItem value="professor">Personal (Professor)</SelectItem>
                  <SelectItem value="nutricionista">Nutricionista</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={cadastrar.isPending || !form.papel}>
                {cadastrar.isPending ? "Cadastrando..." : "Cadastrar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface EditForm {
  full_name: string;
  email: string;
  papel: PapelEquipe;
}

function EditarMembroDialog({
  membro,
  onOpenChange,
  onSuccess,
}: {
  membro: MembroRow | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { organization } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState<EditForm | null>(null);
  // Trocar o e-mail de login entrega a conta a quem tem o e-mail novo: pede as
  // duas etapas, e `editar-membro-equipe` exige o mesmo.
  const { exigir, dialogo } = useDuasEtapasNaAcao(
    "Trocar o e-mail de login pede a verificação em duas etapas. Digite o código do aplicativo autenticador do celular. Se ainda não ativou, leia o QR code abaixo."
  );

  // O e-mail atual não é buscado — trocá-lo exige a Admin API, então o
  // campo começa vazio e só é enviado se preenchido.
  const formAtual: EditForm = form ?? {
    full_name: membro?.full_name ?? "",
    email: "",
    papel: (membro?.role as PapelEquipe) ?? "professor",
  };

  const salvar = useMutation({
    mutationFn: async () => {
      if (!membro) throw new Error("Nenhum membro selecionado.");
      if (!organization) throw new Error("Nenhuma organização vinculada.");
      const nomeMudou = formAtual.full_name.trim() && formAtual.full_name.trim() !== membro.full_name;
      const papelMudou = formAtual.papel !== membro.role;
      const { error } = await supabase.functions.invoke("editar-membro-equipe", {
        body: {
          user_id: membro.user_id,
          organization_id: organization.id,
          full_name: nomeMudou ? formAtual.full_name.trim() : undefined,
          email: formAtual.email.trim() || undefined,
          role: papelMudou ? formAtual.papel : undefined,
        },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível salvar as alterações."));
    },
    onSuccess: () => {
      toast({ title: "Membro atualizado!" });
      setForm(null);
      onOpenChange(false);
      onSuccess();
    },
    onError: (error: Error) =>
      toast({ title: "Erro ao atualizar membro", description: error.message, variant: "destructive" }),
  });

  const fechar = (open: boolean) => {
    if (!open) setForm(null);
    onOpenChange(open);
  };

  return (
    <Dialog open={!!membro} onOpenChange={fechar}>
      <DialogContent key={membro?.user_id}>
        <DialogHeader>
          <DialogTitle>Editar {membro?.full_name}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (formAtual.email.trim()) void exigir(() => salvar.mutate());
            else salvar.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="editar-nome">Nome completo</Label>
            <Input
              id="editar-nome"
              value={formAtual.full_name}
              onChange={(e) => setForm({ ...formAtual, full_name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="editar-email">Novo e-mail (deixe em branco para manter o atual)</Label>
            <Input
              id="editar-email"
              type="email"
              value={formAtual.email}
              onChange={(e) => setForm({ ...formAtual, email: e.target.value })}
              placeholder="novo.email@exemplo.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Papel</Label>
            <Select value={formAtual.papel} onValueChange={(v) => setForm({ ...formAtual, papel: v as PapelEquipe })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAPEIS_EDITAVEIS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {PAPEL_LABEL[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => fechar(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
        {dialogo}
      </DialogContent>
    </Dialog>
  );
}
