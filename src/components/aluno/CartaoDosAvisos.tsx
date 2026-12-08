import { Bell } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useAvisosDoAluno } from "@/hooks/useAvisosDoAluno";
import { TEXTO_DOS_AVISOS, cartaoDosAvisosVisivel } from "@/lib/avisosDoAluno";

// O Free não tem mentor: o recado é o da academia.
const TEXTO_AVISOS_FREE = "Ative os avisos para não perder o recado da sua academia.";

/**
 * O convite da home para ligar os avisos no celular, abaixo da Próxima Ação
 * (nunca no lugar dela). Some com a permissão dada, ou quando o aluno
 * dispensa (a dispensa fica neste aparelho). Na simulação de perfil, nunca
 * aparece: o aparelho é da ArkeFit.
 */
export function CartaoDosAvisos() {
  const { planoAluno } = useAuth();
  const { estado, dispensado, ocupado, simulado, ativar, dispensar } = useAvisosDoAluno();
  if (simulado || estado === "ativo" || estado === "sem_suporte" || !cartaoDosAvisosVisivel(estado, dispensado)) return null;

  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <p className="flex items-start gap-2 text-sm">
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{estado === "pode_ativar" && planoAluno === "free" ? TEXTO_AVISOS_FREE : TEXTO_DOS_AVISOS[estado]}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {estado === "pode_ativar" && (
            <Button size="sm" disabled={ocupado} onClick={() => void ativar()}>
              Ativar avisos
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={dispensar}>
            Agora não
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
