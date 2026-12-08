import { Bell } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAvisosDoAluno } from "@/hooks/useAvisosDoAluno";
import { TEXTO_DOS_AVISOS } from "@/lib/avisosDoAluno";

/**
 * O interruptor dos avisos no celular, no Perfil. Liga pelo toque (o navegador
 * só pede a permissão assim); desligar tira este aparelho dos avisos, mas a
 * permissão do navegador continua dada. Sem suporte, com a permissão negada ou
 * no iPhone fora do app, o interruptor fica parado e o texto explica o porquê.
 */
export function InterruptorDeAvisos() {
  const { estado, ocupado, simulado, ativar, desativar } = useAvisosDoAluno();
  const { toast } = useToast();
  const explicacao = estado === "ativo" || estado === "pode_ativar" ? null : TEXTO_DOS_AVISOS[estado];

  const alternar = async (ligar: boolean) => {
    if (!ligar) return void (await desativar());
    if (!(await ativar())) {
      toast({ title: "Os avisos não foram ativados", description: "Se o navegador perguntou, toque em Permitir.", variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-4 w-4 text-primary" aria-hidden="true" /> Avisos no celular
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <Label htmlFor="avisos-no-celular" className="text-sm font-normal text-muted-foreground">
            Receba no celular o aviso de mensagem nova e os recados da equipe.
          </Label>
          <Switch
            id="avisos-no-celular"
            checked={estado === "ativo"}
            disabled={!!explicacao || ocupado || simulado}
            onCheckedChange={(ligar) => void alternar(ligar)}
          />
        </div>
        {explicacao && <p className="text-xs text-muted-foreground">{explicacao}</p>}
      </CardContent>
    </Card>
  );
}
