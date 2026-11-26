# Leitura Postural ARKE: plano de implementação

> **Para quem executa:** use superpowers:executing-plans, tarefa por tarefa, com TDD (teste falhando → código → teste passando) e um commit por tarefa.

**Objetivo:** o professor tira quatro fotos do aluno no celular, o aparelho lê os pontos do corpo (MediaPipe Pose Landmarker), a regra pura mede e classifica a postura, o professor confere e salva, e o aluno vê os achados na linguagem dele em **Evolução**, com a comparação a partir da segunda leitura.

**Arquitetura:** a leitura roda inteira no navegador. `src/lib/leituraPostural.ts` é a regra pura (medidas, faixas, achados, textos, comparação, checagem da foto, região do rosto, silhueta). `src/lib/motorPostural.ts` é a cola com o MediaPipe, carregada por `import()` só na tela da leitura, com o modelo e o WASM servidos de `public/modelos/pose/`. A gravação vai direto em `leituras_posturais` pelo RLS (uma regra por operação, sem alteração nem exclusão pela API). As fotos só sobem com o consentimento novo `fotos_postural`, com o rosto pixelado no aparelho, para o bucket privado `avaliacao-postural`.

**Stack:** `@mediapipe/tasks-vision` 1.2.2 (Apache 2.0, publicada em 03/11/2026, mais de duas semanas antes), Postgres (Supabase, RLS, plpgsql, Storage), React + TypeScript (Vite, react-query, shadcn/ui, Lucide), vitest.

**Especificação:** `docs/superpowers/specs/2026-11-25-leitura-postural-design.md`

## Restrições globais

- Toda tabela tem `organization_id` e RLS; **uma regra por tabela e operação**, mais a restritiva `"duas etapas"` em tabela com `aluno_id` (`duasEtapasNoBanco.guarda`).
- Migration nova: `20261470010000_leitura_postural.sql` (a seguinte à última, `20261469010000`), começando com `set lock_timeout = '5s';`.
- `security definer` confere quem chama e as duas etapas; função de gatilho sem EXECUTE para o PUBLIC (bloco idempotente no fim).
- plpgsql novo roda em transação desfeita no banco antes de entrar. **Nada é aplicado em produção** nesta entrega: a migration fica pronta, e a prova é por `begin; … rollback;`.
- A recepção não lê saúde: `atende_saude()` (gestor, professor, nutricionista) e o mentor por `equipe_metodo()` com `aluno_no_metodo()`, a mesma regra de `avaliacoes_fisicas`.
- Consentimento por propósito, versionado, com a linha do hash em `hash_texto_consentimento` na migration da versão. Em sessão simulada, recusado (`trg_autorizacao_da_propria_pessoa`).
- Saída do aluno: `anonimizar_dados_do_aluno` apaga a leitura e retira a autorização; `excluir-aluno`, `anonimizar-aluno` e `encerramento-organizacao` apagam a pasta do bucket (`arquivosDoAluno.ts`).
- Tela nova por `paginaPreguicosa`; a biblioteca só por `import()` (`pacoteInicial.guarda`). Erro de consulta com `<ErroAoCarregar>`; carregando com `role="status"`; botão só de ícone com `aria-label`; cor de texto só por token; números por `decimal()`; datas por `dataBrasilia`; sorteio nunca por `Math.random()`.
- Imagem sobe reduzida (`reduzirImagem`).
- `types.ts`: os tipos novos escritos à mão no formato do gerado (o banco não recebe a migration nesta entrega); regenerar depois de aplicar.
- Central de Ajuda muda no mesmo PR (`npm run ajuda:indice`); registro em `docs/registro/produto.md`; `docs/SEGURANCA.md` com o CSP e o componente aberto.

## Decisões tomadas no plano (não cobertas pela especificação)

1. **Aluno menor e as fotos:** a autorização das fotos chama `exigir_liberacao_consentimento(aluno, 'fotos_postural')`. O fluxo do responsável ainda não tem esse propósito, então o menor fica sem guardar fotos até ele entrar no fluxo (pendência anotada). A leitura em si, para o menor, exige a liberação de `saude`, a mesma trava do dado de saúde.
2. **"Pelo termo na hora":** fica para depois. Nesta entrega o aluno autoriza pelo próprio app (Perfil → Privacidade, ou o cartão em Evolução), que ele tem na mão na hora da avaliação. O termo impresso pede o anexo assinado, como o da digital, e entra quando houver o pedido.
3. **Rosto "borrado":** pixelado (reduzir a região a 8 px e ampliar sem suavizar), porque o `ctx.filter = "blur()"` não existe no Safari de todos os iPhones.
4. **Revogar:** a função do banco retira a autorização, marca `fotos_guardadas = false` nas leituras e devolve os caminhos; o app do aluno apaga os arquivos (o aluno lê e apaga a própria pasta). A equipe só lê foto com a autorização vigente, então um arquivo que ficou para trás por falha de rede não aparece para ninguém além do aluno, e sai na saída.
5. **Divergência frente × costas em `%`:** o limite de 3 vale nas duas unidades (3° ou 3% do tronco).
6. **Modelo:** `pose_landmarker_full.task` em float16, versão 1, tem 9,4 MB (a especificação dizia 6 MB).
7. **WASM:** a 1.2.2 não traz mais a variante sem SIMD; vai só `vision_wasm_internal.{js,wasm}` (14,6 MB, uma vez, com cache de 1 ano).

## Foco da revisão

1. **Lado anatômico:** na foto de frente o lado esquerdo do aluno aparece à direita da imagem, e nas costas, à esquerda. Os lados saem dos pontos anatômicos, nunca da posição na imagem. → Tarefa 2.
2. **Ponto pouco visível vira "não medida", nunca zero.** → Tarefa 2.
3. **Ninguém edita nem apaga a leitura pela API; a recepção não lê; o menor sem liberação é recusado.** → Tarefa 6.
4. **Foto sem autorização não sai do aparelho**, e a que sai vai com o rosto pixelado. → Tarefas 6 e 10.
5. **A biblioteca de 14 MB nunca entra no pacote inicial**, e nada vem de CDN. → Tarefas 1 e 8.

---

## Mapa dos arquivos

| Arquivo | Responsabilidade |
|---|---|
| `public/modelos/pose/pose_landmarker_full-float16-v1.task` | O modelo completo, da fonte oficial |
| `public/modelos/pose/tasks-vision-1.2.2/vision_wasm_internal.{js,wasm}` | O WASM do pacote npm, com a versão no caminho |
| `src/lib/leituraPostural.ts` (+ `.test.ts`) | Regra pura |
| `src/lib/leituraPostural.guarda.test.ts` | Modelo no nosso domínio, biblioteca fora do pacote inicial, CSP, texto do aluno |
| `src/lib/consentimentoFotosPostural.ts` (+ `.test.ts`) | Texto, versão e hash do consentimento das fotos |
| `src/lib/motorPostural.ts` | Cola com o MediaPipe (carregar, ler, máscara) |
| `src/lib/fotoPostural.ts` | Canvas: pixelar o rosto, desenhar pontos (sem regra) |
| `supabase/migrations/20261470010000_leitura_postural.sql` | Tabelas, RLS, gatilhos, RPCs, bucket, Storage, saída |
| `src/components/admin/postural/LeituraPosturalAba.tsx` | A aba na avaliação física: histórico, comparação, nova leitura |
| `src/components/admin/postural/CapturaPostural.tsx` | Protocolo, as quatro fotos, checagem, revisão, gravação |
| `src/components/postural/DesenhoPostural.tsx` | Canvas com os pontos e as linhas (equipe e aluno) |
| `src/components/aluno/LeituraPosturalAluno.tsx` | O cartão em Evolução |
| `src/components/privacidade/ConsentimentoFotosPostural.tsx` | A autorização em Perfil → Privacidade |
| `src/content/ajuda/leitura-postural.md` | Artigo da Central |
| Modificar: `package.json`, `vercel.json`, `src/lib/cabecalhos.guarda.test.ts`, `src/lib/pacoteInicial.guarda.test.ts`, `src/lib/perfilSimulado.guarda.test.ts`, `src/lib/bucketsBanco.guarda.test.ts`, `scripts/migracao/02-depois-da-restauracao.sql`, `supabase/functions/{excluir-aluno,anonimizar-aluno,encerramento-organizacao}/index.ts`, `src/components/admin/AvaliacaoFisicaDialog.tsx`, `src/pages/app/AlunoEvolucao.tsx`, `src/pages/app/AlunoPerfil.tsx`, `src/integrations/supabase/types.ts`, `src/lib/ajuda/catalogo.ts`, `docs/SEGURANCA.md`, `docs/registro/produto.md` |

---

### Tarefa 1: a biblioteca, o modelo no nosso domínio e o CSP

**Arquivos:** `package.json`, `public/modelos/pose/…`, `vercel.json`, `src/lib/cabecalhos.guarda.test.ts`, criar `src/lib/leituraPostural.guarda.test.ts` (primeira parte).

**Produz:** os caminhos `/modelos/pose/pose_landmarker_full-float16-v1.task` e `/modelos/pose/tasks-vision-1.2.2/vision_wasm_internal.{js,wasm}`.

- [ ] Teste (falha): a guarda confere que os três arquivos existem em `public/modelos/pose/`, que a pasta do WASM tem a versão instalada do `package.json`, e que `vercel.json` manda `Cache-Control: public, max-age=31536000, immutable` para `/modelos/(.*)`. O `cabecalhos.guarda` passa a conferir o `script-src` **exato**: `'self'`, o hash do script do `index.html`, `'wasm-unsafe-eval'` e `https://challenges.cloudflare.com`.
- [ ] `npx vitest run src/lib/leituraPostural.guarda.test.ts src/lib/cabecalhos.guarda.test.ts` → falha.
- [ ] `npm install @mediapipe/tasks-vision@1.2.2 --save-exact`; copiar o WASM do pacote; baixar o modelo de `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task` (anotar o SHA-256 no registro); `vercel.json` com o cabeçalho de cache e `'wasm-unsafe-eval'` no `script-src`.
- [ ] Testes passam. Commit: `Leitura Postural: a biblioteca, o modelo no nosso domínio e o CSP com wasm-unsafe-eval`.

### Tarefa 2: a regra pura, medidas e faixas

**Arquivos:** criar `src/lib/leituraPostural.ts`, `src/lib/leituraPostural.test.ts`.

**Produz:**
```ts
export const VERSAO_REGRA = "1";
export const VISIBILIDADE_MINIMA = 0.7;
export type Vista = "frente" | "costas" | "perfil_direito" | "perfil_esquerdo";
export const VISTAS: readonly Vista[];
export type Ponto = { x: number; y: number; z?: number; visibility?: number };
export type LeituraVista = { pontos: Ponto[]; largura: number; altura: number };
export type Lado = "direito" | "esquerdo";
export type Faixa = "leve" | "moderado" | "acentuado";
export type ChaveMedida =
  | "desnivel_ombros" | "desnivel_quadril" | "inclinacao_cabeca" | "desvio_tronco"
  | "joelho_direito" | "joelho_esquerdo"
  | "cabeca_frente_direito" | "cabeca_frente_esquerdo"
  | "ombro_frente_direito" | "ombro_frente_esquerdo"
  | "hiperextensao_joelho_direito" | "hiperextensao_joelho_esquerdo";
export type Medida = {
  chave: ChaveMedida;
  situacao: "medida" | "nao_medida" | "conferir";
  valor: number | null;          // módulo, em graus ou % do tronco
  unidade: "graus" | "pct_tronco";
  faixa: Faixa | null;           // null: dentro do esperado (ou não medida/conferir)
  lado: Lado | null;             // o lado mais baixo, o lado do desvio ou o lado da vista
  direcao?: "dentro" | "fora";   // joelho
  motivo?: string;               // não medida ou conferir
};
export const FAIXAS: Record<string, Record<TipoMedida, readonly [number, number, number | null]>>; // por versão
export function classificar(tipo: TipoMedida, valor: number, versao?: string): Faixa | null;
export function medirLeitura(vistas: Partial<Record<Vista, LeituraVista>>, versao?: string): Medida[];
```

Pontos sintéticos: um esqueleto de pé, de frente, em pixels (`largura` 1000 × `altura` 2000), com as funções `girar(ponto, centro, graus)` e `comVisibilidade` no teste.

- [ ] Testes (falham): postura reta → nenhuma medida com faixa; ombro esquerdo 5° mais baixo → `desnivel_ombros` moderado, lado esquerdo, na frente e nas costas (a imagem espelhada); joelho direito 12° para dentro → `joelho_direito` moderado, `direcao: "dentro"`; perfil direito com a orelha 30° à frente do ombro → `cabeca_frente_direito` moderado; tornozelo pouco visível (0,5) → `joelho_direito` e `desnivel_quadril` não dependem dele, mas o joelho fica `nao_medida` com o motivo; frente 2° e costas 6° → `conferir`; vista que falta → `nao_medida` "a foto de costas não foi tirada"; a correção de proporção (pontos normalizados numa imagem 3:4 dão o mesmo ângulo que em pixels); `classificar` nas bordas (2 → leve, 1,99 → null, 7 → acentuado; hiperextensão 10,5 → moderado, sem acentuado).
- [ ] `npx vitest run src/lib/leituraPostural.test.ts` → falha.
- [ ] Implementar. Lados sempre pelos pontos anatômicos (índices do BlazePose: 7/8 orelhas, 11/12 ombros, 23/24 quadris, 25/26 joelhos, 27/28 tornozelos, 29/30 calcanhares). Frente e costas: valor assinado (positivo = lado esquerdo), média quando concordam, `conferir` quando divergem mais de 3.
- [ ] Testes passam. Commit: `Leitura Postural: a regra pura, medidas e faixas`.

### Tarefa 3: achados, os dois textos e a comparação

**Arquivos:** `src/lib/leituraPostural.ts`, `src/lib/leituraPostural.test.ts`, `src/lib/leituraPostural.guarda.test.ts` (texto do aluno).

**Produz:**
```ts
export type Achado = { chave: ChaveMedida; valor: number; unidade: Medida["unidade"]; faixa: Faixa; lado: Lado | null; direcao?: "dentro" | "fora"; textoEquipe: string; textoAluno: string };
export function textoEquipe(m: Medida): string;
export function textoAluno(m: Medida): string;
export function achadosDaLeitura(medidas: Medida[]): Achado[];
export const RODAPE_LEITURA = "Triagem feita por foto, conferida pelo seu professor. Não substitui avaliação médica ou fisioterapêutica.";
export const TOLERANCIA_COMPARACAO = 2;
export type Comparacao = { chave: ChaveMedida; situacao: "igual" | "melhorou" | "piorou"; anterior: number; atual: number; diferenca: number; textoEquipe: string; textoAluno: string | null };
export function compararLeituras(anterior: Medida[], atual: Medida[]): Comparacao[];
export const ROTULO_MEDIDA: Record<ChaveMedida, string>;
```
- [ ] Testes (falham): os três textos de exemplo da especificação ("Anteriorização da cabeça, 22° (leve), lado direito"; "Ombro esquerdo 5° mais baixo (moderado)"; "Valgo de joelho direito, 11° (moderado)", com os textos do aluno exatos); medida dentro do esperado não vira achado; `conferir` e `nao_medida` não viram achado; comparação: 22° → 21° é `igual`, 22° → 16° é `melhorou` ("a cabeça voltou 6°"), 4% → 8% é `piorou` sem texto do aluno; medida que falta numa das leituras não compara.
- [ ] Guarda (falha): todo texto do aluno (todas as medidas × faixas × lados × direções, a comparação e o rodapé) sem "diagnóstico", "lesão" nem "problema", e terminando com o que o treino faz.
- [ ] Implementar. Commit: `Leitura Postural: achados, os textos da equipe e do aluno, e a comparação`.

### Tarefa 4: a checagem da foto, a região do rosto e a silhueta (fase 1b)

**Arquivos:** `src/lib/leituraPostural.ts`, `src/lib/leituraPostural.test.ts`.

**Produz:**
```ts
export type ResultadoChecagem = { ok: true } | { ok: false; motivo: string };
export function checarFoto(vista: Vista, pessoas: Ponto[][]): ResultadoChecagem;
export function regiaoDoRosto(l: LeituraVista): { x: number; y: number; largura: number; altura: number } | null; // em px, com folga
export type Mascara = { largura: number; altura: number; dados: ArrayLike<number> }; // 0..1, linha a linha
export type LocalSilhueta = "pescoco" | "cintura" | "quadril" | "coxa" | "braco";
export type SilhuetaVista = { alturaPx: number; pxPorCm: number | null; locais: Partial<Record<LocalSilhueta, { px: number; cm: number | null }>> };
export function medirSilhueta(vista: Vista, l: LeituraVista, mascara: Mascara, alturaCm: number | null): SilhuetaVista | null;
```
- [ ] Testes (falham): nenhuma pessoa / duas pessoas → motivo; calcanhar fora (`y > 0,98` ou visibilidade baixa) → "os pés ficaram fora da foto"; cabeça cortada → "a cabeça ficou fora da foto"; a vista de frente com os ombros espelhados (é costas) → "parece a foto de costas"; perfil com os ombros afastados → "vire de lado"; a região do rosto cobre nariz, olhos e orelhas, com folga, e fica dentro da imagem; silhueta: uma máscara sintética retangular dá a largura certa em px e em cm com 170 cm, e `cm: null` sem altura.
- [ ] Implementar. Commit: `Leitura Postural: a checagem da foto, a região do rosto e as medidas da silhueta`.

### Tarefa 5: o texto do consentimento das fotos

**Arquivos:** criar `src/lib/consentimentoFotosPostural.ts` e `.test.ts`.

**Produz:** `VERSAO_CONSENTIMENTO_FOTOS_POSTURAL = "2026-11-25"`, `TITULO_CONSENTIMENTO_FOTOS_POSTURAL`, `TEXTO_CONSENTIMENTO_FOTOS_POSTURAL: string[]`, `textoCanonicoFotosPostural(): string` (título e parágrafos, um por linha, como `textoCanonico()`).
- [ ] Teste (falha): a versão é a de `versao_consentimento_fotos_postural()` na última migration que a define, e o SHA-256 do texto está em `hash_texto_consentimento` como `'fotos_postural@<versão>'` (o teste falha até a Tarefa 6).
- [ ] Implementar o texto: o que fica (foto reduzida, rosto pixelado), para quê (comparar antes e depois), quem vê (o aluno e quem atende a saúde dele), onde (Brasil), até quando (até retirar ou sair), e que retirar apaga as fotos e mantém as medidas.
- [ ] Commit junto da Tarefa 6 (o teste só passa com a migration).

### Tarefa 6: a migration

**Arquivo:** `supabase/migrations/20261470010000_leitura_postural.sql`; modificar `src/integrations/supabase/types.ts`, `scripts/migracao/02-depois-da-restauracao.sql`, `src/lib/bucketsBanco.guarda.test.ts`, `src/lib/perfilSimulado.guarda.test.ts`.

**Produz (banco):**
- `versao_consentimento_fotos_postural()`; `hash_texto_consentimento()` com a linha `fotos_postural@2026-11-25`.
- `aluno_consentimento_fotos_postural` (id, organization_id, aluno_id, versao_texto, texto_sha256, user_agent, aceito_em, revogado_em, revogado_por, created_at): leitura pelo aluno, por `atende_saude` e pelo mentor; sem inclusão, alteração e exclusão pela API (só pelas RPCs); `"duas etapas"`; `trg_autorizacao_da_propria_pessoa`; um ativo por aluno.
- `aluno_autorizou_fotos_postural(_aluno_id) → boolean`; `consentir_fotos_postural(_aluno_id) → uuid` (só o próprio aluno, duas etapas, `exigir_liberacao_consentimento(…, 'fotos_postural')`, carimba data, versão, hash e navegador); `revogar_fotos_postural(_aluno_id) → setof text` (só o próprio aluno; retira, marca `fotos_guardadas = false`, devolve os caminhos para apagar).
- `leituras_posturais` como na especificação: leitura igual à de `avaliacoes_fisicas`; inclusão por `atende_saude` ou pelo mentor do aluno do Método, com a academia do aluno e `feita_por = auth.uid()`; **sem** alteração e exclusão (`revoke update, delete`); `"duas etapas"`. Gatilho `trg_carimbar_leitura_postural` (before insert, `security definer`): carimba `feita_em`; exige a liberação de `saude` do menor; recusa `fotos_guardadas` sem autorização; recusa `avaliacao_id` de outro aluno.
- Bucket privado `avaliacao-postural` (2 MB, só JPEG), caminho `org/aluno/leitura/vista.jpg`; `pode_ver_foto_postural`, `pode_gravar_foto_postural`, `pode_apagar_foto_postural`; as três regras de `storage.objects` ganham o bucket.
- `anonimizar_dados_do_aluno`: a mesma de `20261469010000`, mais a retirada da autorização e o `delete` da leitura.
- O bloco idempotente que tira o EXECUTE das funções de gatilho.

- [ ] Rodar as guardas que leem migrations (falham ou passam conforme a tabela nova): `saidaDoAluno`, `duasEtapasNoBanco`, `rlsSemRegra`, `bucketsBanco`, `migrations`, `historicoBanco`, `provaDoConsentimento`, `textosConsentimento`, `colunasConsultas`, `consentimentoFotosPostural.test`.
- [ ] Escrever a migration e o roteiro de reconstrução (bucket e regras), os tipos à mão.
- [ ] **Banco, em transação desfeita** (`mcp__supabase__execute_sql`, `begin; <migration> ; <cenários> ; rollback;` ou `raise exception` no fim): com uma academia, um gestor, uma recepção, um aluno adulto, um aluno do Método e um menor temporários dentro da transação, e `set local role authenticated` com `request.jwt.claims`:
  - a recepção não lê; o aluno lê a dele e não a de outro; o mentor lê a do aluno do Método;
  - ninguém edita nem apaga (42501);
  - o menor sem liberação é recusado; `fotos_guardadas` sem autorização é recusado;
  - o consentimento carimba versão e hash; a revogação devolve os caminhos e desmarca as fotos;
  - a anonimização apaga a leitura.
- [ ] Commit: `Leitura Postural: a tabela, o consentimento das fotos, o bucket e a saída do aluno`.

### Tarefa 7: a saída do aluno apaga a pasta

**Arquivos:** `supabase/functions/excluir-aluno/index.ts`, `supabase/functions/anonimizar-aluno/index.ts`, `supabase/functions/encerramento-organizacao/index.ts`; teste em `src/lib/leituraPostural.guarda.test.ts`.
- [ ] Guarda (falha): as três funções têm `"avaliacao-postural"` na lista de buckets.
- [ ] Implementar; `npm run check:funcoes` (o `deno check`). Publicar as funções fica para depois da migration aplicada (pendência).
- [ ] Commit: `Leitura Postural: a saída do aluno apaga as fotos da avaliação postural`.

### Tarefa 8: o motor

**Arquivos:** criar `src/lib/motorPostural.ts`; modificar `src/lib/pacoteInicial.guarda.test.ts`, `src/lib/leituraPostural.guarda.test.ts`.

**Produz:**
```ts
export const ARQUIVOS_POSE = { wasmLoaderPath: string; wasmBinaryPath: string; modelo: string };
export type ResultadoMotor = { pessoas: Ponto[][]; mascara: Mascara | null };
export type MotorPostural = { ler(imagem: ImageBitmap | HTMLCanvasElement): ResultadoMotor; fechar(): void };
export function aparelhoSuportaLeitura(): boolean; // WebAssembly
export async function carregarMotor(): Promise<MotorPostural>; // GPU, cai para CPU; erro com mensagem para a tela
```
- [ ] Guarda (falha): nenhum arquivo de `src/` importa `@mediapipe/tasks-vision` de forma estática (só `import type` e `import()`); `ARQUIVOS_POSE` começa com `/modelos/pose/` e aponta para arquivos que existem; nenhum `http` no motor; a biblioteca na lista `NUNCA_NO_INICIAL`.
- [ ] Implementar (`numPoses: 2` para saber se há mais de uma pessoa, `runningMode: "IMAGE"`, `outputSegmentationMasks: true`, a máscara copiada para `Float32Array`).
- [ ] Commit: `Leitura Postural: o motor, carregado só na tela da leitura`.

### Tarefa 9: o desenho e o rosto pixelado

**Arquivos:** criar `src/lib/fotoPostural.ts`, `src/components/postural/DesenhoPostural.tsx`.

**Produz:** `pixelarRegiao(ctx, regiao, blocos = 8)`, `fotoComRostoPixelado(imagem, leitura): Promise<Blob>` (passa por `reduzirImagem`), `LIGACOES_POSE` (as linhas desenhadas), `<DesenhoPostural leitura={LeituraVista} imagem?={CanvasImageSource | string | null} rotulo="…" />` (canvas com os pontos usados e as linhas; sem imagem, a silhueta de pontos sobre fundo do tema; `role="img"` e `aria-label`).
- [ ] Teste de componente leve (`DesenhoPostural` renderiza com `aria-label`); a regra da região já está provada na Tarefa 4.
- [ ] Commit: `Leitura Postural: o desenho dos pontos e o rosto pixelado`.

### Tarefa 10: a captura guiada, a revisão e a gravação (equipe)

**Arquivos:** criar `src/components/admin/postural/CapturaPostural.tsx`, `src/components/admin/postural/LeituraPosturalAba.tsx`; modificar `src/components/admin/AvaliacaoFisicaDialog.tsx` (aba nova por `paginaPreguicosa`).

Fluxo: protocolo na tela → quatro cartões de vista com `<input type="file" accept="image/*" capture="environment">` → `reduzirImagem` (1280 px, JPEG) → `createImageBitmap` → `motor.ler` → `checarFoto` (motivo e "Tirar de novo") → revisão (`DesenhoPostural` por vista, lista de achados com "Descartar" e o motivo, os itens `conferir` e `nao_medida` com o motivo, observação) → gravar a linha (`medidas` por vista e no resumo, `achados`, `descartados`, `pontos`, `silhueta`, `fotos_guardadas`, `avaliacao_id` da avaliação de hoje) → só depois, se autorizado, subir as fotos com o rosto pixelado. Erros: modelo que não carregou ("conecte e tente de novo"), aparelho sem WASM ("use outro aparelho"), falha na gravação (toast com a mensagem do banco).

A aba lista as leituras (`<ErroAoCarregar>` no erro), mostra a última com os achados (texto da equipe) e a comparação com a anterior, inclusive o que piorou, com a sugestão de conversa.
- [ ] Teste de componente: a aba mostra o erro da consulta com `ErroAoCarregar`, o estado vazio, e a comparação com "piorou" para a equipe.
- [ ] Commit: `Leitura Postural: a captura guiada, a revisão e a gravação`.

### Tarefa 11: o aluno vê, e autoriza as fotos

**Arquivos:** criar `src/components/aluno/LeituraPosturalAluno.tsx`, `src/components/privacidade/ConsentimentoFotosPostural.tsx`; modificar `src/pages/app/AlunoEvolucao.tsx`, `src/pages/app/AlunoPerfil.tsx`.
- [ ] Teste de componente: o cartão do aluno mostra só os achados na linguagem dele, o rodapé, e da comparação só "melhorou" e "igual".
- [ ] Implementar. A autorização usa `emPerfilSimulado()` e `<AvisoPerfilSimulado />`, e a guarda do perfil simulado passa a conhecer as duas RPCs novas. Revogar apaga os arquivos pelos caminhos que a RPC devolve.
- [ ] Commit: `Leitura Postural: o aluno vê a leitura em Evolução e autoriza as fotos`.

### Tarefa 12: documentação

**Arquivos:** `src/content/ajuda/leitura-postural.md`, `src/lib/ajuda/catalogo.ts`, `npm run ajuda:indice`; `docs/SEGURANCA.md` (CSP com `'wasm-unsafe-eval'` e o motivo; o MediaPipe como componente aberto, Apache 2.0, que não recebe dado); `docs/registro/produto.md` (seção com o porquê, os desvios, o defeito plantado e a linha "Conferido").
- [ ] Commit: `Leitura Postural: Central de Ajuda, segurança e registro`.

### Tarefa 13: a prova final

- [ ] Defeito plantado: trocar a faixa moderada de `desnivel_ombros` (4 → 5) e ver `leituraPostural.test.ts` falhar; desfazer.
- [ ] `npx vitest run` e `npm run check` (só erro reprova).
- [ ] Conferir no banco que nada ficou: `leituras_posturais` e o bucket não existem em produção.

## Comandos de prova

- `npx vitest run src/lib/leituraPostural.test.ts src/lib/leituraPostural.guarda.test.ts src/lib/consentimentoFotosPostural.test.ts`
- `npx vitest run src/lib/saidaDoAluno.guarda.test.ts src/lib/duasEtapasNoBanco.guarda.test.ts src/lib/bucketsBanco.guarda.test.ts src/lib/cabecalhos.guarda.test.ts src/lib/pacoteInicial.guarda.test.ts`
- `npx vitest run` e `npm run check`
- Banco: a migration e os cenários em `begin; … rollback;` pelo `execute_sql`.
- Tela (depois da migration aplicada, fora desta entrega): na Ponto Alto, no celular, quatro fotos reais de uma pessoa da equipe, cada vista duas vezes, para medir a repetição (meta ±2°).
