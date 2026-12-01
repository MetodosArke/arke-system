import { CalendarCheck } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { useDiasDaParceira } from "@/hooks/useParceira";
import { formatarDataBR, hojeBrasilia } from "@/lib/dataBrasilia";

/** Os dias de avaliação da ArkeFit na academia parceira: os feitos e o próximo, com quantos foram avaliados. */
export default function ParceiraDias() {
  const dias = useDiasDaParceira();
  const hoje = hojeBrasilia();

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <CalendarCheck className="h-5 w-5 text-primary" aria-hidden /> Dias de avaliação
        </h1>
        <p className="text-sm text-muted-foreground">
          No dia de avaliações, a equipe da ArkeFit faz o Mapa ARKE e a leitura da postura de quem quiser, na sua academia.
        </p>
      </div>
      {dias.isLoading && (
        <p className="text-sm text-muted-foreground" role="status">
          Carregando…
        </p>
      )}
      {dias.error && <ErroAoCarregar oQue="os dias de avaliação" onTentarDeNovo={() => void dias.refetch()} tentando={dias.isFetching} />}
      {!dias.isLoading && !dias.error && (dias.data ?? []).length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Nenhum dia de avaliações marcado ainda. A equipe da ArkeFit combina a data com você.
          </CardContent>
        </Card>
      )}
      {(dias.data ?? []).length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {(dias.data ?? []).map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{formatarDataBR(d.data)}</p>
                  {d.local && <p className="text-xs text-muted-foreground">{d.local}</p>}
                </div>
                {d.data >= hoje ? (
                  <Badge>{d.data === hoje ? "Hoje" : "Próximo"}</Badge>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    {d.avaliados} {d.avaliados === 1 ? "avaliado" : "avaliados"}
                  </span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
