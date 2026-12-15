# Razão de pagamentos (degrau 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Razão em partidas dobradas que espelha cada cobrança (ArkeFit e academias) e conciliação diária contra o extrato do Asaas, sem mudar nenhum fluxo de cobrança.

**Architecture:** Regra pura em `src/lib/razao.ts` (quais pernas cada evento gera), espelhada em plpgsql por `razao_lancar()`, chamada por gatilhos `after insert or update of status` nas quatro tabelas de cobrança. O `asaas-reconciliar` ganha o passo de extrato. A gestão lê por visão `security invoker`; a Visão Master pela área Financeiro.

**Tech Stack:** Postgres (Supabase), plpgsql, Deno (edge function), React + react-query, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-razao-pagamentos-design.md`

## Global Constraints

- Valores em centavos (`bigint`); conversão `round(valor * 100)` num ponto só (`centavos()` no TS, `razao_centavos()` no SQL).
- Lançamento imutável: sem UPDATE/DELETE para ninguém; correção por estorno.
- Toda transação (`transacao_id`) soma 0.
- Conta marca `recurso` (`cliente` | `proprio`), `natureza` e `codigo_cosif` (nulo).
- Nenhuma mudança em fluxo de cobrança, webhook ou tela de cobrança.
- Migrations: numeração do repositório a partir de `20261509020000`, começam com `set lock_timeout = '5s'`, revogam EXECUTE do PUBLIC nas funções de gatilho, e vão num pedido só de autorização no fim.
- `security definer` sem EXECUTE para `authenticated`; leitura de tela é `security invoker`.
- Telas: `todasAsLinhas`, `<ErroAoCarregar>`, `reais()`, `formatarDataBR`, tokens de cor.
- Falha do lançamento nunca quebra a cobrança: vai para `razao_falhas`.

## Review Focus

1. Webhook repetido ou reprocessado (mesmo status duas vezes): nenhum lançamento duplicado.
2. `taxa_gateway` nula na confirmação e preenchida depois: lança `taxa_ajuste`, soma continua zero.
3. Cobrança que nasce `confirmado` (insert direto): gera emitida + confirmada na mesma operação.
4. Mensalidade paga em dinheiro: vai para `caixa_fora_provedor` e a conciliação a ignora.
5. Cancelada antes de confirmar vs estornada depois: reversos diferentes, saldo final zero em ambas.

---

### Task 1: Regra pura das pernas

**Files:**
- Create: `src/lib/razao.ts`
- Test: `src/lib/razao.test.ts`

**Interfaces:**
- Produces:
  `type Evento = "emitida" | "confirmada" | "estornada" | "cancelada" | "taxa_ajuste"`
  `type Cobranca = { origem: "mensalidades"|"cobrancas_avulsas"|"pagamentos"|"cobrancas_b2b"; organizationId: string; valor: number; taxa: number|null; liquidoAcademia: number; repasseArke: number; conta: "academia"|"arkefit"; foraDoProvedor: boolean; confirmadaAntes: boolean }`
  `type Perna = { dono: "academia"|"arkefit"; tipo: string; centavos: number }`
  `centavos(reais: number): number`
  `pernas(c: Cobranca, e: Evento): Perna[]`

- [ ] **Step 1: Escrever os testes (um por linha da tabela de eventos da spec + Review Focus)**

```ts
import { describe, it, expect } from "vitest";
import { pernas, centavos, type Cobranca } from "./razao";

const soma = (p: { centavos: number }[]) => p.reduce((s, x) => s + x.centavos, 0);
const base: Cobranca = { origem: "mensalidades", organizationId: "o1", valor: 150, taxa: 2.99,
  liquidoAcademia: 150, repasseArke: 0, conta: "academia", foraDoProvedor: false, confirmadaAntes: false };

describe("razão", () => {
  it("centavos arredonda uma vez", () => { expect(centavos(0.1 + 0.2)).toBe(30); });
  it("emitida na academia: a receber contra receita", () => {
    expect(pernas(base, "emitida")).toEqual([
      { dono: "academia", tipo: "a_receber", centavos: 15000 },
      { dono: "academia", tipo: "receita_mensalidade", centavos: -15000 },
    ]);
  });
  it("confirmada: saldo líquido + taxa contra a receber", () => {
    const p = pernas(base, "confirmada");
    expect(p).toContainEqual({ dono: "academia", tipo: "saldo_provedor", centavos: 14701 });
    expect(p).toContainEqual({ dono: "academia", tipo: "taxas_provedor", centavos: 299 });
    expect(soma(p)).toBe(0);
  });
  it("taxa nula confirma com taxa 0", () => {
    const p = pernas({ ...base, taxa: null }, "confirmada");
    expect(p.find((x) => x.tipo === "taxas_provedor")).toBeUndefined();
    expect(soma(p)).toBe(0);
  });
  it("taxa que chega depois: taxa_ajuste soma zero", () => {
    const p = pernas(base, "taxa_ajuste");
    expect(p).toEqual([
      { dono: "academia", tipo: "taxas_provedor", centavos: 299 },
      { dono: "academia", tipo: "saldo_provedor", centavos: -299 },
    ]);
  });
  it("dinheiro vai para caixa fora do provedor, sem taxa", () => {
    const p = pernas({ ...base, foraDoProvedor: true }, "confirmada");
    expect(p.map((x) => x.tipo)).toEqual(["caixa_fora_provedor", "a_receber"]);
  });
  it("cancelada antes de confirmar desfaz só a emitida", () => {
    expect(pernas(base, "cancelada")).toEqual(pernas(base, "emitida").map((x) => ({ ...x, centavos: -x.centavos })));
  });
  it("estornada depois de confirmada desfaz as duas", () => {
    const c = { ...base, confirmadaAntes: true };
    const tudo = [...pernas(c, "emitida"), ...pernas(c, "confirmada"), ...pernas(c, "estornada")];
    const porConta = new Map<string, number>();
    tudo.forEach((x) => porConta.set(x.tipo, (porConta.get(x.tipo) ?? 0) + x.centavos));
    expect([...porConta.values()].every((v) => v === 0)).toBe(true);
  });
  it("Método na conta da ArkeFit: dois donos, soma zero", () => {
    const c: Cobranca = { ...base, origem: "pagamentos", conta: "arkefit", valor: 129, taxa: 1.99, liquidoAcademia: 80, repasseArke: 49 };
    const p = pernas(c, "confirmada");
    expect(p).toContainEqual({ dono: "academia", tipo: "saldo_provedor", centavos: 8000 });
    expect(p).toContainEqual({ dono: "arkefit", tipo: "receita_metodo", centavos: -4900 });
    expect(soma(p)).toBe(0);
  });
  it("B2B só lança na confirmada", () => {
    const c: Cobranca = { ...base, origem: "cobrancas_b2b", conta: "arkefit", liquidoAcademia: 0, repasseArke: 0 };
    expect(pernas(c, "emitida")).toEqual([]);
    expect(soma(pernas(c, "confirmada"))).toBe(0);
  });
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/lib/razao.test.ts` → FAIL (módulo não existe).

- [ ] **Step 3: Implementar**

```ts
// Regra das pernas do razão. Espelho exato de razao_lancar() no banco
// (migration 20261509020000). Mudou aqui, muda lá no mesmo PR.
export type Evento = "emitida" | "confirmada" | "estornada" | "cancelada" | "taxa_ajuste";
export type Origem = "mensalidades" | "cobrancas_avulsas" | "pagamentos" | "cobrancas_b2b";
export type Cobranca = {
  origem: Origem; organizationId: string; valor: number; taxa: number | null;
  liquidoAcademia: number; repasseArke: number; conta: "academia" | "arkefit";
  foraDoProvedor: boolean; confirmadaAntes: boolean;
};
export type Perna = { dono: "academia" | "arkefit"; tipo: string; centavos: number };

export const centavos = (reais: number) => Math.round(reais * 100);

const receita = (o: Origem) =>
  o === "cobrancas_avulsas" ? "receita_avulsa" : o === "cobrancas_b2b" ? "receita_b2b" : o === "pagamentos" ? "receita_metodo" : "receita_mensalidade";
const inverter = (p: Perna[]) => p.map((x) => ({ ...x, centavos: -x.centavos }));
const sem0 = (p: Perna[]) => p.filter((x) => x.centavos !== 0);

export function pernas(c: Cobranca, e: Evento): Perna[] {
  const V = centavos(c.valor), T = centavos(c.taxa ?? 0);
  if (e === "cancelada") return c.confirmadaAntes ? pernas(c, "estornada") : inverter(pernas(c, "emitida"));
  if (e === "estornada") return inverter([...pernas(c, "emitida"), ...pernas(c, "confirmada")]);

  if (c.origem === "cobrancas_b2b") {
    if (e === "emitida") return [];
    if (e === "taxa_ajuste") return [{ dono: "arkefit", tipo: "taxas_provedor", centavos: T }, { dono: "arkefit", tipo: "saldo_provedor", centavos: -T }];
    return sem0([{ dono: "arkefit", tipo: "saldo_provedor", centavos: V - T }, { dono: "arkefit", tipo: "taxas_provedor", centavos: T }, { dono: "arkefit", tipo: "receita_b2b", centavos: -V }]);
  }

  if (c.conta === "arkefit") {
    // Split: a ArkeFit fica com o repasse menos a taxa; a academia recebe o líquido na carteira dela.
    const L = centavos(c.liquidoAcademia), R = centavos(c.repasseArke);
    if (e === "emitida") return [];
    if (e === "taxa_ajuste") return [{ dono: "arkefit", tipo: "taxas_provedor", centavos: T }, { dono: "arkefit", tipo: "saldo_provedor", centavos: -T }];
    return sem0([
      { dono: "arkefit", tipo: "saldo_provedor", centavos: R - T },
      { dono: "arkefit", tipo: "taxas_provedor", centavos: T },
      { dono: "arkefit", tipo: c.origem === "pagamentos" ? "receita_metodo" : "repasse_a_receber", centavos: -R },
      { dono: "academia", tipo: "saldo_provedor", centavos: L },
      { dono: "academia", tipo: receita(c.origem === "pagamentos" ? "mensalidades" : c.origem), centavos: -L },
    ]);
  }

  if (e === "emitida") return [{ dono: "academia", tipo: "a_receber", centavos: V }, { dono: "academia", tipo: receita(c.origem), centavos: -V }];
  if (e === "taxa_ajuste") return [{ dono: "academia", tipo: "taxas_provedor", centavos: T }, { dono: "academia", tipo: "saldo_provedor", centavos: -T }];
  if (c.foraDoProvedor) return [{ dono: "academia", tipo: "caixa_fora_provedor", centavos: V }, { dono: "academia", tipo: "a_receber", centavos: -V }];
  return sem0([{ dono: "academia", tipo: "saldo_provedor", centavos: V - T }, { dono: "academia", tipo: "taxas_provedor", centavos: T }, { dono: "academia", tipo: "a_receber", centavos: -V }]);
}
```

Nota: na conta da ArkeFit, a soma é zero só se `L + R = V`. O teste do Método usa 80 + 49 = 129. Adicionar o teste:

```ts
it("split que não fecha (L+R≠V) é recusado", () => {
  const c: Cobranca = { ...base, origem: "pagamentos", conta: "arkefit", valor: 129, taxa: 0, liquidoAcademia: 80, repasseArke: 40 };
  expect(() => pernas(c, "confirmada")).toThrow(/split/);
});
```

e no início do ramo `conta === "arkefit"`: `if (L + R !== V) throw new Error(\`split não fecha: ${L}+${R}≠${V}\`);`

- [ ] **Step 4: Rodar** — `npx vitest run src/lib/razao.test.ts` → PASS.
- [ ] **Step 5: Commit** — `git add src/lib/razao.ts src/lib/razao.test.ts && git commit -m "Razão: regra pura das pernas por evento"`

---

### Task 2: Tabelas, função de lançamento e gatilhos

**Files:**
- Create: `supabase/migrations/20261509020000_razao_pagamentos.sql`
- Modify: `src/lib/rlsSemRegra.guarda.test.ts` (adicionar `razao_falhas`, motivo "só o servidor grava e lê; furo aparece na conciliação")
- Modify: `src/lib/sequencias.guarda.test.ts` só se usar `bigserial` (usar `uuid` e evitar)

**Interfaces:**
- Consumes: a tabela de pernas da Task 1 (mesmos `tipo`).
- Produces: `public.razao_contas`, `public.razao_lancamentos`, `public.razao_falhas`, `public.razao_lancar(p_tabela text, p_id uuid, p_evento text) returns void`, `public.razao_centavos(numeric) returns bigint`.

- [ ] **Step 1: Escrever o teste de banco (roda em transação desfeita)** em `scripts/razao/prova.sql`:

```sql
begin;
-- cria mensalidade de teste na Ponto Alto, confirma, repete o update, estorna
-- e confere: cada transacao_id soma 0; duplicata não lança; saldo final por conta = 0
select set_config('razao.teste','1',true);
-- (os inserts usam um aluno/matrícula existentes da Ponto Alto, lidos por subselect)
...
select transacao_id, sum(valor_centavos) from razao_lancamentos group by 1 having sum(valor_centavos) <> 0; -- espera 0 linhas
update razao_lancamentos set valor_centavos = 0 where true; -- espera erro "razão é imutável"
rollback;
```

O executor completa os inserts lendo uma matrícula real com `select id, aluno_id, organization_id from matriculas where organization_id = (select id from organizations where slug='ponto-alto') limit 1`.

- [ ] **Step 2: Rodar contra produção** — `node sql.mjs scripts/razao/prova.sql` → FAIL (tabelas não existem).

- [ ] **Step 3: Escrever a migration**

```sql
set lock_timeout = '5s';

create table public.razao_contas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete restrict,
  tipo text not null,
  natureza text not null check (natureza in ('ativo','passivo','receita','despesa','patrimonio')),
  recurso text not null check (recurso in ('cliente','proprio')),
  provedor text check (provedor in ('asaas')),
  codigo_cosif text,
  criado_em timestamptz not null default now(),
  unique nulls not distinct (organization_id, tipo, provedor)
);
comment on table public.razao_contas is 'Plano de contas do razão. organization_id nulo = ArkeFit (exceção declarada). Ver spec 2026-12-09-razao-pagamentos.';

create table public.razao_lancamentos (
  id uuid primary key default gen_random_uuid(),
  transacao_id uuid not null,
  conta_id uuid not null references public.razao_contas(id),
  valor_centavos bigint not null check (valor_centavos <> 0),
  competencia date not null,
  liquidado_em timestamptz,
  origem_tabela text not null,
  origem_id uuid not null,
  evento text not null check (evento in ('emitida','confirmada','estornada','cancelada','taxa_ajuste','carga_inicial','ajuste_conciliacao')),
  criado_em timestamptz not null default now(),
  unique (origem_tabela, origem_id, evento, conta_id)
);
create index on public.razao_lancamentos (conta_id, competencia);
create index on public.razao_lancamentos (transacao_id);

create table public.razao_falhas (
  id uuid primary key default gen_random_uuid(),
  origem_tabela text not null, origem_id uuid not null, evento text not null,
  erro text not null, criado_em timestamptz not null default now()
);

alter table public.razao_contas enable row level security;
alter table public.razao_lancamentos enable row level security;
alter table public.razao_falhas enable row level security;
revoke all on public.razao_contas, public.razao_lancamentos, public.razao_falhas from anon, authenticated;

-- Imutável para todos, service_role incluída.
create function public.razao_imutavel() returns trigger language plpgsql as $$
begin raise exception 'razão é imutável: corrija por estorno'; end $$;
create trigger trg_razao_imutavel before update or delete on public.razao_lancamentos
  for each row execute function public.razao_imutavel();

-- Soma zero por transação, conferida no fim da transação.
create function public.razao_soma_zero() returns trigger language plpgsql as $$
begin
  if (select coalesce(sum(valor_centavos),0) from public.razao_lancamentos where transacao_id = new.transacao_id) <> 0 then
    raise exception 'transação % do razão não soma zero', new.transacao_id;
  end if;
  return null;
end $$;
create constraint trigger trg_razao_soma_zero after insert on public.razao_lancamentos
  deferrable initially deferred for each row execute function public.razao_soma_zero();

create function public.razao_centavos(v numeric) returns bigint language sql immutable as $$ select round(coalesce(v,0) * 100)::bigint $$;
```

Depois, `razao_conta(org uuid, tipo text) returns uuid` (cria sob demanda; tabela fixa de natureza/recurso por tipo: `a_receber` ativo/cliente; `saldo_provedor` ativo/cliente para academia e ativo/proprio para ArkeFit; `caixa_fora_provedor` ativo/cliente; `taxas_provedor` despesa; `receita_*` receita; `repasse_a_receber` ativo/proprio), e `razao_lancar(p_tabela, p_id, p_evento)` que:
1. lê a linha da tabela de origem (`execute format('select ... from public.%I where id = $1', p_tabela)` com `p_tabela` validado contra a lista das quatro);
2. monta as pernas **exatamente** como `pernas()` da Task 1 (mesmos ramos, mesma ordem);
3. insere com `on conflict (origem_tabela, origem_id, evento, conta_id) do nothing`, um `transacao_id` novo, `competencia = coalesce(vencimento, current_date)`, `liquidado_em = data_pagamento` na confirmada;
4. envolve tudo em `begin ... exception when others then insert into razao_falhas (...) values (..., sqlstate); end` (sem a mensagem crua, regra `logsSemDadoPessoal`).

Gatilho por tabela:

```sql
create function public.razao_ao_mudar_status() returns trigger language plpgsql security definer set search_path = public as $$
declare ev text;
begin
  if tg_op = 'INSERT' then
    perform public.razao_lancar(tg_table_name, new.id, 'emitida');
    if new.status::text = 'confirmado' then perform public.razao_lancar(tg_table_name, new.id, 'confirmada'); end if;
    return new;
  end if;
  if new.status is not distinct from old.status then
    if old.taxa_gateway is null and new.taxa_gateway is not null and new.status::text = 'confirmado' then
      perform public.razao_lancar(tg_table_name, new.id, 'taxa_ajuste');
    end if;
    return new;
  end if;
  ev := case new.status::text when 'confirmado' then 'confirmada' when 'estornado' then 'estornada' when 'cancelado' then 'cancelada' else null end;
  if ev is not null then perform public.razao_lancar(tg_table_name, new.id, ev); end if;
  return new;
end $$;
-- B2B tem status em texto: conferir os valores reais com select distinct status from cobrancas_b2b antes de aplicar.
create trigger trg_razao after insert or update of status, taxa_gateway on public.mensalidades for each row execute function public.razao_ao_mudar_status();
-- idem cobrancas_avulsas, pagamentos, cobrancas_b2b
revoke execute on function public.razao_ao_mudar_status(), public.razao_lancar(text,uuid,text), public.razao_conta(uuid,text), public.razao_imutavel(), public.razao_soma_zero() from public, anon, authenticated;
```

Correção ao gatilho: `taxa_ajuste` só se a confirmada já lançou com taxa 0 — `razao_lancar` confere que existe lançamento `confirmada` sem perna `taxas_provedor` antes de lançar; senão, nada.

- [ ] **Step 4: Rodar a prova em transação desfeita** — aplicar a migration dentro de `begin; ... rollback;` com o SQL da prova. Esperado: 0 linhas de soma ≠ 0, erro de imutável, duplicata sem efeito, `razao_falhas` vazia.
- [ ] **Step 5: Plantar defeito** — trocar o sinal da perna `taxas_provedor` na função; rodar a prova; esperado: "não soma zero". Desfazer.
- [ ] **Step 6: Commit** — `git add supabase/migrations/20261509020000_razao_pagamentos.sql scripts/razao/prova.sql src/lib/rlsSemRegra.guarda.test.ts && git commit -m "Razão: tabelas, lançamento por gatilho, imutável e soma zero"` (não aplicar em produção ainda).

---

### Task 3: Carga inicial

**Files:**
- Create: `supabase/migrations/20261509030000_razao_carga_inicial.sql`

- [ ] **Step 1: Prova em transação desfeita** — contar cobranças por tabela/status e, depois da carga, `select count(*) from razao_falhas` = 0 e nenhuma transação com soma ≠ 0.
- [ ] **Step 2: Migration**

```sql
set lock_timeout = '5s';
do $$
declare r record;
begin
  for r in
    select 'mensalidades' t, id, status::text s, created_at from public.mensalidades
    union all select 'cobrancas_avulsas', id, status::text, created_at from public.cobrancas_avulsas
    union all select 'pagamentos', id, status::text, created_at from public.pagamentos
    union all select 'cobrancas_b2b', id, status, created_at from public.cobrancas_b2b
    order by created_at
  loop
    perform public.razao_lancar(r.t, r.id, 'emitida');
    if r.s = 'confirmado' then perform public.razao_lancar(r.t, r.id, 'confirmada'); end if;
    if r.s in ('estornado','cancelado') then perform public.razao_lancar(r.t, r.id, case r.s when 'estornado' then 'estornada' else 'cancelada' end); end if;
  end loop;
end $$;
```

(Os lançamentos levam o evento real; a carga é identificada por `criado_em` = data da migration, registrada no `docs/registro/financeiro.md`.)

- [ ] **Step 3: Rodar a prova** → contagens batem, falhas 0.
- [ ] **Step 4: Commit.**

---

### Task 4: Conciliação diária no asaas-reconciliar

**Files:**
- Create: `supabase/functions/asaas-reconciliar/razao.ts` (comparação pura)
- Create: `supabase/functions/asaas-reconciliar/razao.test.ts` (Deno test)
- Modify: `supabase/functions/asaas-reconciliar/index.ts` (chamar após a varredura existente)
- Modify: migration `20261509020000` — tabela `razao_conciliacoes` e `razao_ajustar(p_conta uuid, p_centavos bigint, p_motivo text)` só para `acesso_arkefit('financeiro')`.

**Interfaces:**
- Produces: `compararExtrato(extrato: {paymentId: string|null; tipo: string; centavos: number}[], razao: {origemAsaasId: string; centavos: number}[]): { ok: boolean; diferencas: {paymentId: string|null; motivo: "falta_no_razao"|"falta_no_provedor"|"valor_diverge"|"fora_do_escopo"; provedor: number; razao: number}[] }`

- [ ] **Step 1: Testes**

```ts
import { assertEquals } from "jsr:@std/assert";
import { compararExtrato } from "./razao.ts";
Deno.test("bate: ok", () => {
  assertEquals(compararExtrato([{ paymentId: "p1", tipo: "PAYMENT_RECEIVED", centavos: 14701 }], [{ origemAsaasId: "p1", centavos: 14701 }]).ok, true);
});
Deno.test("transferência é fora do escopo, não diferença", () => {
  const r = compararExtrato([{ paymentId: null, tipo: "TRANSFER", centavos: -10000 }], []);
  assertEquals(r.ok, true); assertEquals(r.diferencas[0].motivo, "fora_do_escopo");
});
Deno.test("valor diverge", () => {
  assertEquals(compararExtrato([{ paymentId: "p1", tipo: "PAYMENT_RECEIVED", centavos: 14701 }], [{ origemAsaasId: "p1", centavos: 15000 }]).diferencas[0].motivo, "valor_diverge");
});
Deno.test("pago no Asaas e ausente no razão", () => {
  assertEquals(compararExtrato([{ paymentId: "p2", tipo: "PAYMENT_RECEIVED", centavos: 100 }], []).diferencas[0].motivo, "falta_no_razao");
});
```

- [ ] **Step 2:** `deno test supabase/functions/asaas-reconciliar/razao.test.ts` → FAIL.
- [ ] **Step 3: Implementar** `compararExtrato` agrupando por `paymentId` (taxa e crédito do mesmo pagamento somam), `ok = diferencas.every(d => d.motivo === "fora_do_escopo")`.
- [ ] **Step 4:** no `index.ts`, para cada `ContaDaVarredura`: `asaasGet("/financialTransactions?startDate=ONTEM&finishDate=ONTEM")` com `listarTodas`, converter para centavos, ler lançamentos `saldo_provedor`+`taxas_provedor` da conta com `liquidado_em` em ontem (join na origem para o `asaas_payment_id`, via `todasAsLinhas`), gravar `razao_conciliacoes`, abrir `tarefas` com dono ArkeFit para cada diferença que não é fora do escopo. Erro: `resumoDoErro(e)`.
- [ ] **Step 5:** `npm run check` e `deno test` → PASS. Sandbox: `npm run sandbox:ciclo` e depois chamar a função no sandbox; esperado: `razao_conciliacoes.situacao = 'ok'`.
- [ ] **Step 6: Commit.**

---

### Task 5: Leitura — extrato da academia e área Financeiro

**Files:**
- Modify: migration `20261509020000` — visão `razao_extrato_academia` (`security_invoker = true`) e regras de leitura: gestão lê contas/lançamentos da própria academia (uma regra por tabela/operação, com `sessao_verificada()` como as outras de dinheiro); ArkeFit lê tudo por `(select acesso_arkefit('financeiro'))`.
- Create: `src/components/admin/ExtratoConciliado.tsx`
- Modify: `src/pages/admin/AdminGestao360.tsx` (abaixo do Balanço)
- Modify: `src/lib/acessosArkefit.ts` (`from:razao_lancamentos`, `from:razao_conciliacoes`, área `financeiro`)
- Create: `src/content/ajuda/extrato-conciliado.md` + entrada em `src/lib/ajuda/catalogo.ts`; `npm run ajuda:indice`
- Modify: `docs/registro/financeiro.md`, `docs/SEGURANCA.md` (razão imutável como controle)

- [ ] **Step 1:** Teste de componente não existe no padrão do repo; a prova é a guarda + tela. Rodar `npx vitest run` antes (verde).
- [ ] **Step 2: Componente**

```tsx
// Extrato conciliado: espelho do razão para a gestão. Só leitura.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { todasAsLinhas } from "@/lib/paginar";
import { reais } from "@/lib/numeros";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ExtratoConciliado({ organizationId }: { organizationId: string }) {
  const q = useQuery({
    queryKey: ["razao-extrato", organizationId],
    queryFn: () => todasAsLinhas((de, ate) =>
      supabase.from("razao_extrato_academia").select("tipo, saldo_centavos, ultima_conciliacao, situacao")
        .eq("organization_id", organizationId).range(de, ate)),
  });
  if (q.error) return <ErroAoCarregar erro={q.error} />;
  if (q.isLoading) return <div role="status">Carregando…</div>;
  const linhas = q.data ?? [];
  const valor = (t: string) => (linhas.find((l) => l.tipo === t)?.saldo_centavos ?? 0) / 100;
  const conc = linhas[0];
  return (
    <Card><CardHeader><CardTitle>Extrato conciliado</CardTitle></CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {linhas.length === 0 ? <p>Ainda sem movimento registrado.</p> : <>
          <p>A receber: {reais(valor("a_receber"))}</p>
          <p>Saldo no Asaas: {reais(valor("saldo_provedor"))}</p>
          <p>Taxas pagas: {reais(valor("taxas_provedor"))}</p>
          <p className={conc?.situacao === "ok" ? "text-success" : "text-warning"}>
            {conc?.ultima_conciliacao ? `Conferido com o Asaas em ${formatarDataBR(conc.ultima_conciliacao)}${conc.situacao === "ok" ? "" : " — há diferença em análise pela ArkeFit"}` : "Primeira conferência com o Asaas ainda não rodou."}
          </p></>}
      </CardContent></Card>
  );
}
```

(Conferir nomes reais de `todasAsLinhas`, `reais`, `ErroAoCarregar` com Grep antes; a assinatura acima segue o uso em `BalancoAcademia.tsx`.)

- [ ] **Step 3:** `npx supabase gen types typescript --project-id lzyxqjibkfblrrjboylp > src/integrations/supabase/types.ts` (depois de aplicar as migrations), `npm run check`, `npx vitest run` → verde (guardas `colunasConsultas`, `acessosArkefit`, `estadoVazio`, `numeros`).
- [ ] **Step 4: Commit.**

---

### Task 6: Autorização, aplicação e prova completa

- [ ] **Step 1:** Mostrar ao responsável a prévia das três migrations num pedido só (regra "autorizações no final").
- [ ] **Step 2:** Aplicar com `mcp__supabase__apply_migration` na ordem; `ARKE_CHAVES=chaves.txt node scripts/migracao/historico.mjs`; tipos gerados.
- [ ] **Step 3:** Prova em camadas: banco (prova.sql), sandbox (`sandbox:ciclo`, `sandbox:conta-academia` + conciliação ok), tela na Ponto Alto no computador e no celular (Playwright), defeito plantado.
- [ ] **Step 4:** Registro em `docs/registro/financeiro.md` com "Conferido" e números; PR; merge só com os três jobs verdes.
