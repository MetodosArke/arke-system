import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { usePushContext } from "@/components/PushNotificationManager";
import { emPerfilSimulado } from "@/lib/impersonation";
import { esquecerAvisosDesteAparelho } from "@/lib/avisosDoAparelho";
import {
  avisosDesligadosNesteAparelho,
  cartaoDosAvisosDispensado,
  definirAvisosDesligados,
  dispensarCartaoDosAvisos,
  estadoDosAvisos,
  iphoneForaDoAppAgora,
} from "@/lib/avisosDoAluno";

/** O estado dos avisos no celular e as três ações do aluno: ativar, desativar e dispensar o cartão da home. */
export function useAvisosDoAluno() {
  const { user } = useAuth();
  const { pushStatus, requestPushPermission, isSupported } = usePushContext();
  const userId = user?.id;
  const [desligado, setDesligado] = useState(() => avisosDesligadosNesteAparelho(userId));
  const [dispensado, setDispensado] = useState(() => cartaoDosAvisosDispensado(userId));
  const [ocupado, setOcupado] = useState(false);
  const estado = estadoDosAvisos({ suportado: isSupported, permissao: pushStatus, iphoneForaDoApp: iphoneForaDoAppAgora(), desligado });

  const ativar = async () => {
    setOcupado(true);
    try {
      definirAvisosDesligados(userId, false);
      setDesligado(false);
      return await requestPushPermission();
    } finally {
      setOcupado(false);
    }
  };

  const dispensar = () => {
    dispensarCartaoDosAvisos(userId);
    setDispensado(true);
  };

  const desativar = async () => {
    setOcupado(true);
    try {
      definirAvisosDesligados(userId, true);
      setDesligado(true);
      dispensar();
      await esquecerAvisosDesteAparelho(userId ?? null, { cancelarNoNavegador: true });
    } finally {
      setOcupado(false);
    }
  };

  return { estado, dispensado, ocupado, simulado: emPerfilSimulado(), ativar, desativar, dispensar };
}
