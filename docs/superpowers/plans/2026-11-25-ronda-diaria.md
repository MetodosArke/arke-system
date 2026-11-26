# Ronda Diária Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A academia abre o painel e trabalha, numa tela só, a lista do dia de quem contatar (interessados, renovação, cobrança, faltosos, risco, pós-venda, aniversários, retornos), registrando cada contato.

**Architecture:** Uma rotina de madrugada grava a "foto do dia" em `ronda_itens`; um gatilho acrescenta o lead novo durante o dia. O contato grava só pela RPC `registrar_contato_ronda`, que marca o item e fecha a tarefa ligada. A tela `/admin/ronda` lê os itens pelo RLS (gestor e recepção: tudo; professor: os dele e os gerais). As regras de data e texto ficam puras em `src/lib/rondaDiaria.ts`.

**Tech Stack:** Postgres (Supabase, RLS, pg_cron, plpgsql), React + TypeScript (Vite, react-query, shadcn/ui, Lucide), vitest.

**Spec:** `docs/superpowers/specs/2026-11-25-ronda-diaria-design.md`

## Global Constraints

- Toda tabela tem `organization_id` e RLS desde o primeiro script; **uma regra por tabela e operação**.
- Migration segue a numeração do repositório (próximas: `20261466010000`, `20261467010000`, `20261468010000`, `20261469010000`) e começa com `set lock_timeout = '5s';`.
- Função `security definer` que recebe id de aluno ou academia confere quem chama. Função de gatilho nasce sem EXECUTE para o PUBLIC.
- `on conflict` sobre índice parcial repete o predicado.
- plpgsql novo roda em transação desfeita antes de entrar.
- Rotina do pg_cron nasce só por migration; depois, `node scripts/migracao/rotinas.mjs --escrever`. O pg_cron agenda em GMT; `current_date` já é Brasília.
- Datas no app: `hojeBrasilia`, `dataBrasilia`, `formatarDataBR` (`src/lib/dataBrasilia.ts`); nunca `toISOString().slice(0, 10)`.
- Erro de consulta mostra `<ErroAoCarregar>`; carregando com `role="status"`; botão só de ícone com `aria-label`; cor de texto só por token.
- Página nova entra por `paginaPreguicosa`. Mil linhas: `todasAsLinhas`.
- Mutação recebe os dados no `mutate`. Chave do react-query nunca serve a duas consultas.
- Erro de edge/RPC: a recusa nossa sai por `raise exception ... using errcode = 'P0001'`.
- A recepção nunca recebe dado de saúde (`tarefa_de_saude()`).
- `types.ts` é gerado: `npx supabase gen types typescript --project-id lzyxqjibkfblrrjboylp > src/integrations/supabase/types.ts` depois de cada migration aplicada (sem acesso ao banco, acrescentar à mão o mesmo formato e marcar no PR).
- Migration em produção só com autorização explícita do responsável.

## Correção da especificação (achada ao ler o código)

A fila de tarefas que a academia trabalha é **Atendimento (Fila)** (`/admin`, `AdminDashboard.tsx`), e não a tela **Retenção** (`/admin/retencao`), que é um relatório de fases e risco. O plano fica assim, e a especificação é ajustada na Task 10:
- **Ronda Diária** entra como item novo do menu, logo abaixo de Atendimento (Fila).
- A fila continua com todos os tipos de tarefa. As tarefas de cobrança, inércia e engajamento baixo aparecem também na Ronda; **são as mesmas linhas**: fechar num lugar fecha no outro.
- Retenção continua como relatório.

## Review Focus

1. **Telefone em formato estranho** (com DDD 0, com +55, com 8 dígitos, vazio): o link do WhatsApp sai com `55` + DDD + número, ou o botão fica desligado. → Task 1.
2. **Pós-venda e aniversário em 29/02 e no fim do mês** (matrícula em 31/01, nascido em 29/02): o marco cai no dia certo e não quebra. → Task 1 e Task 4.
3. **Rotina rodando duas vezes no mesmo dia, ou o gatilho do lead depois da rotina:** nenhum item duplicado. → Task 4.
4. **Contato registrado por quem não pode** (professor em item geral de outra pessoa, membro de outra academia, dia anterior): recusado no banco. → Task 5.
5. **Aluno do Método** com tarefa de inércia do mentor: não aparece na Ronda da academia. → Task 4.

---

## File Structure

| Arquivo | Responsabilidade |
|---|---|
| `src/lib/rondaDiaria.ts` | Regras puras: fases e grupos, marcos, próximo ciclo, script, link do WhatsApp |
| `src/lib/rondaDiaria.test.ts` | Testes das regras puras |
| `supabase/migrations/20261466010000_professor_referencia.sql` | Coluna, RPC de troca em lote, preenchimento pelo treino publicado |
| `supabase/migrations/20261467010000_ronda_tabelas.sql` | `ronda_itens`, `ronda_contatos`, `ronda_scripts`, RLS, scripts padrão |
| `supabase/migrations/20261468010000_ronda_geracao.sql` | `gerar_ronda_do_dia`, gatilho do lead novo, cron, limpeza |
| `supabase/migrations/20261469010000_ronda_contato.sql` | RPC `registrar_contato_ronda` |
| `src/lib/rondaSemSaude.guarda.test.ts` | Guarda: a geração não usa tarefa de saúde |
| `src/pages/admin/AdminRonda.tsx` | A página: estado, consultas, três colunas |
| `src/components/admin/ronda/ColunaFases.tsx` | Coluna 1 |
| `src/components/admin/ronda/ColunaPessoas.tsx` | Coluna 2 |
| `src/components/admin/ronda/FichaRonda.tsx` | Coluna 3: ficha, registro, histórico, WhatsApp, indicação |
| `src/components/admin/ronda/ScriptsRonda.tsx` | Aba de edição dos scripts |
| `src/components/admin/ProfessorReferencia.tsx` | Seletor do professor de referência (ficha e lote) |
| `src/content/ajuda/painel-ronda-diaria.md` | Artigo da Central |
| Modificar: `src/App.tsx`, `src/lib/menuPainel.ts`, `src/lib/acessoPainel.ts`, `src/lib/modoEssencial.ts`, `src/lib/ajuda/catalogo.ts`, `src/integrations/supabase/types.ts`, `scripts/migracao/02-depois-da-restauracao.sql`, `CLAUDE.md`, `docs/registro/comercial.md`, a especificação |

---

### Task 1: Regras puras da Ronda

**Files:**
- Create: `src/lib/rondaDiaria.ts`
- Test: `src/lib/rondaDiaria.test.ts`

**Interfaces:**
- Produces:
  - `type FaseRonda = "lead_novo" | "experimental_amanha" | "visitou_nao_fechou" | "indicacao" | "renovacao" | "mensalidade_atrasada" | "ex_aluno" | "faltoso" | "risco" | "pos_venda" | "aniversario" | "retorno"`
  - `const FASES_RONDA: readonly FaseRonda[]` (a mesma lista e ordem do `check` no banco)
  - `const GRUPOS_RONDA: { titulo: string; fases: FaseRonda[] }[]`
  - `const ROTULO_FASE: Record<FaseRonda, string>`
  - `const MARCOS_POS_VENDA = [7, 30, 60, 90]`, `const MARCOS_EX_ALUNO = [30, 90, 180]`
  - `diasEntre(de: string, ate: string): number` (datas `YYYY-MM-DD`)
  - `proximoCiclo(dataInicio: string, periodicidade: "mensal" | "trimestral" | "semestral" | "anual", hoje: string): string`
  - `type CanalRonda = "ligacao" | "whatsapp" | "email" | "pessoal"`; `type ResultadoRonda = "registro" | "objecao" | "agendado"`
  - `montarScript(texto: string, campos: { nome: string; academia: string }): string`
  - `telefoneWhatsApp(telefone: string | null | undefined): string | null`
  - `linkWhatsApp(telefone: string | null | undefined, texto: string): string | null`

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/rondaDiaria.test.ts
import { describe, expect, it } from "vitest";
import { FASES_RONDA, GRUPOS_RONDA, diasEntre, linkWhatsApp, montarScript, proximoCiclo, telefoneWhatsApp } from "./rondaDiaria";

describe("Ronda Diária: regras puras", () => {
  it("todas as fases estão em exatamente um grupo", () => {
    const nosGrupos = GRUPOS_RONDA.flatMap((g) => g.fases);
    expect([...nosGrupos].sort()).toEqual([...FASES_RONDA].sort());
    expect(new Set(nosGrupos).size).toBe(nosGrupos.length);
  });

  it("conta dias entre datas puras, atravessando fim de mês e ano bissexto", () => {
    expect(diasEntre("2026-01-31", "2026-03-02")).toBe(30);
    expect(diasEntre("2028-02-28", "2028-03-01")).toBe(2);
    expect(diasEntre("2026-11-25", "2026-11-25")).toBe(0);
  });

  it("acha o próximo ciclo do plano a partir do início, no fim do mês sem pular", () => {
    expect(proximoCiclo("2026-01-31", "trimestral", "2026-11-25")).toBe("2027-01-31");
    expect(proximoCiclo("2026-08-31", "trimestral", "2026-11-25")).toBe("2026-11-30");
    expect(proximoCiclo("2025-12-01", "anual", "2026-11-25")).toBe("2026-12-01");
    expect(proximoCiclo("2026-11-25", "semestral", "2026-11-25")).toBe("2027-05-25");
  });

  it("monta o script com o nome, o primeiro nome e a academia", () => {
    expect(montarScript("Oi {primeiro_nome}, aqui é da {academia}. {nome}", { nome: "Maria Souza", academia: "Ponto Alto" })).toBe(
      "Oi Maria, aqui é da Ponto Alto. Maria Souza",
    );
  });

  it("normaliza o telefone para o WhatsApp, ou recusa", () => {
    expect(telefoneWhatsApp("(11) 95948-0824")).toBe("5511959480824");
    expect(telefoneWhatsApp("+55 11 95948-0824")).toBe("5511959480824");
    expect(telefoneWhatsApp("011 3456-7890")).toBe("551134567890");
    expect(telefoneWhatsApp("3456-7890")).toBeNull();
    expect(telefoneWhatsApp("")).toBeNull();
    expect(telefoneWhatsApp(null)).toBeNull();
  });

  it("o link do WhatsApp leva o número e o texto codificado", () => {
    expect(linkWhatsApp("11959480824", "Oi & tudo bem?")).toBe("https://wa.me/5511959480824?text=Oi%20%26%20tudo%20bem%3F");
    expect(linkWhatsApp(null, "Oi")).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/rondaDiaria.test.ts`
Expected: FAIL with "Failed to resolve import ./rondaDiaria"

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/rondaDiaria.ts
/**
 * Ronda Diária (25/11/2026): as regras puras da lista do dia da academia.
 * A geração dos itens mora no banco (`gerar_ronda_do_dia`); aqui ficam os
 * nomes das fases, as contas de data que a tela mostra e o texto do contato.
 * A lista de fases é a mesma do `check` de `ronda_itens.fase`.
 */

export const FASES_RONDA = [
  "lead_novo",
  "experimental_amanha",
  "visitou_nao_fechou",
  "indicacao",
  "renovacao",
  "mensalidade_atrasada",
  "ex_aluno",
  "faltoso",
  "risco",
  "pos_venda",
  "aniversario",
  "retorno",
] as const;
export type FaseRonda = (typeof FASES_RONDA)[number];

export const GRUPOS_RONDA: { titulo: string; fases: FaseRonda[] }[] = [
  { titulo: "Interessados", fases: ["lead_novo", "experimental_amanha", "visitou_nao_fechou", "indicacao"] },
  { titulo: "Vendas e renovação", fases: ["renovacao", "mensalidade_atrasada", "ex_aluno"] },
  { titulo: "Fidelização", fases: ["faltoso", "risco", "pos_venda", "aniversario"] },
  { titulo: "Retornos", fases: ["retorno"] },
];

export const ROTULO_FASE: Record<FaseRonda, string> = {
  lead_novo: "Leads novos",
  experimental_amanha: "Aula experimental amanhã",
  visitou_nao_fechou: "Visitou e não fechou",
  indicacao: "Indicações",
  renovacao: "Renovação",
  mensalidade_atrasada: "Mensalidade atrasada",
  ex_aluno: "Ex-alunos",
  faltoso: "Faltosos",
  risco: "Grupo de risco",
  pos_venda: "Pós-venda",
  aniversario: "Aniversariantes",
  retorno: "Retornos de hoje",
};

export const MARCOS_POS_VENDA = [7, 30, 60, 90] as const;
export const MARCOS_EX_ALUNO = [30, 90, 180] as const;

export type CanalRonda = "ligacao" | "whatsapp" | "email" | "pessoal";
export type ResultadoRonda = "registro" | "objecao" | "agendado";

export const ROTULO_CANAL: Record<CanalRonda, string> = { ligacao: "Ligação", whatsapp: "WhatsApp", email: "E-mail", pessoal: "Pessoalmente" };
export const ROTULO_RESULTADO: Record<ResultadoRonda, string> = { registro: "Só registro", objecao: "Objeção", agendado: "Agendar retorno" };

const MS_DIA = 86_400_000;
const utc = (d: string) => {
  const [a, m, dia] = d.split("-").map(Number);
  return Date.UTC(a, m - 1, dia);
};

/** Dias entre duas datas puras (`YYYY-MM-DD`), sem fuso. */
export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / MS_DIA);
}

const MESES: Record<"mensal" | "trimestral" | "semestral" | "anual", number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 };

/** Soma meses a uma data pura; no dia que não existe, cai no último dia do mês. */
function somarMeses(d: string, meses: number): string {
  const [a, m, dia] = d.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return alvo.toISOString().slice(0, 10); // data pura calculada em UTC, sem fuso: é a exceção segura
}

/** O próximo ciclo do plano depois de hoje (hoje mesmo não conta: o ciclo de hoje já cobrou). */
export function proximoCiclo(dataInicio: string, periodicidade: keyof typeof MESES, hoje: string): string {
  const passo = MESES[periodicidade];
  for (let n = 1; n < 1200; n++) {
    const ciclo = somarMeses(dataInicio, n * passo);
    if (ciclo > hoje) return ciclo;
  }
  return somarMeses(dataInicio, passo);
}

export function montarScript(texto: string, campos: { nome: string; academia: string }): string {
  const primeiro = campos.nome.trim().split(/\s+/)[0] ?? "";
  return texto.replaceAll("{primeiro_nome}", primeiro).replaceAll("{nome}", campos.nome.trim()).replaceAll("{academia}", campos.academia);
}

/** Só dígitos, com 55 e DDD; sem DDD (8 ou 9 dígitos) não dá para chamar. */
export function telefoneWhatsApp(telefone: string | null | undefined): string | null {
  let d = (telefone ?? "").replace(/\D/g, "");
  if (d.startsWith("55") && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.startsWith("0")) d = d.replace(/^0+/, "");
  if (d.length !== 10 && d.length !== 11) return null;
  return `55${d}`;
}

export function linkWhatsApp(telefone: string | null | undefined, texto: string): string | null {
  const numero = telefoneWhatsApp(telefone);
  return numero ? `https://wa.me/${numero}?text=${encodeURIComponent(texto)}` : null;
}
```

Nota: o guarda `dataBrasilia.guarda` acusa `toISOString().slice(0, 10)`. Se acusar aqui, troque a última linha de `somarMeses` por:

```ts
  const p = (n: number) => String(n).padStart(2, "0");
  return `${alvo.getUTCFullYear()}-${p(alvo.getUTCMonth() + 1)}-${p(alvo.getUTCDate())}`;
```

(e use essa forma de saída desde o início, tirando o comentário da exceção).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/rondaDiaria.test.ts src/lib/dataBrasilia.guarda.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/rondaDiaria.ts src/lib/rondaDiaria.test.ts
git commit -m "Ronda Diária: as regras puras (fases, ciclo, script, WhatsApp)"
```

---

### Task 2: Professor de referência

**Files:**
- Create: `supabase/migrations/20261466010000_professor_referencia.sql`
- Create: `src/components/admin/ProfessorReferencia.tsx`
- Modify: a ficha do aluno no painel (o componente que mostra os dados de cadastro; localize com `grep -rln "situacao_academia" src/components/admin | head`) e `src/pages/admin/AdminAlunos.tsx` (ação em lote)
- Modify: `src/integrations/supabase/types.ts`

**Interfaces:**
- Produces:
  - coluna `alunos.professor_referencia_id uuid null`
  - RPC `definir_professor_referencia(_organization_id uuid, _aluno_ids uuid[], _professor_id uuid) returns integer` (quantos mudaram; `_professor_id` nulo limpa)
  - componente `<ProfessorReferencia organizationId alunoIds valorAtual aoMudar />`

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20261466010000_professor_referencia.sql
set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): o professor de referência de cada aluno, que
-- recebe na Ronda os faltosos, o risco, o pós-venda e os aniversários dele.
-- Sem professor, o item vai para a Ronda geral (gestor e recepção).

alter table public.alunos
  add column professor_referencia_id uuid references auth.users(id) on delete set null;

create index alunos_professor_referencia_idx on public.alunos (organization_id, professor_referencia_id)
  where professor_referencia_id is not null;

comment on column public.alunos.professor_referencia_id is
  'Professor de referência (Ronda Diária). Troca só por definir_professor_referencia(); o treino publicado preenche quando está vazio.';

-- A troca: gestor ou recepção da academia, um aluno ou vários. O professor
-- tem de ser professor ativo da mesma academia. Vai à auditoria só com ids.
create or replace function public.definir_professor_referencia(_organization_id uuid, _aluno_ids uuid[], _professor_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  mudaram integer;
begin
  if not exists (
    select 1 from public.organization_members
    where user_id = auth.uid() and organization_id = _organization_id
      and status = 'active' and role in ('gestor', 'recepcao')
  ) then
    raise exception 'Só a gestão e a recepção definem o professor de referência.' using errcode = 'P0001';
  end if;
  if _professor_id is not null and not exists (
    select 1 from public.organization_members
    where user_id = _professor_id and organization_id = _organization_id
      and status = 'active' and role = 'professor'
  ) then
    raise exception 'Escolha um professor ativo desta academia.' using errcode = 'P0001';
  end if;

  update public.alunos
     set professor_referencia_id = _professor_id
   where organization_id = _organization_id
     and id = any(_aluno_ids)
     and professor_referencia_id is distinct from _professor_id;
  get diagnostics mudaram = row_count;

  if mudaram > 0 then
    insert into public.auditoria_acoes_sensiveis (ator_user_id, acao, entidade, entidade_id, detalhes)
    values (auth.uid(), 'professor_referencia', 'organization', _organization_id,
            jsonb_build_object('professor_id', _professor_id, 'alunos', mudaram));
  end if;
  return mudaram;
end;
$$;

revoke all on function public.definir_professor_referencia(uuid, uuid[], uuid) from public, anon;
grant execute on function public.definir_professor_referencia(uuid, uuid[], uuid) to authenticated;

-- O treino publicado preenche o professor quando o aluno ainda não tem, e só
-- se quem publicou é professor ativo da academia. Troca manual nunca é desfeita.
create or replace function public.trg_professor_pelo_treino()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.publicado_por is not null and new.status = 'publicado' then
    update public.alunos a
       set professor_referencia_id = new.publicado_por
     where a.id = new.aluno_id
       and a.professor_referencia_id is null
       and exists (
         select 1 from public.organization_members m
         where m.user_id = new.publicado_por and m.organization_id = a.organization_id
           and m.status = 'active' and m.role = 'professor'
       );
  end if;
  return new;
end;
$$;

revoke all on function public.trg_professor_pelo_treino() from public, anon, authenticated;

create trigger trg_professor_pelo_treino
  after insert or update of status, publicado_por on public.treinos
  for each row execute function public.trg_professor_pelo_treino();
```

Antes de escrever o gatilho, confira o valor do status publicado: `grep -rho "treinos[^;]*status[^;]*'publicad[a-z]*'" supabase/migrations/*.sql | head -3`. Se for outro (por exemplo `ativo`), troque `'publicado'` no gatilho.

Confira também as colunas de `auditoria_acoes_sensiveis` que aceitam nulo: `grep -n "create table public.auditoria_acoes_sensiveis" -A15 supabase/migrations/*.sql`. Se `ator_email` for obrigatório, acrescente `(select email from auth.users where id = auth.uid())`.

- [ ] **Step 2: Prove it in a rolled-back transaction**

Run (MCP `execute_sql` no projeto `lzyxqjibkfblrrjboylp`), com o arquivo inteiro colado no lugar de `<MIGRATION>`:

```sql
begin;
<MIGRATION>
-- gestor da Ponto Alto chama; um professor dela vira referência de 2 alunos
select set_config('request.jwt.claims', json_build_object('sub', (select user_id from organization_members m join organizations o on o.id = m.organization_id where o.name ilike 'Ponto Alto%' and m.role = 'gestor' and m.status = 'active' limit 1), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.definir_professor_referencia(
  (select id from organizations where name ilike 'Ponto Alto%' limit 1),
  (select array_agg(id) from (select id from alunos where organization_id = (select id from organizations where name ilike 'Ponto Alto%' limit 1) limit 2) s),
  (select user_id from organization_members m join organizations o on o.id = m.organization_id where o.name ilike 'Ponto Alto%' and m.role = 'professor' and m.status = 'active' limit 1)
) as mudaram;
rollback;
```

Expected: `mudaram = 2`. Repita com o `sub` de um professor: deve dar `P0001` "Só a gestão e a recepção".

- [ ] **Step 3: Write the selector component**

```tsx
// src/components/admin/ProfessorReferencia.tsx
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { perfisDosUsuarios } from "@/lib/perfis";

const SEM = "sem-professor";

/** O professor de referência de um aluno (ficha) ou de vários (lote). Gestão e recepção. */
export function ProfessorReferencia({
  organizationId,
  alunoIds,
  valorAtual,
  aoMudar,
}: {
  organizationId: string;
  alunoIds: string[];
  valorAtual: string | null;
  aoMudar?: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const professores = useQuery({
    queryKey: ["professores-da-academia", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organization_members")
        .select("user_id")
        .eq("organization_id", organizationId)
        .eq("role", "professor")
        .eq("status", "active");
      if (error) throw error;
      const perfis = await perfisDosUsuarios((data ?? []).map((m) => m.user_id));
      return (data ?? []).map((m) => ({ id: m.user_id, nome: perfis.get(m.user_id)?.full_name ?? "Professor" }));
    },
  });
  const definir = useMutation({
    mutationFn: async (professorId: string | null) => {
      const { error } = await supabase.rpc("definir_professor_referencia", {
        _organization_id: organizationId,
        _aluno_ids: alunoIds,
        _professor_id: professorId,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível salvar o professor.");
    },
    onSuccess: () => {
      toast({ title: "Professor de referência salvo" });
      void queryClient.invalidateQueries({ queryKey: ["ronda"] });
      aoMudar?.();
    },
    onError: (e: Error) => toast({ title: "Não salvou", description: e.message, variant: "destructive" }),
  });

  return (
    <Select value={valorAtual ?? SEM} onValueChange={(v) => definir.mutate(v === SEM ? null : v)} disabled={definir.isPending || professores.isLoading}>
      <SelectTrigger aria-label="Professor de referência">
        <SelectValue placeholder="Professor de referência" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={SEM}>Sem professor (Ronda geral)</SelectItem>
        {(professores.data ?? []).map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
```

Confira o caminho de `perfisDosUsuarios`: `grep -rn "export async function perfisDosUsuarios" src`. Use o caminho real.

- [ ] **Step 4: Put it in the student's record and in the bulk action**

Na ficha do aluno do painel (o componente de cadastro achado no grep acima), ao lado da situação, para gestão e recepção (`cuidaDoDinheiro(contexto)` de `src/lib/acessoPainel.ts`):

```tsx
<div className="space-y-1">
  <p className="text-xs text-muted-foreground">Professor de referência</p>
  <ProfessorReferencia organizationId={aluno.organization_id} alunoIds={[aluno.id]} valorAtual={aluno.professor_referencia_id} aoMudar={() => void refetch()} />
</div>
```

Acrescente `professor_referencia_id` ao `select` que carrega o aluno nessa ficha. Em `AdminAlunos.tsx`, se já houver seleção múltipla, acrescente "Definir professor" que abre um `Dialog` com `<ProfessorReferencia organizationId={orgId} alunoIds={selecionados} valorAtual={null} />`. Se não houver seleção múltipla, deixe só a ficha e anote no registro (lote fica para depois).

- [ ] **Step 5: Update types and run the column guard**

Acrescente em `types.ts`, em `alunos` (Row, Insert, Update), `professor_referencia_id: string | null` (Insert/Update com `?`), e a função `definir_professor_referencia` em `Functions` com `Args: { _organization_id: string; _aluno_ids: string[]; _professor_id: string | null }; Returns: number`.

Run: `npx vitest run src/lib/colunasConsultas.guarda.test.ts && npx tsc --noEmit -p tsconfig.app.json`
Expected: PASS, sem erro de tipo.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261466010000_professor_referencia.sql src/components/admin/ProfessorReferencia.tsx src/integrations/supabase/types.ts src/pages/admin/AdminAlunos.tsx src/components/admin
git commit -m "Ronda Diária: o professor de referência do aluno"
```

---

### Task 3: As tabelas da Ronda

**Files:**
- Create: `supabase/migrations/20261467010000_ronda_tabelas.sql`
- Modify: `src/integrations/supabase/types.ts`

**Interfaces:**
- Consumes: `FASES_RONDA` (Task 1) — o `check` tem a mesma lista.
- Produces: tabelas `ronda_itens`, `ronda_contatos`, `ronda_scripts`; função `pode_ver_item_ronda(_organization_id uuid, _responsavel_id uuid) returns boolean`.

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20261467010000_ronda_tabelas.sql
set lock_timeout = '5s';

-- Ronda Diária (25/11/2026, docs/superpowers/specs/2026-11-25-ronda-diaria-design.md):
-- a foto do dia (itens), os contatos registrados e os textos por fase.

create table public.ronda_itens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  data date not null,
  fase text not null check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                                     'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                                     'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno')),
  aluno_id uuid references public.alunos(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  tarefa_id uuid references public.tarefas(id) on delete set null,
  responsavel_id uuid references auth.users(id) on delete set null,
  motivo text not null,
  feito_em timestamptz,
  feito_por uuid references auth.users(id) on delete set null,
  contato_id uuid,
  created_at timestamptz not null default now(),
  check ((aluno_id is null) <> (lead_id is null))
);

create unique index ronda_itens_aluno_unico on public.ronda_itens (organization_id, data, fase, aluno_id) where aluno_id is not null;
create unique index ronda_itens_lead_unico on public.ronda_itens (organization_id, data, fase, lead_id) where lead_id is not null;
create index ronda_itens_dia_idx on public.ronda_itens (organization_id, data);

create table public.ronda_contatos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  item_id uuid references public.ronda_itens(id) on delete set null,
  canal text not null check (canal in ('ligacao', 'whatsapp', 'email', 'pessoal')),
  resultado text not null check (resultado in ('registro', 'objecao', 'agendado')),
  objecao text,
  agendado_para timestamptz,
  comentario text not null check (length(btrim(comentario)) > 0),
  criado_por uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check ((aluno_id is null) <> (lead_id is null)),
  check (resultado <> 'objecao' or length(btrim(coalesce(objecao, ''))) > 0),
  check (resultado <> 'agendado' or agendado_para is not null)
);

create index ronda_contatos_aluno_idx on public.ronda_contatos (aluno_id, created_at desc) where aluno_id is not null;
create index ronda_contatos_lead_idx on public.ronda_contatos (lead_id, created_at desc) where lead_id is not null;
create index ronda_contatos_retorno_idx on public.ronda_contatos (organization_id, agendado_para) where resultado = 'agendado';

alter table public.ronda_itens add constraint ronda_itens_contato_fk foreign key (contato_id) references public.ronda_contatos(id) on delete set null;

create table public.ronda_scripts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  fase text not null check (fase in ('lead_novo', 'experimental_amanha', 'visitou_nao_fechou', 'indicacao',
                                     'renovacao', 'mensalidade_atrasada', 'ex_aluno',
                                     'faltoso', 'risco', 'pos_venda', 'aniversario', 'retorno')),
  texto text not null check (length(btrim(texto)) > 0),
  updated_at timestamptz not null default now()
);

create unique index ronda_scripts_academia_unico on public.ronda_scripts (organization_id, fase) where organization_id is not null;
create unique index ronda_scripts_padrao_unico on public.ronda_scripts (fase) where organization_id is null;

comment on table public.ronda_scripts is
  'Textos da Ronda por fase. organization_id nulo é o padrão da ArkeFit; o da academia vence. Exceção declarada: a linha padrão não tem academia.';

-- Quem vê um item: gestor e recepção, a academia inteira; professor, os
-- dele e os gerais. A tarefa de saúde nunca vira item (gerar_ronda_do_dia).
create or replace function public.pode_ver_item_ronda(_organization_id uuid, _responsavel_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.user_id = auth.uid() and m.organization_id = _organization_id and m.status = 'active'
      and (m.role in ('gestor', 'recepcao')
           or (m.role = 'professor' and (_responsavel_id is null or _responsavel_id = auth.uid())))
  )
$$;

revoke all on function public.pode_ver_item_ronda(uuid, uuid) from public, anon;
grant execute on function public.pode_ver_item_ronda(uuid, uuid) to authenticated;

alter table public.ronda_itens enable row level security;
alter table public.ronda_contatos enable row level security;
alter table public.ronda_scripts enable row level security;

revoke all on public.ronda_itens, public.ronda_contatos, public.ronda_scripts from anon, authenticated;
grant select on public.ronda_itens, public.ronda_contatos to authenticated;
grant select, insert, update on public.ronda_scripts to authenticated;
grant all on public.ronda_itens, public.ronda_contatos, public.ronda_scripts to service_role;

create policy "leitura" on public.ronda_itens for select to authenticated
  using (public.pode_ver_item_ronda(organization_id, responsavel_id));

create policy "leitura" on public.ronda_contatos for select to authenticated
  using ((select public.is_org_staff(auth.uid(), organization_id)));

create policy "leitura" on public.ronda_scripts for select to authenticated
  using (organization_id is null or (select public.is_org_staff(auth.uid(), organization_id)));

create policy "inclusao" on public.ronda_scripts for insert to authenticated
  with check (organization_id is not null and (select public.has_role(auth.uid(), 'gestor')) and (select public.is_org_staff(auth.uid(), organization_id)));

create policy "alteracao" on public.ronda_scripts for update to authenticated
  using (organization_id is not null and (select public.has_role(auth.uid(), 'gestor')) and (select public.is_org_staff(auth.uid(), organization_id)))
  with check (organization_id is not null and (select public.has_role(auth.uid(), 'gestor')) and (select public.is_org_staff(auth.uid(), organization_id)));

insert into public.ronda_scripts (organization_id, fase, texto) values
  (null, 'lead_novo', 'Oi, {primeiro_nome}! Aqui é da {academia}. Vi que você se interessou pela academia. Posso te ajudar a escolher o melhor horário para conhecer?'),
  (null, 'experimental_amanha', 'Oi, {primeiro_nome}! Passando para confirmar sua aula experimental amanhã na {academia}. Está tudo certo?'),
  (null, 'visitou_nao_fechou', 'Oi, {primeiro_nome}! Obrigado por conhecer a {academia} ontem. O que achou? Ficou alguma dúvida para começar?'),
  (null, 'indicacao', 'Oi, {primeiro_nome}! Aqui é da {academia}. Um amigo seu indicou a gente. Que tal vir conhecer?'),
  (null, 'renovacao', 'Oi, {primeiro_nome}! Seu plano na {academia} renova nos próximos dias. Como está sendo seguir seu plano até aqui?'),
  (null, 'mensalidade_atrasada', 'Oi, {primeiro_nome}! Aqui é da {academia}. Notamos uma mensalidade em aberto. Posso te ajudar a regularizar?'),
  (null, 'ex_aluno', 'Oi, {primeiro_nome}! Sentimos sua falta na {academia}. Temos novidades e adoraríamos te ver de volta. Podemos conversar?'),
  (null, 'faltoso', 'Oi, {primeiro_nome}! Sentimos sua falta nos treinos. Está tudo bem? Posso te ajudar a encaixar os treinos na rotina?'),
  (null, 'risco', 'Oi, {primeiro_nome}! Como está sendo seguir seu plano? Quero entender como posso te ajudar a manter o ritmo.'),
  (null, 'pos_venda', 'Oi, {primeiro_nome}! Como estão seus primeiros tempos na {academia}? Quero saber como está sendo e se precisa de algo.'),
  (null, 'aniversario', 'Feliz aniversário, {primeiro_nome}! Toda a equipe da {academia} te deseja um ótimo dia.'),
  (null, 'retorno', 'Oi, {primeiro_nome}! Como combinado, estou retornando o contato. Podemos conversar agora?');
```

Antes de aplicar, confira se `has_role(uuid, app_role)` aceita o texto `'gestor'` sem cast: `grep -rn "has_role(auth.uid(), 'gestor')" supabase/migrations/*.sql | head -2`. Se o repositório usa `'gestor'::app_role`, use igual. Se o papel de gestor é por academia (`organization_members.role`), troque as três condições de escrita em `ronda_scripts` por `exists (select 1 from public.organization_members m where m.user_id = auth.uid() and m.organization_id = ronda_scripts.organization_id and m.status = 'active' and m.role = 'gestor')`.

- [ ] **Step 2: Prove it in a rolled-back transaction**

```sql
begin;
<MIGRATION>
select count(*) as scripts_padrao from public.ronda_scripts where organization_id is null;  -- 12
-- comentário vazio e objeção sem texto são recusados
insert into public.ronda_contatos (organization_id, aluno_id, canal, resultado, comentario, criado_por)
select a.organization_id, a.id, 'ligacao', 'objecao', 'ok', (select id from auth.users limit 1) from public.alunos a limit 1;
rollback;
```

Expected: `scripts_padrao = 12`; o insert falha com violação de `check`.

- [ ] **Step 3: Update types and run the RLS guards**

Acrescente as três tabelas e `pode_ver_item_ronda` em `types.ts` (mesmo formato das tabelas vizinhas, com `Relationships`).

Run: `npx vitest run src/lib/migrations.guarda.test.ts src/lib/rlsSemRegra.guarda.test.ts src/lib/sequencias.guarda.test.ts`
Expected: PASS. Se `rlsSemRegra` reclamar de inclusão sem regra em `ronda_itens`/`ronda_contatos`, é o desenho (só o servidor e a RPC gravam): acrescente as duas à lista do guarda com o motivo "grava só a rotina e a RPC da Ronda".

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20261467010000_ronda_tabelas.sql src/integrations/supabase/types.ts src/lib/rlsSemRegra.guarda.test.ts
git commit -m "Ronda Diária: as tabelas, o RLS e os textos padrão"
```

---

### Task 4: A geração do dia

**Files:**
- Create: `supabase/migrations/20261468010000_ronda_geracao.sql`
- Create: `src/lib/rondaSemSaude.guarda.test.ts`
- Modify: `scripts/migracao/02-depois-da-restauracao.sql` (regerado)

**Interfaces:**
- Consumes: tabelas da Task 3; `alunos.professor_referencia_id` (Task 2).
- Produces: `gerar_ronda_do_dia(_data date default current_date) returns integer`; gatilho `trg_ronda_lead_novo` em `leads`; cron `arke-ronda-diaria`.

- [ ] **Step 1: Write the failing guard**

```ts
// src/lib/rondaSemSaude.guarda.test.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A Ronda da recepção nunca recebe tarefa de saúde. A geração só lê os três
 * tipos de retenção da academia e confere tarefa_de_saude() de novo.
 */
const sql = readFileSync(join(__dirname, "..", "..", "supabase", "migrations", "20261468010000_ronda_geracao.sql"), "utf8");

describe("Ronda Diária sem saúde", () => {
  it("só lê os tipos de retenção e exclui a tarefa de saúde", () => {
    const tipos = [...sql.matchAll(/t\.tipo\s*=\s*'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect([...new Set(tipos)]).toEqual(["cobranca", "engajamento_baixo", "inercia"]);
    expect(sql).toMatch(/not public\.tarefa_de_saude\(t\.tipo::text\)/);
    expect(sql).toMatch(/t\.dono\s*=\s*'academia'/);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/rondaSemSaude.guarda.test.ts`
Expected: FAIL with "ENOENT ... 20261468010000_ronda_geracao.sql"

- [ ] **Step 3: Write the migration**

```sql
-- supabase/migrations/20261468010000_ronda_geracao.sql
set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): a foto do dia. Roda de madrugada para todas as
-- academias ativas; idempotente (on conflict com o predicado do índice).
-- As tarefas de retenção continuam sendo abertas pelas rotinas de sempre:
-- aqui só se lê. Tarefa de saúde nunca vira item.

create or replace function public.gerar_ronda_do_dia(_data date default current_date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  criados integer := 0;
  n integer;
begin
  -- Interessados (Ronda geral)
  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data,
         case when l.origem ilike 'indica%' then 'indicacao' else 'lead_novo' end,
         l.id,
         case when l.origem ilike 'indica%' then 'Indicação ainda sem contato' else 'Interessado ainda sem contato' end
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativa', 'trial')
   where l.etapa = 'novo'
     and not exists (select 1 from public.ronda_contatos c where c.lead_id = l.id)
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data, 'experimental_amanha', l.id, 'Confirmar a aula experimental de amanhã'
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativa', 'trial')
   where (l.aula_experimental_em at time zone 'America/Sao_Paulo')::date = _data + 1
     and l.etapa not in ('matriculado', 'perdido')
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
  select l.organization_id, _data, 'visitou_nao_fechou', l.id, 'Fez a aula experimental ontem e ainda não fechou'
    from public.leads l
    join public.organizations o on o.id = l.organization_id and o.status in ('ativa', 'trial')
   where (l.aula_experimental_em at time zone 'America/Sao_Paulo')::date = _data - 1
     and l.etapa not in ('matriculado', 'perdido')
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Tarefas de retenção abertas da academia (nunca do mentor, nunca de saúde)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, tarefa_id, responsavel_id, motivo)
  select t.organization_id, _data,
         case when t.tipo = 'cobranca' then 'mensalidade_atrasada'
              when t.tipo = 'inercia' then 'faltoso'
              else 'risco' end,
         t.aluno_id, t.id,
         case when t.tipo = 'cobranca' then null else a.professor_referencia_id end,
         case when t.tipo = 'cobranca' then 'Mensalidade em aberto'
              when t.tipo = 'inercia' then 'Parou de treinar'
              else 'Engajamento baixo' end
    from public.tarefas t
    join public.alunos a on a.id = t.aluno_id
    join public.organizations o on o.id = t.organization_id and o.status in ('ativa', 'trial')
   where t.status in ('aberta', 'em_andamento', 'aguardando')
     and t.dono = 'academia'
     and (t.tipo = 'cobranca' or t.tipo = 'inercia' or t.tipo = 'engajamento_baixo')
     and not public.tarefa_de_saude(t.tipo::text)
     and t.aluno_id is not null
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Renovação: plano trimestral, semestral ou anual cujo próximo ciclo cai em até 10 dias
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select m.organization_id, _data, 'renovacao', m.aluno_id, 'O plano renova em ' || to_char(ciclo.proximo, 'DD/MM')
    from public.aluno_matriculas_academia m
    join public.planos_academia p on p.id = m.plano_id and p.periodicidade in ('trimestral', 'semestral', 'anual')
    join public.organizations o on o.id = m.organization_id and o.status in ('ativa', 'trial')
    cross join lateral (
      select (m.data_inicio + make_interval(months => k * case p.periodicidade when 'trimestral' then 3 when 'semestral' then 6 else 12 end))::date as proximo
        from generate_series(1, 600) k
       where (m.data_inicio + make_interval(months => k * case p.periodicidade when 'trimestral' then 3 when 'semestral' then 6 else 12 end))::date > _data
       order by k
       limit 1
    ) ciclo
   where m.status = 'ativa'
     and ciclo.proximo <= _data + 10
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Ex-alunos: matrícula cancelada há 30, 90 ou 180 dias, sem outra ativa
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, motivo)
  select distinct on (m.organization_id, m.aluno_id) m.organization_id, _data, 'ex_aluno', m.aluno_id,
         'Saiu há ' || (_data - (m.cancelada_em at time zone 'America/Sao_Paulo')::date) || ' dias'
    from public.aluno_matriculas_academia m
    join public.organizations o on o.id = m.organization_id and o.status in ('ativa', 'trial')
   where m.status = 'cancelada'
     and (_data - (m.cancelada_em at time zone 'America/Sao_Paulo')::date) in (30, 90, 180)
     and not exists (select 1 from public.aluno_matriculas_academia x where x.aluno_id = m.aluno_id and x.status = 'ativa')
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Pós-venda: 7, 30, 60 e 90 dias da matrícula (fora do Método: é do mentor)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select m.organization_id, _data, 'pos_venda', m.aluno_id, a.professor_referencia_id,
         'Pós-venda de ' || (_data - m.data_inicio) || ' dias'
    from public.aluno_matriculas_academia m
    join public.alunos a on a.id = m.aluno_id
    join public.organizations o on o.id = m.organization_id and o.status in ('ativa', 'trial')
   where m.status = 'ativa'
     and (_data - m.data_inicio) in (7, 30, 60, 90)
     and public.plano_do_aluno(a.id) = 'free'
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Aniversário (29/02 comemora em 28/02 nos anos não bissextos)
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, responsavel_id, motivo)
  select a.organization_id, _data, 'aniversario', a.id, a.professor_referencia_id, 'Aniversário hoje'
    from public.alunos a
    join public.organizations o on o.id = a.organization_id and o.status in ('ativa', 'trial')
   where a.data_nascimento is not null
     and a.anonimizado_em is null
     and exists (select 1 from public.aluno_matriculas_academia m where m.aluno_id = a.id and m.status = 'ativa')
     and (to_char(a.data_nascimento, 'MM-DD') = to_char(_data, 'MM-DD')
          or (to_char(a.data_nascimento, 'MM-DD') = '02-29' and to_char(_data, 'MM-DD') = '02-28'
              and not (extract(year from _data)::int % 4 = 0 and (extract(year from _data)::int % 100 <> 0 or extract(year from _data)::int % 400 = 0))))
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Retornos agendados para hoje: vão para quem agendou
  insert into public.ronda_itens (organization_id, data, fase, aluno_id, lead_id, responsavel_id, motivo)
  select c.organization_id, _data, 'retorno', c.aluno_id, c.lead_id, c.criado_por, 'Retorno combinado: ' || left(c.comentario, 120)
    from public.ronda_contatos c
    join public.organizations o on o.id = c.organization_id and o.status in ('ativa', 'trial')
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
     and c.aluno_id is not null
  on conflict (organization_id, data, fase, aluno_id) where aluno_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  insert into public.ronda_itens (organization_id, data, fase, lead_id, responsavel_id, motivo)
  select c.organization_id, _data, 'retorno', c.lead_id, c.criado_por, 'Retorno combinado: ' || left(c.comentario, 120)
    from public.ronda_contatos c
    join public.organizations o on o.id = c.organization_id and o.status in ('ativa', 'trial')
   where c.resultado = 'agendado'
     and (c.agendado_para at time zone 'America/Sao_Paulo')::date = _data
     and c.lead_id is not null
  on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  get diagnostics n = row_count; criados := criados + n;

  -- Itens de mais de 12 meses saem (os contatos ficam)
  delete from public.ronda_itens where data < _data - interval '12 months';

  return criados;
end;
$$;

revoke all on function public.gerar_ronda_do_dia(date) from public, anon, authenticated;

-- O lead novo entra na Ronda de hoje na hora
create or replace function public.trg_ronda_lead_novo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.etapa = 'novo' then
    insert into public.ronda_itens (organization_id, data, fase, lead_id, motivo)
    values (new.organization_id, current_date,
            case when new.origem ilike 'indica%' then 'indicacao' else 'lead_novo' end,
            new.id,
            case when new.origem ilike 'indica%' then 'Indicação ainda sem contato' else 'Interessado ainda sem contato' end)
    on conflict (organization_id, data, fase, lead_id) where lead_id is not null do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.trg_ronda_lead_novo() from public, anon, authenticated;

create trigger trg_ronda_lead_novo
  after insert on public.leads
  for each row execute function public.trg_ronda_lead_novo();

-- A rotina: 07:00 GMT = 04:00 de Brasília, depois das rotinas que abrem tarefas
create or replace function public.rodar_ronda_diaria()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.gerar_ronda_do_dia(current_date);
  perform public.registrar_execucao_agendada('arke-ronda-diaria', true);
exception when others then
  perform public.registrar_execucao_agendada('arke-ronda-diaria', false, sqlerrm);
end;
$$;

revoke all on function public.rodar_ronda_diaria() from public, anon, authenticated;

select cron.schedule('arke-ronda-diaria', '0 7 * * *', $cmd$select public.rodar_ronda_diaria()$cmd$);
```

Antes de aplicar, confira três nomes no banco (MCP `execute_sql`):
- `select distinct status from organizations;` — troque `('ativa', 'trial')` pelos valores reais de academia em operação.
- `select pg_get_function_identity_arguments('public.plano_do_aluno'::regproc);` e o que ela devolve para aluno sem Método — troque `= 'free'` pelo valor real.
- `select distinct etapa from leads;` — confira `'novo'`, `'matriculado'`, `'perdido'`.

Confira os horários das rotinas que abrem tarefas (`select jobname, schedule from cron.job order by schedule;`) e escolha um horário depois delas, se `0 7 * * *` não for.

- [ ] **Step 4: Run the guard to verify it passes**

Run: `npx vitest run src/lib/rondaSemSaude.guarda.test.ts src/lib/migrations.guarda.test.ts`
Expected: PASS

- [ ] **Step 5: Prove it in a rolled-back transaction**

```sql
begin;
<MIGRATION 20261466010000>
<MIGRATION 20261467010000>
<MIGRATION 20261468010000>
select public.gerar_ronda_do_dia(current_date) as primeira;
select public.gerar_ronda_do_dia(current_date) as segunda;       -- 0: idempotente
select fase, count(*) from public.ronda_itens where data = current_date group by fase order by fase;
-- aluno do Método com tarefa do mentor não aparece
select count(*) as do_mentor from public.ronda_itens i join public.tarefas t on t.id = i.tarefa_id where t.dono <> 'academia';  -- 0
-- lead novo durante o dia entra uma vez só
insert into public.leads (organization_id, nome, etapa, telefone) select id, 'Teste Ronda', 'novo', '11999990000' from organizations where name ilike 'Ponto Alto%' limit 1;
select count(*) from public.ronda_itens i join public.leads l on l.id = i.lead_id where l.nome = 'Teste Ronda';  -- 1
select public.gerar_ronda_do_dia(current_date);
select count(*) from public.ronda_itens i join public.leads l on l.id = i.lead_id where l.nome = 'Teste Ronda';  -- 1
rollback;
```

Expected: `segunda = 0`, `do_mentor = 0`, as duas contagens do lead = 1.

- [ ] **Step 6: Regenerate the rebuild script and run the routine guard**

Run: `node scripts/migracao/rotinas.mjs --escrever && npx vitest run src/lib/rotinasBanco.guarda.test.ts`
Expected: PASS, com `arke-ronda-diaria` no roteiro.

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20261468010000_ronda_geracao.sql src/lib/rondaSemSaude.guarda.test.ts scripts/migracao/02-depois-da-restauracao.sql
git commit -m "Ronda Diária: a foto do dia, o lead novo na hora e a rotina"
```

---

### Task 5: O registro do contato

**Files:**
- Create: `supabase/migrations/20261469010000_ronda_contato.sql`
- Modify: `src/integrations/supabase/types.ts`

**Interfaces:**
- Consumes: tabelas (Task 3), `pode_ver_item_ronda`.
- Produces: `registrar_contato_ronda(_item_id uuid, _canal text, _resultado text, _comentario text, _objecao text default null, _agendado_para timestamptz default null) returns uuid` (id do contato).

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20261469010000_ronda_contato.sql
set lock_timeout = '5s';

-- Ronda Diária (25/11/2026): o contato grava só por aqui. Confere quem chama
-- (quem vê o item), recusa dia passado, grava o contato, marca o item e, se
-- o item veio de uma tarefa, fecha a tarefa com o comentário como desfecho.

create or replace function public.registrar_contato_ronda(
  _item_id uuid,
  _canal text,
  _resultado text,
  _comentario text,
  _objecao text default null,
  _agendado_para timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.ronda_itens;
  novo uuid;
begin
  select * into item from public.ronda_itens where id = _item_id for update;
  if not found or not public.pode_ver_item_ronda(item.organization_id, item.responsavel_id) then
    raise exception 'Item da Ronda não encontrado.' using errcode = 'P0001';
  end if;
  if item.data <> current_date then
    raise exception 'A Ronda de dias anteriores é só para consulta.' using errcode = 'P0001';
  end if;
  if length(btrim(coalesce(_comentario, ''))) = 0 then
    raise exception 'Escreva o comentário do contato.' using errcode = 'P0001';
  end if;
  if _resultado = 'objecao' and length(btrim(coalesce(_objecao, ''))) = 0 then
    raise exception 'Escreva a objeção.' using errcode = 'P0001';
  end if;
  if _resultado = 'agendado' and (_agendado_para is null or _agendado_para <= now()) then
    raise exception 'Escolha uma data futura para o retorno.' using errcode = 'P0001';
  end if;

  insert into public.ronda_contatos (organization_id, aluno_id, lead_id, item_id, canal, resultado, objecao, agendado_para, comentario, criado_por)
  values (item.organization_id, item.aluno_id, item.lead_id, item.id, _canal, _resultado,
          nullif(btrim(coalesce(_objecao, '')), ''), case when _resultado = 'agendado' then _agendado_para end,
          btrim(_comentario), auth.uid())
  returning id into novo;

  update public.ronda_itens
     set feito_em = coalesce(feito_em, now()), feito_por = coalesce(feito_por, auth.uid()), contato_id = coalesce(contato_id, novo)
   where id = item.id;

  if item.tarefa_id is not null then
    update public.tarefas
       set status = 'concluida', desfecho_acao = btrim(_comentario), concluida_em = now(), responsavel_id = coalesce(responsavel_id, auth.uid())
     where id = item.tarefa_id and status in ('aberta', 'em_andamento', 'aguardando');
  end if;

  return novo;
end;
$$;

revoke all on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.registrar_contato_ronda(uuid, text, text, text, text, timestamptz) to authenticated;
```

Antes de aplicar, confira como a fila fecha a tarefa hoje (`src/pages/admin/AdminDashboard.tsx:316`): se ela grava `concluida_em` por gatilho, tire `concluida_em = now()` do update. Confira também se `tarefas` tem gatilho que exige algo no fechamento: `grep -rn "before update on public.tarefas" supabase/migrations/*.sql`.

- [ ] **Step 2: Prove it in a rolled-back transaction**

```sql
begin;
<as quatro migrations, em ordem>
select public.gerar_ronda_do_dia(current_date);
-- recepção da Ponto Alto registra num item de faltoso; a tarefa fecha
select set_config('request.jwt.claims', json_build_object('sub', (select user_id from organization_members m join organizations o on o.id = m.organization_id where o.name ilike 'Ponto Alto%' and m.role in ('recepcao','gestor') and m.status = 'active' limit 1), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.registrar_contato_ronda((select id from ronda_itens where fase = 'faltoso' and data = current_date limit 1), 'ligacao', 'registro', 'Falei com o aluno; volta segunda.');
reset role;
select i.feito_em is not null as feito, t.status as tarefa from ronda_itens i join tarefas t on t.id = i.tarefa_id where i.contato_id is not null;
-- dia passado é recusado
update ronda_itens set data = current_date - 1 where id = (select id from ronda_itens where feito_em is null limit 1);
set local role authenticated;
select public.registrar_contato_ronda((select id from ronda_itens where data = current_date - 1 limit 1), 'ligacao', 'registro', 'x');  -- P0001
rollback;
```

Expected: `feito = true`, `tarefa = concluida`; o último select dá `P0001` "só para consulta". Repita com o `sub` de um professor num item geral de outro professor (`responsavel_id` de outra pessoa): `P0001` "não encontrado".

- [ ] **Step 3: Update types and run guards**

Acrescente a função em `types.ts` (`Args` com os seis parâmetros, os dois últimos opcionais; `Returns: string`).

Run: `npx vitest run src/lib/migrations.guarda.test.ts src/lib/respostaSemErroInterno.guarda.test.ts && npx tsc --noEmit -p tsconfig.app.json`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20261469010000_ronda_contato.sql src/integrations/supabase/types.ts
git commit -m "Ronda Diária: o registro do contato fecha o item e a tarefa"
```

---

### Task 6: A rota, o menu e o acesso

**Files:**
- Create: `src/pages/admin/AdminRonda.tsx` (esqueleto nesta task)
- Modify: `src/App.tsx` (perto da linha 354), `src/lib/menuPainel.ts:36-41`, `src/lib/acessoPainel.ts:69`, `src/lib/modoEssencial.ts:58`

**Interfaces:**
- Produces: rota `/admin/ronda`; `ROTAS_DO_PAINEL.ronda`; item de menu "Ronda Diária".

- [ ] **Step 1: Write the failing access test**

Em `src/lib/acessoPainel.guarda.test.ts`, ao lado do teste do funil (linha 114), acrescente:

```ts
  it("a Ronda Diária abre para gestão, recepção e professor, e não para a nutricionista", () => {
    const base = { tipoOrganizacao: "academia" } as const;
    expect(podeAbrirNoPainel("/admin/ronda", { ...base, papel: "gestor" } as never)).toBe(true);
    expect(podeAbrirNoPainel("/admin/ronda", { ...base, papel: "recepcao" } as never)).toBe(true);
    expect(podeAbrirNoPainel("/admin/ronda", { ...base, papel: "professor" } as never)).toBe(true);
    expect(podeAbrirNoPainel("/admin/ronda", { ...base, papel: "nutricionista" } as never)).toBe(false);
  });
```

Ajuste o formato do contexto ao que os testes vizinhos do arquivo usam (copie o objeto de contexto deles).

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/acessoPainel.guarda.test.ts`
Expected: FAIL (rota `ronda` desconhecida, falha fechada)

- [ ] **Step 3: Implement**

`src/lib/acessoPainel.ts`, depois de `const VENDAS`:

```ts
// Ronda Diária: gestão e recepção (a academia inteira) e o professor (a dele).
const RONDA: Regra = (c) => !ehAutonomo(c) && (cuidaDoDinheiro(c) || c.papel === "professor");
```

e em `ROTAS_DO_PAINEL`, depois de `funil: VENDAS,`:

```ts
  ronda: RONDA,
```

`src/lib/modoEssencial.ts`, depois de `funil: "pausada",`:

```ts
  ronda: "pausada",
```

`src/lib/menuPainel.ts`, em `buildSections`, logo depois de Atendimento (Fila), com o ícone `Footprints` importado de `lucide-react`. O menu não sabe o papel; a rota decide. Acrescente o parâmetro `fazRonda` (gestão, recepção ou professor) e passe-o de quem chama `buildSections` (`grep -rn "buildSections(" src`), calculado com `ROTAS_DO_PAINEL.ronda(contexto)`:

```ts
  const operacao: MenuItem[] = [
    { icon: Home, label: "Home (Início)", path: "/admin/dashboard" },
    { icon: ClipboardList, label: "Atendimento (Fila)", path: "/admin" },
    ...(fazRonda ? [{ icon: Footprints, label: "Ronda Diária", path: "/admin/ronda" }] : []),
    { icon: MessageCircle, label: "Mensagens", path: "/admin/mensagens" },
```

`src/App.tsx`: perto das páginas preguiçosas do painel, e da rota `retencao` (linha 354):

```tsx
const AdminRonda = paginaPreguicosa(() => import("@/pages/admin/AdminRonda"));
```

```tsx
                <Route path="ronda" element={<AdminRonda />} />
```

`src/pages/admin/AdminRonda.tsx` (esqueleto; a Task 7 preenche):

```tsx
export default function AdminRonda() {
  return <h1 className="text-2xl font-semibold text-foreground">Ronda Diária</h1>;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/acessoPainel.guarda.test.ts src/lib/modoEssencial.test.ts src/lib/pacoteInicial.guarda.test.ts src/components/acesso`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx src/lib/menuPainel.ts src/lib/acessoPainel.ts src/lib/modoEssencial.ts src/lib/acessoPainel.guarda.test.ts src/pages/admin/AdminRonda.tsx src/components/layout
git commit -m "Ronda Diária: a rota, o menu e quem abre"
```

---

### Task 7: A tela (fases e pessoas)

**Files:**
- Modify: `src/pages/admin/AdminRonda.tsx`
- Create: `src/components/admin/ronda/ColunaFases.tsx`, `src/components/admin/ronda/ColunaPessoas.tsx`
- Test: `src/pages/admin/AdminRonda.test.tsx`

**Interfaces:**
- Consumes: `GRUPOS_RONDA`, `ROTULO_FASE`, `FaseRonda` (Task 1); `ronda_itens` (Task 3).
- Produces:
  - `type ItemRonda = { id: string; fase: FaseRonda; aluno_id: string | null; lead_id: string | null; tarefa_id: string | null; responsavel_id: string | null; motivo: string; feito_em: string | null; nome: string; telefone: string | null; email: string | null; nascimento: string | null }` (exportado de `AdminRonda.tsx`)
  - `<ColunaFases itens={ItemRonda[]} fase={FaseRonda | null} aoEscolher={(f) => void} />`
  - `<ColunaPessoas itens={ItemRonda[]} item={string | null} aoEscolher={(id) => void} />`

- [ ] **Step 1: Write the failing test**

```tsx
// src/pages/admin/AdminRonda.test.tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ColunaFases } from "@/components/admin/ronda/ColunaFases";
import type { ItemRonda } from "./AdminRonda";

const item = (fase: ItemRonda["fase"], feito: boolean): ItemRonda => ({
  id: crypto.randomUUID(), fase, aluno_id: "a", lead_id: null, tarefa_id: null, responsavel_id: null,
  motivo: "m", feito_em: feito ? "2026-11-25T10:00:00Z" : null, nome: "Maria", telefone: null, email: null, nascimento: null,
});

describe("Ronda Diária: coluna de fases", () => {
  it("mostra feitos / total por fase e o objetivo do dia", () => {
    render(<ColunaFases itens={[item("faltoso", true), item("faltoso", false), item("aniversario", true)]} fase={null} aoEscolher={() => {}} />);
    expect(screen.getByText("Objetivo do dia")).toBeTruthy();
    expect(screen.getByText("2 de 3")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Faltosos 1 \/ 2/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Aniversariantes 1 \/ 1, fechada/ })).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/pages/admin/AdminRonda.test.tsx`
Expected: FAIL with "Failed to resolve import @/components/admin/ronda/ColunaFases"

- [ ] **Step 3: Implement the two columns**

```tsx
// src/components/admin/ronda/ColunaFases.tsx
import { CheckCircle2 } from "lucide-react";
import { GRUPOS_RONDA, ROTULO_FASE, type FaseRonda } from "@/lib/rondaDiaria";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

export function ColunaFases({ itens, fase, aoEscolher }: { itens: ItemRonda[]; fase: FaseRonda | null; aoEscolher: (f: FaseRonda) => void }) {
  const feitos = itens.filter((i) => i.feito_em).length;
  const pct = itens.length ? Math.round((feitos / itens.length) * 100) : 0;
  return (
    <div className="space-y-4">
      <div className="space-y-1 rounded-lg border border-border p-3">
        <p className="text-xs text-muted-foreground">Objetivo do dia</p>
        <p className="text-lg font-semibold text-foreground">{`${feitos} de ${itens.length}`}</p>
        <Progress value={pct} aria-label={`${pct}% do objetivo do dia`} />
      </div>
      {GRUPOS_RONDA.map((g) => (
        <div key={g.titulo} className="space-y-1">
          <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.titulo}</p>
          {g.fases.map((f) => {
            const daFase = itens.filter((i) => i.fase === f);
            const ok = daFase.filter((i) => i.feito_em).length;
            const fechada = daFase.length > 0 && ok === daFase.length;
            return (
              <button
                key={f}
                type="button"
                onClick={() => aoEscolher(f)}
                aria-label={`${ROTULO_FASE[f]} ${ok} / ${daFase.length}${fechada ? ", fechada" : ""}`}
                className={cn(
                  "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                  fase === f ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted",
                )}
              >
                <span>{ROTULO_FASE[f]}</span>
                <span className="flex items-center gap-1 tabular-nums text-muted-foreground">
                  {ok}/{daFase.length}
                  {fechada && <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
```

```tsx
// src/components/admin/ronda/ColunaPessoas.tsx
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

export function ColunaPessoas({ itens, item, aoEscolher }: { itens: ItemRonda[]; item: string | null; aoEscolher: (id: string) => void }) {
  if (!itens.length) return <p className="p-3 text-sm text-muted-foreground">Ninguém nesta fase hoje.</p>;
  return (
    <ul className="space-y-1">
      {itens.map((i) => (
        <li key={i.id}>
          <button
            type="button"
            onClick={() => aoEscolher(i.id)}
            className={cn("w-full rounded-md px-3 py-2 text-left", item === i.id ? "bg-primary/10" : "hover:bg-muted")}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-foreground">{i.nome}</span>
              {i.feito_em && <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-label="Contatado hoje" />}
            </span>
            <span className="block truncate text-xs text-muted-foreground">{i.lead_id ? "Interessado" : "Aluno"} · {i.motivo}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
```

- [ ] **Step 4: Implement the page**

```tsx
// src/pages/admin/AdminRonda.tsx
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { hojeBrasilia } from "@/lib/dataBrasilia";
import { todasAsLinhas } from "@/lib/paginar";
import { porLotes } from "@/lib/paginar";
import type { FaseRonda } from "@/lib/rondaDiaria";
import { ColunaFases } from "@/components/admin/ronda/ColunaFases";
import { ColunaPessoas } from "@/components/admin/ronda/ColunaPessoas";
import { FichaRonda } from "@/components/admin/ronda/FichaRonda";
import { ScriptsRonda } from "@/components/admin/ronda/ScriptsRonda";

export type ItemRonda = {
  id: string;
  fase: FaseRonda;
  aluno_id: string | null;
  lead_id: string | null;
  tarefa_id: string | null;
  responsavel_id: string | null;
  motivo: string;
  feito_em: string | null;
  nome: string;
  telefone: string | null;
  email: string | null;
  nascimento: string | null;
};

/**
 * Painel → Ronda Diária (25/11/2026): com quem falar hoje, por fase. Gestão e
 * recepção veem a academia inteira; o professor, os dele e os gerais (RLS).
 * A lista nasce de madrugada (`gerar_ronda_do_dia`); o contato grava só por
 * `registrar_contato_ronda` (docs/superpowers/specs/2026-11-25-ronda-diaria-design.md).
 */
export default function AdminRonda() {
  const { organizacaoAtual } = useAuth();
  const orgId = organizacaoAtual?.id ?? null;
  const [data, setData] = useState(hojeBrasilia());
  const [fase, setFase] = useState<FaseRonda | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  const hoje = hojeBrasilia();

  const itens = useQuery({
    queryKey: ["ronda", "itens", orgId, data],
    enabled: !!orgId,
    queryFn: async (): Promise<ItemRonda[]> => {
      const linhas = await todasAsLinhas((de, ate) =>
        supabase
          .from("ronda_itens")
          .select("id, fase, aluno_id, lead_id, tarefa_id, responsavel_id, motivo, feito_em")
          .eq("organization_id", orgId!)
          .eq("data", data)
          .order("created_at")
          .range(de, ate),
      );
      const alunoIds = [...new Set(linhas.map((l) => l.aluno_id).filter(Boolean))] as string[];
      const leadIds = [...new Set(linhas.map((l) => l.lead_id).filter(Boolean))] as string[];
      const alunos = new Map<string, { nome: string; telefone: string | null; email: string | null; nascimento: string | null }>();
      await porLotes(alunoIds, async (lote) => {
        const { data: rows, error } = await supabase.rpc("dados_contato_alunos_ronda", { _aluno_ids: lote });
        if (error) throw error;
        for (const r of rows ?? []) alunos.set(r.aluno_id, { nome: r.nome, telefone: r.telefone, email: r.email, nascimento: r.data_nascimento });
      });
      const leads = new Map<string, { nome: string; telefone: string | null; email: string | null }>();
      await porLotes(leadIds, async (lote) => {
        const { data: rows, error } = await supabase.from("leads").select("id, nome, telefone, email").in("id", lote);
        if (error) throw error;
        for (const r of rows ?? []) leads.set(r.id, { nome: r.nome, telefone: r.telefone, email: r.email });
      });
      return linhas.map((l) => {
        const p = l.aluno_id ? alunos.get(l.aluno_id) : l.lead_id ? leads.get(l.lead_id) : undefined;
        return {
          ...(l as Omit<ItemRonda, "nome" | "telefone" | "email" | "nascimento">),
          fase: l.fase as FaseRonda,
          nome: p?.nome ?? "Sem nome",
          telefone: p?.telefone ?? null,
          email: p?.email ?? null,
          nascimento: (p as { nascimento?: string | null } | undefined)?.nascimento ?? null,
        };
      });
    },
  });

  const daFase = useMemo(() => (itens.data ?? []).filter((i) => i.fase === fase), [itens.data, fase]);
  const item = (itens.data ?? []).find((i) => i.id === itemId) ?? null;

  if (!orgId) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Ronda Diária</h1>
          <p className="text-sm text-muted-foreground">Com quem falar hoje, e por quê.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          Dia
          <Input type="date" value={data} max={hoje} onChange={(e) => { setData(e.target.value || hoje); setItemId(null); }} className="w-auto" />
        </label>
      </div>
      <Tabs defaultValue="ronda">
        <TabsList>
          <TabsTrigger value="ronda">Ronda</TabsTrigger>
          <TabsTrigger value="scripts">Scripts</TabsTrigger>
        </TabsList>
        <TabsContent value="ronda">
          {itens.isLoading ? (
            <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Carregando a Ronda…
            </div>
          ) : itens.isError ? (
            <ErroAoCarregar oQue="a Ronda" onTentarDeNovo={() => void itens.refetch()} tentando={itens.isFetching} />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[16rem_18rem_minmax(0,1fr)]">
              <div className={fase ? "hidden lg:block" : ""}>
                <ColunaFases itens={itens.data ?? []} fase={fase} aoEscolher={(f) => { setFase(f); setItemId(null); }} />
              </div>
              <div className={!fase || itemId ? "hidden lg:block" : ""}>
                {fase && (
                  <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setFase(null)}>
                    Voltar às fases
                  </Button>
                )}
                {fase && <ColunaPessoas itens={daFase} item={itemId} aoEscolher={setItemId} />}
              </div>
              <div className={!itemId ? "hidden lg:block" : ""}>
                {item ? (
                  <>
                    <Button variant="ghost" size="sm" className="mb-2 lg:hidden" onClick={() => setItemId(null)}>
                      Voltar à lista
                    </Button>
                    <FichaRonda item={item} somenteLeitura={data !== hoje} organizationId={orgId} academia={organizacaoAtual?.name ?? ""} />
                  </>
                ) : (
                  <p className="p-3 text-sm text-muted-foreground">Escolha uma fase e uma pessoa.</p>
                )}
              </div>
            </div>
          )}
        </TabsContent>
        <TabsContent value="scripts">
          <ScriptsRonda organizationId={orgId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

Confira os nomes reais antes de compilar: `useAuth()` expõe a academia atual com qual nome (`grep -n "organizacaoAtual\|currentOrganization\|orgAtual" src/contexts/AuthContext.tsx | head`), e a assinatura de `todasAsLinhas`/`porLotes` em `src/lib/paginar.ts`. Use os nomes reais.

O nome, o telefone e o e-mail do aluno estão no perfil (`profiles`), e a recepção não pode ler `profiles` de qualquer um pela API. Por isso a tela chama a RPC `dados_contato_alunos_ronda`, `security invoker`, que junta `alunos` e `profiles` seguindo o RLS de quem pede. Acrescente-a ao fim da migration `20261469010000_ronda_contato.sql` (Task 5) **antes** de aplicá-la:

```sql
-- O contato do aluno para a Ronda: segue o RLS de quem pede (security invoker).
create or replace function public.dados_contato_alunos_ronda(_aluno_ids uuid[])
returns table (aluno_id uuid, nome text, telefone text, email text, data_nascimento date, situacao text, metodo boolean)
language sql
stable
security invoker
set search_path = public
as $$
  select a.id, p.full_name, p.phone, u.email::text, a.data_nascimento,
         a.situacao_academia::text, public.plano_do_aluno(a.id) <> 'free'
    from public.alunos a
    left join public.profiles p on p.user_id = a.user_id
    left join auth.users u on u.id = a.user_id
   where a.id = any(_aluno_ids)
$$;

revoke all on function public.dados_contato_alunos_ronda(uuid[]) from public, anon;
grant execute on function public.dados_contato_alunos_ronda(uuid[]) to authenticated;
```

Se `security invoker` não conseguir ler `auth.users`, tire o `email` daqui e use o caminho que a ficha do aluno já usa para mostrar o e-mail (`grep -rn "email" src/components/admin/HistoricoAluno.tsx | head`). Confira se `alunos` tem `user_id` (`grep -n "user_id" <bloco alunos do types.ts>`); a Ronda precisa do mesmo caminho que a lista de alunos usa para o nome.

**Último acesso e vencimento na ficha (decisão do responsável, 25/11/2026):** acrescente à RPC `dados_contato_alunos_ronda` duas colunas, `ultimo_acesso timestamptz` (`max(created_at)` em `acessos_catraca_logs` do aluno com `resultado` de entrada liberada; confira os valores de `resultado` no banco) e `proximo_vencimento date` (o menor `vencimento` em `mensalidades` do aluno com `status` em aberto; confira o enum `status_mensalidade`). Como a função é `security invoker`, o professor que não lê `mensalidades` recebe nulo, e a ficha mostra "—". Em `FichaRonda` (Task 8), mostre as duas linhas no topo, com `formatarDataBR`. Teste no banco (Task 9): a recepção vê as duas; o professor vê o acesso e nulo no vencimento, se o RLS for esse.

**Situação e filtro por professor (a especificação pede os dois):**
- Acrescente `situacao: string | null; metodo: boolean` a `ItemRonda` e preencha a partir das colunas novas da RPC (`r.situacao`, `r.metodo`; para lead, `null` e `false`). Em `ColunaPessoas`, ao lado do nome, mostre uma etiqueta: `Método` quando `metodo`, `Inadimplente` quando `situacao` indicar dívida (confira os valores com `grep -n "situacao_aluno_academia:" -A8 src/integrations/supabase/types.ts`), e nada para ativo.
- Para gestão e recepção, acima das colunas, um `Select` "Todos os professores / Ronda geral / <cada professor>", que filtra `itens.data` por `responsavel_id` no cliente antes de passar às colunas (a lista de professores vem da mesma consulta de `ProfessorReferencia`; extraia-a para um hook `useProfessoresDaAcademia(organizationId)` em `src/components/admin/ProfessorReferencia.tsx` e use nos dois lugares). O professor não vê o filtro.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/pages/admin/AdminRonda.test.tsx && npx tsc --noEmit -p tsconfig.app.json`
Expected: PASS. (`FichaRonda` e `ScriptsRonda` entram na Task 8; para compilar nesta task, crie os dois arquivos exportando um componente que devolve `null`, e a Task 8 os substitui.)

- [ ] **Step 6: Commit**

```bash
git add src/pages/admin/AdminRonda.tsx src/pages/admin/AdminRonda.test.tsx src/components/admin/ronda supabase/migrations/20261469010000_ronda_contato.sql
git commit -m "Ronda Diária: a tela com as fases e as pessoas"
```

---

### Task 8: A ficha, o contato, o WhatsApp, a indicação e os scripts

**Files:**
- Create (substitui o esqueleto): `src/components/admin/ronda/FichaRonda.tsx`, `src/components/admin/ronda/ScriptsRonda.tsx`
- Test: `src/components/admin/ronda/FichaRonda.test.tsx`

**Interfaces:**
- Consumes: `ItemRonda` (Task 7); `montarScript`, `linkWhatsApp`, `ROTULO_CANAL`, `ROTULO_RESULTADO`, `ROTULO_FASE` (Task 1); `registrar_contato_ronda` (Task 5).
- Produces: `<FichaRonda item somenteLeitura organizationId academia />`, `<ScriptsRonda organizationId />`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/admin/ronda/FichaRonda.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FichaRonda } from "./FichaRonda";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: [], error: null }), is: () => Promise.resolve({ data: [], error: null }) }), or: () => Promise.resolve({ data: [], error: null }) }) }),
    rpc: vi.fn(),
  },
}));

const base = { id: "i1", fase: "faltoso" as const, aluno_id: "a1", lead_id: null, tarefa_id: null, responsavel_id: null, motivo: "Parou de treinar", feito_em: null, email: null, nascimento: null };
const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("Ronda Diária: ficha", () => {
  it("sem telefone, o botão do WhatsApp fica desligado com o aviso", () => {
    wrap(<FichaRonda item={{ ...base, nome: "Maria Souza", telefone: null }} somenteLeitura={false} organizationId="o1" academia="Ponto Alto" />);
    expect(screen.getByRole("link", { name: /Abrir no WhatsApp/ }).getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByText("Sem telefone cadastrado.")).toBeTruthy();
  });

  it("dia anterior é só leitura: sem o formulário", () => {
    wrap(<FichaRonda item={{ ...base, nome: "Maria Souza", telefone: "11999990000" }} somenteLeitura organizationId="o1" academia="Ponto Alto" />);
    expect(screen.queryByRole("button", { name: "Registrar contato" })).toBeNull();
  });
});
```

Ajuste o `vi.mock` ao formato das chamadas que a ficha fizer (o histórico e o script); o importante é a ficha renderizar sem rede.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/components/admin/ronda/FichaRonda.test.tsx`
Expected: FAIL (o esqueleto devolve `null`)

- [ ] **Step 3: Implement the record card**

```tsx
// src/components/admin/ronda/FichaRonda.tsx
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, MessageCircle, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { formatarDataBR } from "@/lib/dataBrasilia";
import { ROTULO_CANAL, ROTULO_FASE, ROTULO_RESULTADO, linkWhatsApp, montarScript, type CanalRonda, type ResultadoRonda } from "@/lib/rondaDiaria";
import type { ItemRonda } from "@/pages/admin/AdminRonda";

type Contato = { id: string; canal: CanalRonda; resultado: ResultadoRonda; objecao: string | null; agendado_para: string | null; comentario: string; created_at: string };
type Registro = { canal: CanalRonda; resultado: ResultadoRonda; comentario: string; objecao: string; agendadoPara: string };

export function FichaRonda({ item, somenteLeitura, organizationId, academia }: { item: ItemRonda; somenteLeitura: boolean; organizationId: string; academia: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Registro>({ canal: "ligacao", resultado: "registro", comentario: "", objecao: "", agendadoPara: "" });
  const [verScript, setVerScript] = useState(false);

  const alvo = item.aluno_id ? { coluna: "aluno_id" as const, id: item.aluno_id } : { coluna: "lead_id" as const, id: item.lead_id! };

  const historico = useQuery({
    queryKey: ["ronda", "historico", alvo.coluna, alvo.id],
    queryFn: async (): Promise<Contato[]> => {
      const { data, error } = await supabase
        .from("ronda_contatos")
        .select("id, canal, resultado, objecao, agendado_para, comentario, created_at")
        .eq(alvo.coluna, alvo.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Contato[];
    },
  });

  const script = useQuery({
    queryKey: ["ronda", "script", organizationId, item.fase],
    queryFn: async (): Promise<string> => {
      const { data, error } = await supabase
        .from("ronda_scripts")
        .select("organization_id, texto")
        .eq("fase", item.fase)
        .or(`organization_id.eq.${organizationId},organization_id.is.null`);
      if (error) throw error;
      const daAcademia = (data ?? []).find((s) => s.organization_id === organizationId);
      return (daAcademia ?? (data ?? [])[0])?.texto ?? "";
    },
  });

  const texto = montarScript(script.data ?? "", { nome: item.nome, academia });
  const whatsapp = linkWhatsApp(item.telefone, texto);

  const registrar = useMutation({
    mutationFn: async (r: Registro) => {
      const { error } = await supabase.rpc("registrar_contato_ronda", {
        _item_id: item.id,
        _canal: r.canal,
        _resultado: r.resultado,
        _comentario: r.comentario,
        _objecao: r.resultado === "objecao" ? r.objecao : null,
        _agendado_para: r.resultado === "agendado" && r.agendadoPara ? new Date(r.agendadoPara).toISOString() : null,
      });
      if (error) throw new Error(error.code === "P0001" ? error.message : "Não foi possível registrar o contato.");
    },
    onSuccess: () => {
      toast({ title: "Contato registrado" });
      setForm((f) => ({ ...f, comentario: "", objecao: "", agendadoPara: "" }));
      void queryClient.invalidateQueries({ queryKey: ["ronda"] });
    },
    onError: (e: Error) => toast({ title: "Contato não registrado", description: e.message, variant: "destructive" }),
  });

  const indicar = useMutation({
    mutationFn: async (dados: { nome: string; telefone: string }) => {
      const { error } = await supabase.from("leads").insert({
        organization_id: organizationId,
        nome: dados.nome,
        telefone: dados.telefone || null,
        origem: "Indicação",
        etapa: "novo",
        observacao: `Indicado por ${item.nome}`,
      });
      if (error) throw new Error("Não foi possível criar a indicação.");
    },
    onSuccess: () => {
      toast({ title: "Indicação criada no Funil" });
      void queryClient.invalidateQueries({ queryKey: ["ronda"] });
    },
    onError: (e: Error) => toast({ title: "Indicação não criada", description: e.message, variant: "destructive" }),
  });
  const [indicacao, setIndicacao] = useState({ aberto: false, nome: "", telefone: "" });

  const contagem = (c: CanalRonda) => (historico.data ?? []).filter((h) => h.canal === c).length;
  const objecoes = (historico.data ?? []).filter((h) => h.resultado === "objecao");

  return (
    <div className="space-y-4 rounded-lg border border-border p-4">
      <div>
        <p className="text-lg font-semibold text-foreground">{item.nome}</p>
        <p className="text-sm text-muted-foreground">{ROTULO_FASE[item.fase]} · {item.motivo}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(ROTULO_CANAL) as CanalRonda[]).map((c) => (
          <div key={c} className="rounded-md bg-muted/50 p-2 text-center">
            <p className="text-xs text-muted-foreground">{ROTULO_CANAL[c]}</p>
            <p className="text-lg font-semibold tabular-nums text-foreground">{contagem(c)}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setVerScript((v) => !v)} aria-expanded={verScript}>
          <FileText className="mr-2 h-4 w-4" aria-hidden /> Script
        </Button>
        <a
          href={whatsapp ?? undefined}
          target="_blank"
          rel="noreferrer"
          aria-disabled={!whatsapp}
          onClick={(e) => { if (!whatsapp) e.preventDefault(); }}
          className={`inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm ${whatsapp ? "text-foreground hover:bg-muted" : "pointer-events-none text-muted-foreground opacity-60"}`}
        >
          <MessageCircle className="mr-2 h-4 w-4" aria-hidden /> Abrir no WhatsApp
        </a>
        {item.aluno_id && !somenteLeitura && (
          <Button variant="outline" size="sm" onClick={() => setIndicacao((i) => ({ ...i, aberto: !i.aberto }))}>
            <UserPlus className="mr-2 h-4 w-4" aria-hidden /> Fazer indicação
          </Button>
        )}
      </div>
      {!whatsapp && <p className="text-xs text-muted-foreground">Sem telefone cadastrado.</p>}
      {verScript && <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-3 text-sm text-foreground">{texto || "Sem script para esta fase."}</p>}

      {indicacao.aberto && (
        <form
          className="space-y-2 rounded-md border border-border p-3"
          onSubmit={(e) => { e.preventDefault(); if (indicacao.nome.trim()) indicar.mutate({ nome: indicacao.nome.trim(), telefone: indicacao.telefone.trim() }); }}
        >
          <Input placeholder="Nome de quem foi indicado" value={indicacao.nome} onChange={(e) => setIndicacao((i) => ({ ...i, nome: e.target.value }))} aria-label="Nome da indicação" />
          <Input placeholder="Telefone" value={indicacao.telefone} onChange={(e) => setIndicacao((i) => ({ ...i, telefone: e.target.value }))} aria-label="Telefone da indicação" />
          <Button type="submit" size="sm" disabled={indicar.isPending || !indicacao.nome.trim()}>Criar no Funil</Button>
        </form>
      )}

      {!somenteLeitura && (
        <form
          className="space-y-2"
          onSubmit={(e) => { e.preventDefault(); registrar.mutate(form); }}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <Select value={form.canal} onValueChange={(v) => setForm((f) => ({ ...f, canal: v as CanalRonda }))}>
              <SelectTrigger aria-label="Canal"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(ROTULO_CANAL) as CanalRonda[]).map((c) => <SelectItem key={c} value={c}>{ROTULO_CANAL[c]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={form.resultado} onValueChange={(v) => setForm((f) => ({ ...f, resultado: v as ResultadoRonda }))}>
              <SelectTrigger aria-label="Resultado"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(ROTULO_RESULTADO) as ResultadoRonda[]).map((r) => <SelectItem key={r} value={r}>{ROTULO_RESULTADO[r]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {form.resultado === "objecao" && (
            <Input placeholder="Qual foi a objeção?" value={form.objecao} onChange={(e) => setForm((f) => ({ ...f, objecao: e.target.value }))} aria-label="Objeção" />
          )}
          {form.resultado === "agendado" && (
            <Input type="datetime-local" value={form.agendadoPara} onChange={(e) => setForm((f) => ({ ...f, agendadoPara: e.target.value }))} aria-label="Data e hora do retorno" />
          )}
          <Textarea placeholder="Comentário sobre o contato" value={form.comentario} onChange={(e) => setForm((f) => ({ ...f, comentario: e.target.value }))} aria-label="Comentário" maxLength={2000} />
          <Button type="submit" disabled={registrar.isPending || !form.comentario.trim()}>Registrar contato</Button>
        </form>
      )}

      <div className="space-y-2">
        <p className="text-sm font-semibold text-foreground">Histórico de contatos</p>
        {historico.isError ? (
          <ErroAoCarregar oQue="o histórico" onTentarDeNovo={() => void historico.refetch()} />
        ) : !(historico.data ?? []).length ? (
          <p className="text-sm text-muted-foreground">Nenhum contato registrado ainda.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {(historico.data ?? []).map((h) => (
              <li key={h.id} className="rounded-md bg-muted/40 p-2">
                <span className="text-xs text-muted-foreground">{formatarDataBR(h.created_at, { dateStyle: "short", timeStyle: "short" })} · {ROTULO_CANAL[h.canal]} · {ROTULO_RESULTADO[h.resultado]}</span>
                <p className="text-foreground">{h.comentario}</p>
              </li>
            ))}
          </ul>
        )}
        {objecoes.length > 0 && (
          <>
            <p className="pt-2 text-sm font-semibold text-foreground">Objeções</p>
            <ul className="space-y-1 text-sm">
              {objecoes.map((o) => <li key={o.id} className="text-foreground">{o.objecao}</li>)}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Implement the scripts tab**

```tsx
// src/components/admin/ronda/ScriptsRonda.tsx
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ErroAoCarregar } from "@/components/ErroAoCarregar";
import { FASES_RONDA, ROTULO_FASE, type FaseRonda } from "@/lib/rondaDiaria";

/** Os textos da Ronda por fase. O da academia vence o padrão da ArkeFit. Só a gestão salva (RLS). */
export function ScriptsRonda({ organizationId }: { organizationId: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState<Partial<Record<FaseRonda, string>>>({});
  const scripts = useQuery({
    queryKey: ["ronda", "scripts", organizationId],
    queryFn: async () => {
      const { data, error } = await supabase.from("ronda_scripts").select("id, organization_id, fase, texto").or(`organization_id.eq.${organizationId},organization_id.is.null`);
      if (error) throw error;
      const porFase = new Map<string, { id: string | null; texto: string; daAcademia: boolean }>();
      for (const s of data ?? []) {
        const atual = porFase.get(s.fase);
        if (s.organization_id === organizationId || !atual) porFase.set(s.fase, { id: s.organization_id ? s.id : null, texto: s.texto, daAcademia: !!s.organization_id });
      }
      return porFase;
    },
  });
  const salvar = useMutation({
    mutationFn: async (d: { fase: FaseRonda; texto: string; id: string | null }) => {
      const { error } = d.id
        ? await supabase.from("ronda_scripts").update({ texto: d.texto, updated_at: new Date().toISOString() }).eq("id", d.id).select("id").single()
        : await supabase.from("ronda_scripts").insert({ organization_id: organizationId, fase: d.fase, texto: d.texto }).select("id").single();
      if (error) throw new Error("Não foi possível salvar. Só a gestão edita os scripts.");
    },
    onSuccess: (_r, d) => {
      toast({ title: "Script salvo" });
      setEditando((e) => ({ ...e, [d.fase]: undefined }));
      void queryClient.invalidateQueries({ queryKey: ["ronda"] });
    },
    onError: (e: Error) => toast({ title: "Não salvou", description: e.message, variant: "destructive" }),
  });

  if (scripts.isError) return <ErroAoCarregar oQue="os scripts" onTentarDeNovo={() => void scripts.refetch()} />;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Use {"{primeiro_nome}"}, {"{nome}"} e {"{academia}"} no texto.</p>
      {FASES_RONDA.map((f) => {
        const s = scripts.data?.get(f);
        const valor = editando[f] ?? s?.texto ?? "";
        return (
          <div key={f} className="space-y-1">
            <p className="text-sm font-medium text-foreground">{ROTULO_FASE[f]}{s && !s.daAcademia ? " (padrão)" : ""}</p>
            <Textarea value={valor} onChange={(e) => setEditando((x) => ({ ...x, [f]: e.target.value }))} aria-label={`Script de ${ROTULO_FASE[f]}`} />
            {editando[f] !== undefined && (
              <Button size="sm" disabled={salvar.isPending || !valor.trim()} onClick={() => salvar.mutate({ fase: f, texto: valor.trim(), id: s?.id ?? null })}>
                Salvar
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/components/admin/ronda src/pages/admin/AdminRonda.test.tsx src/lib/estadoVazio.guarda.test.ts src/lib/acessibilidade.guarda.test.ts src/lib/chavesDeCache.guarda.test.ts src/lib/colunasConsultas.guarda.test.ts src/lib/vinculos.guarda.test.ts && npx tsc --noEmit -p tsconfig.app.json`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/ronda
git commit -m "Ronda Diária: a ficha, o contato, o WhatsApp, a indicação e os scripts"
```

---

### Task 9: Aplicar em produção e provar

Só com a autorização explícita do responsável para as quatro migrations.

- [ ] **Step 1:** Rodar `npm run check` e `npx vitest run`. Expected: sem erro; todos os testes passam.
- [ ] **Step 2:** Pedir autorização e aplicar as quatro migrations em ordem, cada uma registrada em `supabase_migrations.schema_migrations` com a versão e o texto inteiro (o mesmo jeito da `20261465010000`).
- [ ] **Step 3:** Gerar os tipos de novo: `npx supabase gen types typescript --project-id lzyxqjibkfblrrjboylp > src/integrations/supabase/types.ts` e conferir o diff (só o acréscimo da Ronda).
- [ ] **Step 4:** Rodar a primeira Ronda na mão: `select public.gerar_ronda_do_dia(current_date);` e conferir as contagens por fase na Ponto Alto.
- [ ] **Step 5:** Prova de tela na Ponto Alto, no computador e no celular (largura 390): como gestor, abrir a Ronda, escolher Faltosos, registrar um contato por ligação e ver o item marcado e a tarefa sumir da fila de Atendimento; como professor, ver só os dele e os gerais; o botão do WhatsApp abre `wa.me` com o texto; dia anterior sem o formulário.
- [ ] **Step 6:** Defeito plantado: trocar em `pode_ver_item_ronda` a condição do professor para `true` numa transação desfeita e ver o professor enxergar item de outro; ou, no app, tirar `!whatsapp` do `aria-disabled` e ver `FichaRonda.test` falhar. Desfazer.

---

### Task 10: Documentação e entrega

**Files:**
- Create: `src/content/ajuda/painel-ronda-diaria.md`
- Modify: `src/lib/ajuda/catalogo.ts`, `CLAUDE.md`, `docs/registro/comercial.md`, `docs/superpowers/specs/2026-11-25-ronda-diaria-design.md`

- [ ] **Step 1: Write the help article**

```markdown
A [Ronda Diária](/admin/ronda) é a lista de **com quem falar hoje**: interessados, renovações, mensalidades em aberto, faltosos, alunos em risco, pós-venda, aniversários e os retornos que você marcou. Ela nasce toda madrugada e fica no mesmo lugar o dia inteiro.

## Como usar

1. Escolha uma fase. Cada uma mostra quantos já foram feitos e quantos faltam; o **Objetivo do dia**, no alto, soma todas.
2. Escolha a pessoa. A ficha mostra o motivo, quantos contatos ela já recebeu por canal e o histórico.
3. Toque em **Script** para ver o texto da fase, já com o nome da pessoa.
4. Para falar pelo WhatsApp, toque em **Abrir no WhatsApp**: abre o WhatsApp do aparelho com o número e o texto prontos. Envie por lá e volte.
5. Registre o contato: o canal, o resultado (só registro, objeção ou agendar retorno) e um comentário. Quem agendou recebe o retorno na Ronda do dia marcado.

Quando o item veio de uma tarefa (mensalidade em aberto, faltoso, risco), registrar o contato também fecha a tarefa na fila de Atendimento, com o comentário como desfecho.

## Quem vê o quê

- **Gestão e recepção:** a Ronda da academia inteira, com filtro por professor.
- **Professor:** os alunos dele (faltosos, risco, pós-venda e aniversários) e os itens gerais. O professor de cada aluno se define na ficha do aluno, em **Professor de referência**.
- Assuntos de saúde não entram na Ronda.
- Aluno do Método: faltosos, risco e pós-venda ficam com o mentor da ArkeFit.

## Scripts

Na aba **Scripts**, a gestão troca o texto de cada fase pelo da academia. Use {primeiro_nome}, {nome} e {academia}.

## Dias anteriores

Escolha outro dia no alto para consultar a Ronda já feita. Dias anteriores são só para consulta.
```

- [ ] **Step 2: Register the article and rebuild the index**

Em `src/lib/ajuda/catalogo.ts`, perto do artigo do Funil, acrescente:

```ts
  {
    slug: "painel-ronda-diaria",
    titulo: "Ronda Diária",
    resumo: "A lista do dia de com quem falar: interessados, renovação, cobrança, faltosos, risco, pós-venda, aniversários e retornos, com o registro de cada contato.",
    secao: "<a mesma seção do artigo do Funil>",
    publicos: ["<os mesmos públicos do artigo do Funil>"],
    rotas: ["/admin/ronda"],
  },
```

Copie `secao` e `publicos` do artigo do Funil (`grep -n "admin/funil" -B6 src/lib/ajuda/catalogo.ts`).

Run: `npm run ajuda:indice`
Expected: o índice inclui `painel-ronda-diaria`; os testes da Central passam.

- [ ] **Step 3: Update the WhatsApp rule in CLAUDE.md**

Troque a linha que começa com `- **WhatsApp fica fora do produto.**` por:

```markdown
- **WhatsApp fica fora do produto como canal do sistema.** O aviso sai por push e e-mail, e o sistema não envia mensagem de WhatsApp. Desde 25/11/2026, a Ronda Diária tem o botão que abre o WhatsApp do aparelho com o número e o texto prontos (`linkWhatsApp`, `src/lib/rondaDiaria.ts`); quem envia é a pessoa. O WhatsApp oficial da academia com IA (o Prime da academia) fica como módulo pago futuro. A prospecção da própria ArkeFit usa o WhatsApp dela pelo Prime, da Icon Prime, só com quem aceitou na ligação (`docs/INTEGRACAO_PRIME.md`); o ArkeFit não fala com a Meta.
```

E no **Mapa**, em `src/lib/`, acrescente `rondaDiaria.ts` aos exemplos.

- [ ] **Step 4: Fix the spec and write the registro**

Na especificação, na seção "A tela", troque "**Menu da academia:** **Ronda Diária** no lugar de **Retenção**; a rota antiga redireciona." por "**Menu da academia:** **Ronda Diária** logo abaixo de **Atendimento (Fila)**. A fila continua com todos os tipos de tarefa; as tarefas de cobrança, inércia e engajamento baixo aparecem também na Ronda, e são as mesmas linhas. Retenção continua como relatório." E na tabela de Decisões, na linha Retenção, a mesma correção.

Em `docs/registro/comercial.md`, acrescente a seção `## Ronda Diária: o CRM do dia da academia (<data da entrega>)` com: o porquê (o Pacto como referência, o nome próprio, a foto do dia), a correção da fila, os defeitos achados no caminho, e a linha **Conferido** com os números reais (testes, transações desfeitas, prova de tela, defeito plantado).

- [ ] **Step 5: Final checks and PR**

Run: `npm run check && npx vitest run`
Expected: sem erro; todos passam.

```bash
git add -A src docs CLAUDE.md supabase scripts
git status --short | grep chaves   # tem de vir vazio
git commit -m "Ronda Diária: a Central de Ajuda, a regra do WhatsApp e o registro"
git push -u origin ronda-diaria
gh pr create --title "Ronda Diária: o CRM do dia da academia" --body "<resumo, a correção da fila, como provar, Conferido>"
```

Merge só com os três jobs do CI verdes. Depois do merge: o E2E de produção roda sozinho; conferir que passou.
