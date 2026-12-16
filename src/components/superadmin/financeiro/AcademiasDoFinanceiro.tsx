import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { decimal, reais } from "@/lib/numeros";
import { filtrarAcademias, type AcademiaNoFinanceiro, type FiltroDasAcademias } from "@/lib/financeiroArkefit";
import { Pilula } from "@/components/superadmin/financeiro/Pilula";
import { useAcademiasDoFinanceiro } from "@/components/superadmin/financeiro/consultas";

const FILTROS: { id: FiltroDasAcademias; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "pendencia", rotulo: "Com pendência" },
  { id: "conectar", rotulo: "Falta conectar" },
];

function pagamento(a: AcademiaNoFinanceiro) {
  switch (a.pagamento) {
    case "atrasada":
      return <Pilula tom="erro">Atrasada há {a.diasDeAtraso === 1 ? "1 dia" : `${a.diasDeAtraso} dias`}</Pilula>;
    case "em_dia":
      return <Pilula tom="ok">Em dia</Pilula>;
    case "sem_cobranca":
      return <Pilula tom="atencao">Sem cobrança</Pilula>;
    default:
      return <Pilula>Não se aplica</Pilula>;
  }
}

/** A célula vira "rótulo: valor" no celular, onde a tabela empilha. */
function Celula({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <td className="flex items-center justify-between gap-3 py-1 lg:table-cell lg:px-2 lg:py-3">
      <span className="text-muted-foreground lg:hidden">{rotulo}</span>
      <span>{children}</span>
    </td>
  );
}

/** As academias pelo lado do dinheiro; abrir leva à ficha de sempre. */
export function AcademiasDoFinanceiro({ socio, onAbrir }: { socio: boolean; onAbrir: (id: string) => void }) {
  const [filtro, setFiltro] = useState<FiltroDasAcademias>("todas");
  const [busca, setBusca] = useState("");
  const consulta = useAcademiasDoFinanceiro();
  const todas = consulta.data ?? [];
  const lista = filtrarAcademias(todas, filtro, busca);

  return (
    <section aria-labelledby="titulo-academias" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-academias" className="text-lg font-bold">
          Academias
        </h2>
        {socio && (
          <Button size="sm" variant="outline" asChild>
            <Link to="/superadmin/configuracoes">Preços e taxas</Link>
          </Button>
        )}
      </div>
      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap gap-2">
            <Input
              type="search"
              aria-label="Buscar academia"
              placeholder="Buscar academia"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="h-9 w-full sm:w-64"
            />
            {FILTROS.map((f) => (
              <Button key={f.id} size="sm" variant={filtro === f.id ? "secondary" : "outline"} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
                {f.rotulo}
              </Button>
            ))}
          </div>
          {consulta.isError ? (
            <ErroAoCarregar oQue="as academias" onTentarDeNovo={() => void consulta.refetch()} tentando={consulta.isFetching} />
          ) : consulta.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Carregando as academias...
            </p>
          ) : lista.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {todas.length === 0 ? "Nenhuma academia cliente ainda." : "Nenhuma academia neste filtro."}
            </p>
          ) : (
            <table className="block w-full text-sm lg:table">
              <thead className="hidden lg:table-header-group">
                <tr className="border-b text-left text-xs text-muted-foreground [&_th]:px-2 [&_th]:py-2 [&_th]:font-medium">
                  <th>Academia</th>
                  <th>Mensalidade</th>
                  <th>Pagamento</th>
                  <th>Nossa parte do Método</th>
                  <th>Conta Asaas</th>
                  <th>
                    <span className="sr-only">Abrir</span>
                  </th>
                </tr>
              </thead>
              <tbody className="block lg:table-row-group">
                {lista.map((a) => (
                  <tr key={a.id} className="block border-b py-3 last:border-0 lg:table-row lg:py-0">
                    <td className="block pb-1 font-semibold lg:table-cell lg:px-2 lg:py-3">{a.nome}</td>
                    <Celula rotulo="Mensalidade">
                      {a.mensalidade === null ? (
                        <Pilula tom="atencao">Sem preço</Pilula>
                      ) : (
                        <span className="whitespace-nowrap tabular-nums">{a.mensalidade === 0 ? "Isenta" : reais(a.mensalidade)}</span>
                      )}
                    </Celula>
                    <Celula rotulo="Pagamento">{pagamento(a)}</Celula>
                    <Celula rotulo="Nossa parte do Método">
                      {a.repasse === null ? (
                        <Pilula tom="atencao">Não negociado</Pilula>
                      ) : a.repasse.tipo === "percentual" ? (
                        `${decimal(a.repasse.valor, Number.isInteger(a.repasse.valor) ? 0 : 2)}% do valor`
                      ) : (
                        `${reais(a.repasse.valor)} por aluno`
                      )}
                    </Celula>
                    <Celula rotulo="Conta Asaas">
                      {a.contaConectada ? <Pilula tom="ok">Conectada</Pilula> : <Pilula tom="atencao">Falta conectar</Pilula>}
                    </Celula>
                    <td className="block pt-2 lg:table-cell lg:px-2 lg:py-3 lg:text-right">
                      <Button size="sm" variant="outline" className="w-full lg:w-auto" aria-label={`Abrir ${a.nome}`} onClick={() => onAbrir(a.id)}>
                        Abrir
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
