/**
 * O CSV do garimpo de academias (`academias-brasil-<data>.csv`, separado por
 * `;`, em UTF-8 com BOM) vira o lote que a Prospecção sobe ao Prime
 * (docs/INTEGRACAO_PRIME.md, 24/11/2026). Tudo no navegador: o arquivo não
 * sai da máquina, só o lote filtrado vai ao Prime.
 */

export type EmpresaPrime = {
  cnpj: string;
  nome: string;
  telefone: string;
  celular: boolean;
  telefone2?: string;
  cidade?: string;
  bairro?: string;
  segmento?: string;
  email?: string;
};

export type LinhaDoGarimpo = EmpresaPrime & { uf: string | null; perfil: string | null };

/** Lê um CSV separado por `;`, com aspas, sem o BOM. */
export function lerCsv(texto: string, separador = ";"): string[][] {
  const t = texto.replace(/^\uFEFF/, "");
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          campo += '"';
          i++;
        } else aspas = false;
      } else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === separador) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo);
      if (linha.some((x) => x.trim())) linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  linha.push(campo);
  if (linha.some((x) => x.trim())) linhas.push(linha);
  return linhas;
}

const soDigitos = (v: string | undefined) => (v ?? "").replace(/\D/g, "");

/** O primeiro número de um campo que pode trazer vários ("11 99999-0000 / 11 98888-0000"). */
export function primeiroTelefone(campo: string | undefined): string | null {
  for (const parte of (campo ?? "").split(/[,/|]| e /)) {
    const d = soDigitos(parte);
    if (d.length >= 10 && d.length <= 13) return d;
  }
  return null;
}

/**
 * O telefone que vai para a Roberta: o primeiro celular, marcado como celular,
 * porque ela pede o WhatsApp no mesmo número. Sem celular, o `Telefone 1`, e o
 * `Telefone 2` vai em `telefone2`.
 */
export function escolherTelefone(celulares: string | undefined, tel1: string | undefined, tel2: string | undefined) {
  const cel = primeiroTelefone(celulares);
  if (cel) return { telefone: cel, celular: true as const };
  const fixo = primeiroTelefone(tel1);
  if (!fixo) return null;
  const segundo = primeiroTelefone(tel2);
  return { telefone: fixo, celular: false as const, ...(segundo && segundo !== fixo ? { telefone2: segundo } : {}) };
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Converte as linhas do CSV (a primeira é o cabeçalho). Linha sem CNPJ, nome ou telefone fica de fora e é contada. */
export function linhasDoGarimpo(tabela: string[][]): { linhas: LinhaDoGarimpo[]; semTelefone: number; invalidas: number } {
  const [cabecalho, ...resto] = tabela;
  if (!cabecalho) return { linhas: [], semTelefone: 0, invalidas: 0 };
  const indice = new Map(cabecalho.map((c, i) => [semAcento(c), i]));
  const col = (linha: string[], nome: string) => {
    const i = indice.get(semAcento(nome));
    const v = i === undefined ? "" : (linha[i] ?? "").trim();
    return v || undefined;
  };
  const linhas: LinhaDoGarimpo[] = [];
  let semTelefone = 0;
  let invalidas = 0;
  for (const l of resto) {
    const cnpj = soDigitos(col(l, "CNPJ"));
    const nome = col(l, "Nome fantasia") ?? col(l, "Razão social");
    if (cnpj.length !== 14 || !nome) {
      invalidas++;
      continue;
    }
    const tel = escolherTelefone(col(l, "Celular (provável WhatsApp)"), col(l, "Telefone 1"), col(l, "Telefone 2"));
    if (!tel) {
      semTelefone++;
      continue;
    }
    const email = col(l, "E-mail");
    linhas.push({
      cnpj,
      nome: nome.slice(0, 200),
      ...tel,
      ...(col(l, "Município") ? { cidade: col(l, "Município") } : {}),
      ...(col(l, "Bairro") ? { bairro: col(l, "Bairro") } : {}),
      ...(col(l, "Tipo") ? { segmento: col(l, "Tipo") } : {}),
      ...(email && email.includes("@") ? { email } : {}),
      uf: col(l, "UF")?.toUpperCase() ?? null,
      perfil: col(l, "Perfil") ?? null,
    });
  }
  return { linhas, semTelefone, invalidas };
}

export const PERFIL_REDE = "Rede ou franquia";

export type FiltroGarimpo = { uf: string | null; cidade: string | null; tirarRedes: boolean };

/** UF e cidade (comece por um recorte pequeno) e, por padrão, sem as redes e franquias: o sistema delas vem da franqueadora. */
export function filtrarGarimpo(linhas: LinhaDoGarimpo[], f: FiltroGarimpo): LinhaDoGarimpo[] {
  const cidade = f.cidade ? semAcento(f.cidade) : null;
  return linhas.filter(
    (l) =>
      (!f.uf || l.uf === f.uf.toUpperCase()) &&
      (!cidade || semAcento(l.cidade ?? "") === cidade) &&
      !(f.tirarRedes && l.perfil && semAcento(l.perfil) === semAcento(PERFIL_REDE)),
  );
}

/** O que vai ao Prime: sem a UF e o perfil, que só servem ao filtro. */
export function paraOPrime(l: LinhaDoGarimpo): EmpresaPrime {
  const { uf: _uf, perfil: _perfil, ...empresa } = l;
  return empresa;
}

/** Lotes de até `tamanho` (o Prime aceita 1000 por envio). */
export function emLotes<T>(itens: T[], tamanho = 1000): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}
