import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { conferirPedido } from "../../supabase/functions/parceira-repasse-transferir/fluxo";

/**
 * A saída de dinheiro da conta da ArkeFit no repasse da parceira (Módulo
 * Parceiro, 01/12/2026). O pagamento nunca sai sem a autorização da pessoa:
 *
 * - só a edge function `parceira-repasse-transferir` fala com `/transfers`
 *   do Asaas (fora ela, só o roteiro do sandbox);
 * - a função confere o Sócio com as duas etapas antes de reservar, e reserva
 *   no banco antes de chamar o Asaas;
 * - a reserva, o registro e o aviso do Asaas são só da service role; a
 *   reserva confere o Sócio, reconta o valor, passa a `transferindo` (uma por
 *   vez, a referência leva o repasse e a tentativa, e é única) e audita;
 * - a rotina do banco só cria o repasse: nenhuma migration chama a função
 *   nem transfere.
 */
const RAIZ = join(__dirname, "..", "..");
const FUNCOES = join(RAIZ, "supabase", "functions");
const MIGRATIONS = join(RAIZ, "supabase", "migrations");
const ler = (...p: string[]) => readFileSync(join(RAIZ, ...p), "utf8").replace(/\r\n/g, "\n");

function arquivosTs(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const c = join(dir, n);
    if (statSync(c).isDirectory()) return arquivosTs(c);
    return /\.ts$/.test(n) && !/\.test\.ts$/.test(n) ? [c] : [];
  });
}

const sqls = readdirSync(MIGRATIONS).filter((n) => n.endsWith(".sql")).sort().map((n) => readFileSync(join(MIGRATIONS, n), "utf8").replace(/\r\n/g, "\n"));
function ultimaDefinicao(funcao: string): string {
  const re = new RegExp(String.raw`create or replace function public\.${funcao}\([\s\S]*?\n\$\$;`, "g");
  let achada = "";
  for (const s of sqls) for (const d of s.match(re) ?? []) achada = d;
  return achada;
}

describe("o repasse da parceira só sai com o Sócio", () => {
  const index = ler("supabase", "functions", "parceira-repasse-transferir", "index.ts");
  const fluxo = ler("supabase", "functions", "parceira-repasse-transferir", "fluxo.ts");

  it("só a função do repasse cria transferência no Asaas", () => {
    const comTransfer = arquivosTs(FUNCOES)
      .filter((c) => /\/transfers\b/.test(readFileSync(c, "utf8")))
      .map((c) => c.slice(FUNCOES.length + 1).replace(/\\/g, "/"));
    expect(comTransfer).toEqual(["parceira-repasse-transferir/fluxo.ts"]);
    expect(fluxo).toMatch(/externalReference: p\.referencia/);
    // O prazo mora no adaptador (degrau 2): a transferência passa por ele, com 20 s.
    expect(fluxo).toMatch(/chamarAsaas<[\s\S]*?"POST", "\/transfers"[\s\S]*?20_000\)/);
  });

  it("a ordem: o Sócio verificado, a reserva no banco, o PIX, o registro", () => {
    const socio = index.indexOf('verificada(claims?.claims) ? await acessoArkefit(asUser, claims?.claims, "socio") : false');
    const recusa = index.indexOf("if (!socio) return jsonResponse(");
    const reserva = index.indexOf('admin.rpc("reservar_transferencia_repasse"');
    const pix = index.indexOf("await criarTransferenciaPix(");
    const registro = index.indexOf("await registrar(resultado.transferencia.id, null)");
    expect(socio).toBeGreaterThan(0);
    expect(socio).toBeLessThan(recusa);
    expect(recusa).toBeLessThan(reserva);
    expect(reserva).toBeLessThan(pix);
    expect(pix).toBeLessThan(registro);
    expect(index).toMatch(/_ator: callerId/);
    expect(index).toMatch(/ambienteAsaas\(/);
    expect(index).not.toMatch(/ASAAS_API_KEY|ASAAS_SANDBOX_KEY/);
  });

  it("a reserva: só a service role, confere o Sócio, reconta, uma por vez e audita", () => {
    const reservar = ultimaDefinicao("reservar_transferencia_repasse");
    expect(reservar).toMatch(/ur\.role = 'superadmin'/);
    expect(reservar).toMatch(/status not in \('aguardando_aprovacao', 'segurado', 'falhou'\)/);
    expect(reservar).toMatch(/for update/);
    expect(reservar).toMatch(/valor_recontado_repasse\(v_rep\.id\) <> v_rep\.valor/);
    expect(reservar).toMatch(/round\(_valor_conferido, 2\) is distinct from v_rep\.valor/);
    expect(reservar).toMatch(/set status = 'transferindo', tentativas = tentativas \+ 1/);
    expect(reservar).toMatch(/v_ref := 'repasse:' \|\| v_rep\.id \|\| ':' \|\| \(v_rep\.tentativas \+ 1\)/);
    expect(reservar).toMatch(/registrar_auditoria\(_ator, 'parceira\.repasse_autorizado'/);
    const todas = sqls.join("\n");
    for (const f of ["reservar_transferencia_repasse(uuid, numeric, uuid)", "registrar_transferencia_repasse(uuid, text, text, text)", "atualizar_repasse_por_transferencia(text, text, text)", "gerar_repasses_parceira(date)"]) {
      expect(todas).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(todas).toContain(`grant execute on function public.${f} to service_role;`);
    }
    expect(todas).toMatch(/transferencia_referencia text unique/);
    expect(todas).toMatch(/asaas_transfer_id text unique/);
  });

  it("a rotina só cria: nenhuma migration chama a função nem transfere", () => {
    const todas = sqls.join("\n").replace(/--[^\n]*/g, "");
    expect(todas).not.toMatch(/net\.http_\w+\([^;]*parceira-repasse-transferir/);
    expect(todas).not.toMatch(/functions\/v1\/parceira-repasse-transferir/);
    const gerar = ultimaDefinicao("gerar_repasses_parceira");
    expect(gerar).not.toMatch(/net\.http|transferindo|reservar_transferencia/);
    const agenda = todas.match(/cron\.schedule\('arke-repasses-parceira'[^\n]*/g) ?? [];
    expect(agenda).toEqual(["cron.schedule('arke-repasses-parceira', '0 12 * * *', $cmd$select public.gerar_repasses_parceira()$cmd$);"]);
  });

  it("o pedido é conferido antes do gateway", () => {
    const bom = { valor: 20, chave: "a@b.co", tipo: "EMAIL" as const, referencia: `repasse:${"0".repeat(8)}-0000-0000-0000-${"0".repeat(12)}:1`, descricao: "x" };
    expect(conferirPedido(bom)).toBeNull();
    expect(conferirPedido({ ...bom, valor: 0 })).toMatch(/Valor/);
    expect(conferirPedido({ ...bom, valor: 20.001 })).toMatch(/Valor/);
    expect(conferirPedido({ ...bom, referencia: "outra" })).toMatch(/Referência/);
  });
});
