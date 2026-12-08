import { beforeEach, describe, expect, it } from "vitest";
import {
  avisosDesligadosNesteAparelho,
  cartaoDosAvisosDispensado,
  cartaoDosAvisosVisivel,
  definirAvisosDesligados,
  dispensarCartaoDosAvisos,
  estadoDosAvisos,
  iphoneForaDoApp,
} from "./avisosDoAluno";

const base = { suportado: true, permissao: "idle" as const, iphoneForaDoApp: false, desligado: false };
const IPHONE = { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "iPhone", maxTouchPoints: 5 };
const ANDROID = { userAgent: "Mozilla/5.0 (Linux; Android 14)", platform: "Linux armv8l", maxTouchPoints: 5 };

describe("o estado dos avisos no celular", () => {
  it("cada caso do aparelho", () => {
    expect(estadoDosAvisos(base)).toBe("pode_ativar");
    expect(estadoDosAvisos({ ...base, permissao: "granted" })).toBe("ativo");
    expect(estadoDosAvisos({ ...base, permissao: "granted", desligado: true })).toBe("pode_ativar");
    expect(estadoDosAvisos({ ...base, permissao: "denied" })).toBe("negado");
    expect(estadoDosAvisos({ ...base, suportado: false, permissao: "unsupported" })).toBe("sem_suporte");
    // O iPhone fora do app nem tem suporte: a explicação é a de instalar, não a de trocar de navegador.
    expect(estadoDosAvisos({ ...base, suportado: false, permissao: "unsupported", iphoneForaDoApp: true })).toBe("iphone_fora_do_app");
  });

  it("o iPhone só vale fora do app instalado; o Android nunca", () => {
    expect(iphoneForaDoApp(false, IPHONE)).toBe(true);
    expect(iphoneForaDoApp(true, IPHONE)).toBe(false);
    expect(iphoneForaDoApp(false, ANDROID)).toBe(false);
    // iPadOS se apresenta como Mac, mas tem toque.
    expect(iphoneForaDoApp(false, { userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 5 })).toBe(true);
    expect(iphoneForaDoApp(false, { userAgent: "Mozilla/5.0 (Macintosh)", platform: "MacIntel", maxTouchPoints: 0 })).toBe(false);
  });
});

describe("o cartão da home", () => {
  it("some com a permissão dada, com a dispensa e sem suporte; aparece quando falta o que fazer", () => {
    expect(cartaoDosAvisosVisivel("pode_ativar", false)).toBe(true);
    expect(cartaoDosAvisosVisivel("negado", false)).toBe(true);
    expect(cartaoDosAvisosVisivel("iphone_fora_do_app", false)).toBe(true);
    expect(cartaoDosAvisosVisivel("ativo", false)).toBe(false);
    expect(cartaoDosAvisosVisivel("sem_suporte", false)).toBe(false);
    expect(cartaoDosAvisosVisivel("pode_ativar", true)).toBe(false);
  });
});

describe("a lembrança neste aparelho", () => {
  beforeEach(() => localStorage.clear());

  it("é por pessoa", () => {
    expect(cartaoDosAvisosDispensado("a")).toBe(false);
    dispensarCartaoDosAvisos("a");
    expect(cartaoDosAvisosDispensado("a")).toBe(true);
    expect(cartaoDosAvisosDispensado("b")).toBe(false);
    definirAvisosDesligados("a", true);
    expect(avisosDesligadosNesteAparelho("a")).toBe(true);
    definirAvisosDesligados("a", false);
    expect(avisosDesligadosNesteAparelho("a")).toBe(false);
  });

  it("sem armazenamento, não quebra", () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error("bloqueado");
    };
    try {
      expect(cartaoDosAvisosDispensado("a")).toBe(false);
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});
