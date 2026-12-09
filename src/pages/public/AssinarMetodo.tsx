import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CreditCard, HeartHandshake } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { PrestadorPagamentos } from "@/components/pagamento/PrestadorPagamentos";
import { Turnstile } from "@/components/public/Turnstile";
import { mensagemDeErroEdge } from "@/lib/erroEdge";
import { erroCpfObrigatorio } from "@/lib/cpf";
import { erroDataNascimento } from "@/lib/menorDeIdade";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { reais } from "@/lib/numeros";

const TURNSTILE_SITE_KEY: string | undefined = import.meta.env.VITE_TURNSTILE_SITE_KEY || undefined;
/** A organização do Método direto (migration 20261459010000). */
const SLUG_METODO = "arkefit-metodo-online";

type Nivel = "integrado" | "elite";
type Plano = { nivel_atacado: string; nome: string; descricao: string | null; valor_varejo: number };
type Formulario = { full_name: string; email: string; telefone: string; cpf: string; data_nascimento: string };
type Pedido = Formulario & { nivel: Nivel; aceiteTermos: boolean; captchaToken: string | null };
type Resultado = { email: string; emailEnviado: boolean; pagamentoUrl: string | null };

const VAZIO: Formulario = { full_name: "", email: "", telefone: "", cpf: "", data_nascimento: "" };
const NOMES: Record<Nivel, string> = { integrado: "Integrado", elite: "Elite" };
const RESUMOS: Record<Nivel, string> = {
  integrado: "Treino e nutrição individualizados, com o mentor e a nutricionista da ArkeFit.",
  elite: "Tudo do Integrado, com acompanhamento mais próximo e encontros periódicos.",
};

/**
 * A assinatura do Método ARKE pelo link (`/metodo`, 08/12/2026): o link que a
 * ArkeFit manda para quem quer o Método. Cadastro na organização do Método direto
 * e o link da primeira mensalidade no Asaas; a senha vem pelo e-mail, como na
 * matrícula pública. O preço mostrado é o da Precificação dessa organização, e o
 * servidor cobra o dele (`metodo-assinar`).
 */
export default function AssinarMetodo() {
  const [nivel, setNivel] = useState<Nivel>("integrado");
  const [form, setForm] = useState<Formulario>(VAZIO);
  const [aceiteTermos, setAceiteTermos] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaVersao, setCaptchaVersao] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  const planos = useQuery({
    queryKey: ["metodo-precos-publicos"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("obter_organizacao_publica", { _slug: SLUG_METODO });
      if (error) throw error;
      return ((data?.[0]?.planos as unknown as Plano[] | undefined) ?? []).filter(
        (p): p is Plano & { nivel_atacado: Nivel } => p.nivel_atacado === "integrado" || p.nivel_atacado === "elite",
      );
    },
  });

  const assinar = useMutation({
    mutationFn: async (p: Pedido): Promise<Resultado> => {
      const problemaCpf = erroCpfObrigatorio(p.cpf);
      if (problemaCpf) throw new Error(problemaCpf);
      const problemaNascimento = erroDataNascimento(p.data_nascimento, hojeBrasilia());
      if (problemaNascimento) throw new Error(problemaNascimento);
      if (!p.aceiteTermos) throw new Error("Aceite os Termos de Uso e a Política de Privacidade para continuar.");
      if (TURNSTILE_SITE_KEY && !p.captchaToken) throw new Error("Aguarde a verificação de segurança terminar.");
      const { data, error } = await supabase.functions.invoke<{
        ok?: boolean;
        email_enviado?: boolean;
        pagamento_url?: string | null;
        error?: string;
      }>("metodo-assinar", {
        body: {
          nivel: p.nivel,
          full_name: p.full_name,
          email: p.email,
          telefone: p.telefone,
          cpf: p.cpf,
          data_nascimento: p.data_nascimento,
          captcha_token: p.captchaToken ?? undefined,
          aceite_termos: p.aceiteTermos,
        },
      });
      if (error) throw new Error(await mensagemDeErroEdge(error, "Não foi possível concluir a assinatura."));
      if (data?.error) throw new Error(data.error);
      return { email: p.email.trim(), emailEnviado: data?.email_enviado !== false, pagamentoUrl: data?.pagamento_url ?? null };
    },
    onSuccess: (r) => {
      setResultado(r);
      setForm(VAZIO);
    },
    onError: () => {
      if (TURNSTILE_SITE_KEY) {
        setCaptchaToken(null);
        setCaptchaVersao((v) => v + 1);
      }
    },
  });

  const campo = (k: keyof Formulario) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const linkPrimeiroAcesso = `/p/${SLUG_METODO}/primeiro-acesso`;

  return (
    <div className="min-h-screen bg-background p-4 py-10">
      <div className="mx-auto max-w-lg space-y-4">
        <div className="text-center space-y-1">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary">
            <HeartHandshake className="h-7 w-7 text-primary-foreground" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold">Método ARKE</h1>
          <p className="text-sm text-muted-foreground">
            Acompanhamento de treino e nutrição pelo app, com a equipe da ArkeFit. Treine onde quiser.
          </p>
        </div>

        {resultado ? (
          <Card>
            <CardContent className="space-y-4 py-8 text-center">
              <CreditCard className="mx-auto h-10 w-10 text-primary" aria-hidden="true" />
              <div role="status" className="space-y-2">
                <p className="text-lg font-semibold">Cadastro feito!</p>
                {resultado.pagamentoUrl ? (
                  <p className="text-sm">Falta só a primeira mensalidade. Pague por PIX, boleto ou cartão:</p>
                ) : (
                  <p className="text-sm">O link da primeira mensalidade chega em instantes. A nossa equipe também entra em contato.</p>
                )}
              </div>
              {resultado.pagamentoUrl && (
                <Button asChild className="w-full gradient-primary text-primary-foreground font-semibold">
                  <a href={resultado.pagamentoUrl} target="_blank" rel="noopener noreferrer">
                    Pagar a primeira mensalidade
                  </a>
                </Button>
              )}
              <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                {resultado.emailEnviado ? (
                  <>
                    Enviamos para <strong>{resultado.email}</strong> o link para criar a sua senha do app. Confira também o spam.
                  </>
                ) : (
                  <>O e-mail para criar a senha não saiu agora. Daqui a alguns minutos, peça de novo pelo primeiro acesso.</>
                )}
              </p>
              <Button asChild variant="outline">
                <Link to={linkPrimeiroAcesso}>Não chegou? Pedir o link de novo</Link>
              </Button>
              <PrestadorPagamentos />
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Escolha o seu plano</CardTitle>
              </CardHeader>
              <CardContent>
                {planos.isLoading ? (
                  <div role="status" aria-label="Carregando" className="mx-auto h-6 w-6 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                ) : planos.isError ? (
                  <ErroAoCarregar oQue="os planos" onTentarDeNovo={() => void planos.refetch()} />
                ) : !planos.data?.length ? (
                  <p className="text-sm text-muted-foreground">A assinatura online está indisponível no momento.</p>
                ) : (
                  <div role="radiogroup" aria-label="Plano" className="grid gap-2 sm:grid-cols-2">
                    {planos.data.map((p) => {
                      const n = p.nivel_atacado as Nivel;
                      const ativo = nivel === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={ativo}
                          onClick={() => setNivel(n)}
                          className={`rounded-lg border p-3 text-left transition ${ativo ? "border-primary ring-2 ring-primary" : "border-border hover:border-primary/50"}`}
                        >
                          <p className="font-semibold">{NOMES[n]}</p>
                          <p className="text-lg font-bold">
                            {reais(Number(p.valor_varejo))}
                            <span className="text-xs font-normal text-muted-foreground"> /mês</span>
                          </p>
                          <p className="text-xs text-muted-foreground">{RESUMOS[n]}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Seus dados</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    assinar.mutate({ ...form, nivel, aceiteTermos, captchaToken });
                  }}
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="full_name">Nome completo</Label>
                    <Input id="full_name" required value={form.full_name} onChange={campo("full_name")} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">E-mail</Label>
                    <Input id="email" type="email" autoComplete="email" required value={form.email} onChange={campo("email")} />
                    <p className="text-xs text-muted-foreground">O link para criar a sua senha do app chega neste e-mail.</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="telefone">Celular</Label>
                      <Input id="telefone" required inputMode="tel" value={form.telefone} onChange={campo("telefone")} placeholder="(11) 91234-5678" />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="cpf">CPF</Label>
                      <Input id="cpf" required inputMode="numeric" value={form.cpf} onChange={campo("cpf")} placeholder="000.000.000-00" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="data_nascimento">Data de nascimento</Label>
                    <Input id="data_nascimento" type="date" required min="1900-01-01" max={hojeBrasilia()} value={form.data_nascimento} onChange={campo("data_nascimento")} />
                  </div>
                  <label className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Checkbox checked={aceiteTermos} onCheckedChange={(v) => setAceiteTermos(v === true)} className="mt-0.5" />
                    <span>
                      Li e aceito os{" "}
                      <Link to="/termos" target="_blank" className="text-primary underline-offset-2 hover:underline">
                        Termos de Uso
                      </Link>{" "}
                      e a{" "}
                      <Link to="/privacidade" target="_blank" className="text-primary underline-offset-2 hover:underline">
                        Política de Privacidade
                      </Link>
                      .
                    </span>
                  </label>
                  {TURNSTILE_SITE_KEY && <Turnstile key={captchaVersao} siteKey={TURNSTILE_SITE_KEY} onToken={setCaptchaToken} />}
                  {assinar.error && (
                    <p role="alert" className="text-sm text-destructive">
                      {assinar.error.message}
                    </p>
                  )}
                  <Button
                    type="submit"
                    className="w-full gradient-primary text-primary-foreground font-semibold"
                    disabled={assinar.isPending || !planos.data?.length || !aceiteTermos || (!!TURNSTILE_SITE_KEY && !captchaToken)}
                  >
                    {assinar.isPending ? "Enviando..." : `Assinar o ${NOMES[nivel]}`}
                  </Button>
                  <p className="text-xs text-center text-muted-foreground">Mensal, sem fidelidade. A primeira mensalidade vence hoje.</p>
                </form>
              </CardContent>
            </Card>
            <PrestadorPagamentos />
          </>
        )}
      </div>
    </div>
  );
}
