// Backup local diário, cifrado (docs/SEGURANCA.md, seção 12), até o Supabase Pro
// entrar e depois como a cópia fora do provedor enquanto a da AWS não existe.
//
//   ARKE_CHAVES=<arquivo de chaves> ARKE_BACKUP_PASTA=<pasta> \
//     node scripts/backup/backup-local.mjs            # faz a cópia do dia
//     node scripts/backup/backup-local.mjs verificar  # abre a cópia mais nova e confere o manifesto
//
// O que copia: os dados de cada tabela do esquema public, os usuários do login
// (auth.users e auth.identities) e os arquivos de cada bucket do Storage. A
// estrutura do banco não entra: ela se reconstrói do repositório
// (supabase/historico, scripts/migracao). Os dados saem pela API de
// gerenciamento (o token sbp_ do arquivo de chaves) e os arquivos pela chave de
// serviço, achada no arquivo pelo papel do JWT.
//
// Formato: linhas JSON, em gzip, cifradas com AES-256-GCM e a chave derivada da
// frase por scrypt. Cabeçalho "ARKEBK1", o sal (16 bytes) e o IV (12); no fim, a
// etiqueta (16). Sem a frase, a cópia não abre. Guarda as 30 mais novas.
//
// Limite: as tabelas são lidas uma a uma, sem uma transação só; a cópia não é um
// retrato do mesmo instante (o backup do Supabase Pro é). ponytail: basta para a
// fase de hoje (82 MB); a cópia na AWS, com pg_dump, substitui.
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { createWriteStream, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { createGzip, gunzipSync } from "node:zlib";
import { sql as sqlUmaVez } from "../prontidao/banco.mjs";

// A API de gerenciamento às vezes responde 502: tenta de novo, com espera crescente.
async function sql(consulta) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      return await sqlUmaVez(consulta);
    } catch (e) {
      if (tentativa >= 4) throw e;
      await new Promise((ok) => setTimeout(ok, tentativa * 15_000));
    }
  }
}

const PROJETO = "lzyxqjibkfblrrjboylp";
const URL_API = `https://${PROJETO}.supabase.co`;
// A frase: do ambiente, ou da linha "ARKE_BACKUP_SENHA=..." do arquivo de chaves.
const SENHA =
  process.env.ARKE_BACKUP_SENHA ??
  /^ARKE_BACKUP_SENHA=(.+)$/m.exec(readFileSync(process.env.ARKE_CHAVES ?? "", "utf8"))?.[1]?.trim();
const PASTA = process.env.ARKE_BACKUP_PASTA;
const GUARDAR = 30;
const LOTE = 2000;
if (!SENHA || SENHA.length < 20) throw new Error("Defina ARKE_BACKUP_SENHA (20 caracteres ou mais).");
if (!PASTA) throw new Error("Defina ARKE_BACKUP_PASTA.");

const chave = (sal) => scryptSync(SENHA, sal, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

function chaveDeServico() {
  const texto = readFileSync(process.env.ARKE_CHAVES ?? "", "utf8");
  for (const jwt of texto.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g) ?? []) {
    try {
      const p = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString());
      if (p.role === "service_role" && p.ref === PROJETO) return jwt;
    } catch {
      /* não é JWT */
    }
  }
  throw new Error("Chave de serviço não encontrada no arquivo de chaves.");
}

async function linhas(consulta) {
  const r = await sql(`select coalesce(json_agg(x), '[]'::json) as j from (${consulta}) x`);
  return r[0].j;
}

async function fazer() {
  mkdirSync(PASTA, { recursive: true });
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const destino = join(PASTA, `arkefit-${hoje}.bak`);
  // Grava num provisório e só troca no fim: uma cópia que falha não apaga a boa do dia.
  const provisorio = `${destino}.parcial`;
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chave(sal), iv);
  const arquivo = createWriteStream(provisorio);
  arquivo.write(Buffer.concat([Buffer.from("ARKEBK1"), sal, iv]));
  const gz = createGzip();
  gz.pipe(cifra).pipe(arquivo, { end: false });
  const escrever = (obj) => new Promise((ok) => (gz.write(JSON.stringify(obj) + "\n") ? ok() : gz.once("drain", ok)));
  const manifesto = { feito_em: new Date().toISOString(), tabelas: {}, auth: {}, arquivos: 0 };

  const tabelas = (await sql(`select table_name as t from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`)).map((l) => l.t);
  for (const t of tabelas) {
    let n = 0;
    for (let de = 0; ; de += LOTE) {
      const lote = await linhas(`select * from public."${t}" order by ctid limit ${LOTE} offset ${de}`);
      if (lote.length) await escrever({ tipo: "tabela", nome: t, linhas: lote });
      n += lote.length;
      if (lote.length < LOTE) break;
    }
    manifesto.tabelas[t] = n;
  }
  for (const t of ["users", "identities"]) {
    const todas = await linhas(`select * from auth."${t}"`);
    await escrever({ tipo: "auth", nome: t, linhas: todas });
    manifesto.auth[t] = todas.length;
  }

  const servico = chaveDeServico();
  const objetos = await sql(`select bucket_id as b, name as n from storage.objects order by 1, 2`);
  for (const { b, n } of objetos) {
    const r = await fetch(`${URL_API}/storage/v1/object/${b}/${n.split("/").map(encodeURIComponent).join("/")}`, {
      headers: { Authorization: `Bearer ${servico}`, apikey: servico },
      signal: AbortSignal.timeout(60_000),
    });
    if (!r.ok) throw new Error(`Arquivo ${b}/${n}: ${r.status}`);
    await escrever({ tipo: "arquivo", bucket: b, caminho: n, base64: Buffer.from(await r.arrayBuffer()).toString("base64") });
    manifesto.arquivos++;
  }

  await escrever({ tipo: "fim", manifesto });
  await new Promise((ok, erro) => {
    cifra.on("end", ok).on("error", erro);
    gz.end();
  });
  await new Promise((ok) => arquivo.end(cifra.getAuthTag(), ok));
  renameSync(provisorio, destino);

  const copias = readdirSync(PASTA).filter((f) => /^arkefit-\d{4}-\d{2}-\d{2}\.bak$/.test(f)).sort();
  for (const velha of copias.slice(0, -GUARDAR)) rmSync(join(PASTA, velha));
  const totalLinhas = Object.values(manifesto.tabelas).reduce((a, b) => a + b, 0);
  console.log(`${destino}: ${tabelas.length} tabelas, ${totalLinhas} linhas, ${manifesto.auth.users} usuários, ${manifesto.arquivos} arquivos, ${(statSync(destino).size / 1e6).toFixed(1)} MB`);
}

function verificar() {
  const copias = readdirSync(PASTA).filter((f) => /^arkefit-.*\.bak$/.test(f)).sort();
  if (!copias.length) throw new Error("Nenhuma cópia na pasta.");
  const bruto = readFileSync(join(PASTA, copias.at(-1)));
  if (bruto.subarray(0, 7).toString() !== "ARKEBK1") throw new Error("Não é uma cópia da ArkeFit.");
  const decifra = createDecipheriv("aes-256-gcm", chave(bruto.subarray(7, 23)), bruto.subarray(23, 35));
  decifra.setAuthTag(bruto.subarray(-16));
  const texto = gunzipSync(Buffer.concat([decifra.update(bruto.subarray(35, -16)), decifra.final()])).toString();
  const contado = { tabelas: {}, auth: {}, arquivos: 0 };
  let manifesto = null;
  for (const l of texto.split("\n").filter(Boolean)) {
    const o = JSON.parse(l);
    if (o.tipo === "tabela") contado.tabelas[o.nome] = (contado.tabelas[o.nome] ?? 0) + o.linhas.length;
    if (o.tipo === "auth") contado.auth[o.nome] = o.linhas.length;
    if (o.tipo === "arquivo") contado.arquivos++;
    if (o.tipo === "fim") manifesto = o.manifesto;
  }
  if (!manifesto) throw new Error("Cópia sem o fim: incompleta.");
  for (const [t, n] of Object.entries(manifesto.tabelas)) if ((contado.tabelas[t] ?? 0) !== n) throw new Error(`Tabela ${t}: ${contado.tabelas[t] ?? 0} de ${n}.`);
  if (contado.arquivos !== manifesto.arquivos) throw new Error(`Arquivos: ${contado.arquivos} de ${manifesto.arquivos}.`);
  console.log(`${copias.at(-1)} abre e confere: ${Object.keys(manifesto.tabelas).length} tabelas, ${manifesto.auth.users} usuários, ${manifesto.arquivos} arquivos (feita em ${manifesto.feito_em}).`);
}

if (process.argv[2] === "verificar") verificar();
else await fazer();
