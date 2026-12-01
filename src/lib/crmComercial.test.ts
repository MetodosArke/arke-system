import { describe, expect, it } from "vitest";
import {
  acharDuplicado,
  combinaBusca,
  FORMULARIO_VAZIO,
  ORIGENS_MANUAIS,
  linkDoMapaMetodo,
  leticiaCuidando,
  motivoSemAcionar,
  normalizarTelefone,
  numerosDoPipeline,
  tempoNaEtapa,
  validarLead,
} from "./crmComercial";

describe("validarLead", () => {
  const base = { ...FORMULARIO_VAZIO, academia: "  Academia   Forte ", telefone: "+55 (11) 98888-7777" };

  it("limpa e normaliza o que vai ao banco", () => {
    const r = validarLead({ ...base, email: " Dono@Forte.COM ", uf: "sp", nome: "" });
    expect(r).toEqual({
      ok: true,
      dados: expect.objectContaining({
        academia: "Academia Forte",
        telefone: "11988887777",
        email: "dono@forte.com",
        uf: "SP",
        nome: null,
        origem: "whatsapp",
      }),
    });
  });

  it("nasce na frente academia; a academia é obrigatória só nela", () => {
    expect(FORMULARIO_VAZIO.frente).toBe("academia");
    const pf = { ...FORMULARIO_VAZIO, frente: "pessoa_fisica", nome: "Maria Souza", telefone: "11988887777" };
    expect(validarLead(pf)).toEqual({ ok: true, dados: expect.objectContaining({ frente: "pessoa_fisica", academia: null, nome: "Maria Souza" }) });
    expect(validarLead({ ...pf, nome: "" })).toMatchObject({ ok: false, erro: expect.stringContaining("nome da pessoa") });
    expect(validarLead({ ...base, frente: "academia", academia: "" })).toMatchObject({ ok: false });
    expect(validarLead({ ...base, frente: "outra" })).toMatchObject({ ok: false, erro: expect.stringContaining("frente") });
  });

  it("o tipo do negócio só na academia, o CREF só no profissional", () => {
    const academia = validarLead({ ...base, tipo_negocio: "box", registro_profissional: "123456-G/SP" });
    expect(academia).toEqual({ ok: true, dados: expect.objectContaining({ tipo_negocio: "box", registro_profissional: null }) });
    const prof = validarLead({ ...base, frente: "profissional", academia: "", nome: "João Personal", tipo_negocio: "box", registro_profissional: " 123456-G/SP " });
    expect(prof).toEqual({ ok: true, dados: expect.objectContaining({ tipo_negocio: null, registro_profissional: "123456-G/SP", academia: null }) });
    expect(validarLead({ ...base, tipo_negocio: "loja" })).toMatchObject({ ok: false });
  });

  it("o responsável, a apresentação e o valor mensal", () => {
    const r = validarLead({ ...base, responsavel_id: "u1", apresentacao_em: "2026-12-01T10:00", valor_mensal: "1.299,90" });
    expect(r.ok && r.dados.responsavel_id).toBe("u1");
    expect(r.ok && r.dados.valor_mensal).toBe(1299.9);
    expect(r.ok && r.dados.apresentacao_em).toBe(new Date("2026-12-01T10:00").toISOString());
    expect(validarLead({ ...base }).ok && validarLead({ ...base })).toMatchObject({ dados: { responsavel_id: null, apresentacao_em: null, valor_mensal: null } });
    expect(validarLead({ ...base, valor_mensal: "abc" })).toMatchObject({ ok: false, erro: expect.stringContaining("valor") });
  });

  it("exige a academia e um jeito de falar com ela", () => {
    expect(validarLead({ ...base, academia: "" })).toMatchObject({ ok: false, erro: expect.stringContaining("academia") });
    expect(validarLead({ ...base, telefone: "", email: "" })).toMatchObject({ ok: false, erro: expect.stringContaining("WhatsApp ou o e-mail") });
    expect(validarLead({ ...base, telefone: "", email: "so@email.com" }).ok).toBe(true);
  });

  it("recusa telefone sem DDD, e-mail torto e UF errada", () => {
    expect(validarLead({ ...base, telefone: "98888777" })).toMatchObject({ ok: false });
    expect(validarLead({ ...base, email: "dono@forte" })).toMatchObject({ ok: false, erro: "Confira o e-mail." });
    expect(validarLead({ ...base, uf: "São" })).toMatchObject({ ok: false });
  });

  it("não deixa anotar um contato de site à mão", () => {
    expect(validarLead({ ...base, origem: "site" })).toMatchObject({ ok: false });
  });

  it("na edição de um contato do site, o canal vem fixo e continua site", () => {
    const r = validarLead({ ...base, origem: "whatsapp" }, "site");
    expect(r.ok && r.dados.origem).toBe("site");
  });

  it("prospecção exige dizer onde o contato foi achado", () => {
    expect(validarLead({ ...base, origem: "prospeccao" })).toMatchObject({ ok: false, erro: expect.stringContaining("onde encontrou") });
    expect(validarLead({ ...base, origem: "prospeccao", origem_detalhe: "Google Maps" }).ok).toBe(true);
  });
});

describe("normalizarTelefone", () => {
  it.each([
    ["(11) 98888-7777", "11988887777"],
    ["+55 11 98888-7777", "11988887777"],
    ["5511988887777", "11988887777"],
    ["11 3333-4444", "1133334444"],
  ])("%s → %s", (entrada, saida) => expect(normalizarTelefone(entrada)).toBe(saida));
});

describe("acharDuplicado", () => {
  const existentes = [
    { id: "1", academia: "Forte", telefone: "5511988887777", email: "dono@forte.com", status: "novo" },
    { id: "2", academia: "Leve", telefone: null, email: "oi@leve.com", status: "ganho" },
  ];

  it("acha pelo fim do telefone, com ou sem o 55", () => {
    expect(acharDuplicado({ telefone: "11988887777", email: null }, existentes)?.id).toBe("1");
  });

  it("acha pelo e-mail sem diferenciar maiúsculas", () => {
    expect(acharDuplicado({ telefone: null, email: "OI@leve.com" }, existentes)?.id).toBe("2");
  });

  it("não acusa o próprio contato em edição, nem telefone curto", () => {
    expect(acharDuplicado({ telefone: "11988887777", email: null }, existentes, "1")).toBeNull();
    expect(acharDuplicado({ telefone: "7777", email: null }, existentes)).toBeNull();
  });
});

describe("Letícia no cartão", () => {
  const ligada = { ativo: true, outrasOrigens: true };
  const zap = { origem: "whatsapp", status: "novo", email: "a@b.com", agente_acionado_em: null, agente_parou_em: null };

  it("pode acionar um contato de WhatsApp em Novos com e-mail", () => {
    expect(motivoSemAcionar(zap, ligada)).toBeNull();
  });

  it("diz o que falta em cada caso, na ordem das recusas do banco", () => {
    expect(motivoSemAcionar({ ...zap, origem: "site" }, ligada)).toContain("sozinho");
    expect(motivoSemAcionar({ ...zap, agente_acionado_em: "2026-09-30T10:00:00Z" }, ligada)).toContain("já foi acionada");
    expect(motivoSemAcionar({ ...zap, status: "qualificacao" }, ligada)).toContain("Novos");
    expect(motivoSemAcionar({ ...zap, email: null }, ligada)).toContain("Sem e-mail");
    expect(motivoSemAcionar({ ...zap, agente_parou_em: "2026-09-30T10:00:00Z" }, ligada)).toContain("não receber");
    expect(motivoSemAcionar(zap, { ativo: false, outrasOrigens: true })).toContain("desligada");
    expect(motivoSemAcionar(zap, { ativo: true, outrasOrigens: false })).toContain("Política");
  });

  it("cuida sozinha do site em Novos; dos outros canais, só se acionada", () => {
    expect(leticiaCuidando({ ...zap, origem: "site" }, ligada)).toBe(true);
    expect(leticiaCuidando(zap, ligada)).toBe(false);
    expect(leticiaCuidando({ ...zap, agente_acionado_em: "2026-09-30T10:00:00Z" }, ligada)).toBe(true);
    expect(leticiaCuidando({ ...zap, origem: "site", status: "qualificacao" }, ligada)).toBe(false);
    expect(leticiaCuidando({ ...zap, origem: "site" }, { ativo: false, outrasOrigens: true })).toBe(false);
  });
});

describe("numerosDoPipeline", () => {
  const agora = Date.parse("2026-09-30T12:00:00Z");
  const ha = (d: number) => new Date(agora - d * 86_400_000).toISOString();

  it("conta aberto, novos, demos, ganhos em 30 dias e a conversão em 90 dias", () => {
    const n = numerosDoPipeline(
      [
        { status: "novo", status_desde: ha(1) },
        { status: "novo", status_desde: ha(2) },
        { status: "demonstracao", status_desde: ha(3) },
        { status: "ganho", status_desde: ha(10) },
        { status: "ganho", status_desde: ha(60) },
        { status: "perdido", status_desde: ha(20) },
        { status: "perdido", status_desde: ha(200) },
      ],
      agora,
    );
    expect(n).toEqual({ abertos: 3, novos: 2, demos: 1, ganhos30: 1, conversao90: 67 });
  });

  it("sem fechados, a conversão fica em branco, e não em zero", () => {
    expect(numerosDoPipeline([{ status: "novo", status_desde: ha(1) }], agora).conversao90).toBeNull();
  });
});

describe("tempoNaEtapa e busca", () => {
  const agora = Date.parse("2026-09-30T12:00:00Z");
  it("conta os dias na etapa", () => {
    expect(tempoNaEtapa("2026-09-30T08:00:00Z", agora)).toBe("hoje");
    expect(tempoNaEtapa("2026-09-29T08:00:00Z", agora)).toBe("há 1 dia");
    expect(tempoNaEtapa("2026-09-18T12:00:00Z", agora)).toBe("há 12 dias");
  });

  it("busca sem acento e pelo telefone", () => {
    const lead = { academia: "Academia Fênix", nome: "João", cidade: "São Paulo", email: null, telefone: "11988887777" };
    expect(combinaBusca(lead, "fenix")).toBe(true);
    expect(combinaBusca(lead, "sao paulo")).toBe(true);
    expect(combinaBusca(lead, "8888")).toBe(true);
    expect(combinaBusca(lead, "leve")).toBe(false);
  });
});

describe("o Mapa ARKE do Método direto no Pipeline", () => {
  const pf = { ...FORMULARIO_VAZIO, frente: "pessoa_fisica", nome: "Maria Souza", telefone: "11988887777" };
  it("o canal mapa entra só pelo servidor: não se escolhe à mão, e o lead que veio por ele salva", () => {
    expect(ORIGENS_MANUAIS.map((o) => o.id)).not.toContain("mapa");
    expect(validarLead({ ...pf, origem: "mapa" })).toMatchObject({ ok: false, erro: expect.stringContaining("Mapa") });
    expect(validarLead({ ...pf, origem: "whatsapp" }, "mapa")).toMatchObject({ ok: true, dados: expect.objectContaining({ origem: "mapa" }) });
  });
  it("o link do Mapa leva o slug do Método direto e a origem", () => {
    expect(linkDoMapaMetodo("https://app.arkefit.com.br", "insta gram")).toBe(
      "https://app.arkefit.com.br/#/mapa/arkefit-metodo-online?origem=insta%20gram",
    );
    expect(linkDoMapaMetodo("https://x")).toBe("https://x/#/mapa/arkefit-metodo-online");
  });
});
