import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, PartyPopper, Phone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChatMentor } from "@/components/chat/ChatMentor";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { linkWhatsApp } from "@/lib/rondaDiaria";
import { textoDeReconhecimento } from "@/lib/semaforoMentor";

type AlunoEmTracao = {
  aluno_id: string;
  aluno_nome: string;
  organizacao_id: string;
  organizacao_nome: string;
  telefone: string | null;
  score: number;
  mentor_id: string | null;
};

/**
 * O verde do semáforo: "Reconheça", no topo da fila. Não é chamado com prazo:
 * são os alunos com score de 80 ou mais nas 3 últimas semanas seguidas
 * (`get_reconheca_mentor`), em ordem de nome, sem ranking. O mentor manda a
 * mensagem pelo chat ou abre o WhatsApp do aparelho com o texto pronto
 * (quem envia é ele; o sistema não manda WhatsApp).
 */
export function ReconhecaMentor() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [conversaCom, setConversaCom] = useState<AlunoEmTracao | null>(null);
  const { data = [], error, refetch, isFetching, isLoading } = useQuery({
    queryKey: ["reconheca-mentor", user?.id ?? null],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_reconheca_mentor");
      if (error) throw error;
      return (data ?? []) as AlunoEmTracao[];
    },
    refetchInterval: 5 * 60_000,
  });

  if (isLoading) return null;
  if (error) return <ErroAoCarregar oQue="a lista do Reconheça" onTentarDeNovo={() => void refetch()} tentando={isFetching} />;
  if (!data.length) return null;

  return (
    <section aria-labelledby="titulo-reconheca" className="rounded-md border border-success/40 bg-success/5 p-3">
      <h3 id="titulo-reconheca" className="flex items-center gap-1.5 text-sm font-semibold text-success">
        <PartyPopper className="h-4 w-4" aria-hidden="true" />
        Reconheça ({data.length})
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground">Score de 80 ou mais por 3 semanas seguidas. Um reconhecimento agora sustenta a constância.</p>
      <ul className="mt-2 space-y-2">
        {data.map((a) => {
          const whats = linkWhatsApp(a.telefone, textoDeReconhecimento(a.aluno_nome));
          return (
            <li key={a.aluno_id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                <Link to={`/superadmin/mentoria/aluno/${a.aluno_id}`} className="font-medium underline-offset-2 hover:underline">
                  {a.aluno_nome}
                </Link>
                <span className="text-xs text-muted-foreground"> · {a.organizacao_nome} · score {a.score}</span>
              </span>
              <span className="flex gap-2">
                <Button size="sm" variant="outline" aria-label={`Mensagem para ${a.aluno_nome}`} onClick={() => setConversaCom(a)}>
                  <MessageCircle className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Mensagem
                </Button>
                {whats && (
                  <Button size="sm" variant="outline" asChild>
                    <a href={whats} target="_blank" rel="noopener noreferrer" aria-label={`Abrir o WhatsApp do aparelho para ${a.aluno_nome}`}>
                      <Phone className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                  </Button>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={!!conversaCom}
        onOpenChange={(a) => {
          if (a) return;
          setConversaCom(null);
          void queryClient.invalidateQueries({ queryKey: ["fila-chamados-mentor"] });
        }}
      >
        <DialogContent className="max-w-md max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Conversa — {conversaCom?.aluno_nome}</DialogTitle>
            <DialogDescription>Sugestão: {conversaCom ? textoDeReconhecimento(conversaCom.aluno_nome) : ""}</DialogDescription>
          </DialogHeader>
          {conversaCom && (
            <ChatMentor
              key={conversaCom.aluno_id}
              organizationId={conversaCom.organizacao_id}
              alunoId={conversaCom.aluno_id}
              viewerType="mentor"
              className="flex-1 min-h-0"
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
