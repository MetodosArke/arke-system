import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ROTULO_SEXO_FORMULA, type SexoFormula } from "@/lib/composicaoCorporal";
import type { DadosDoCorpo } from "@/lib/mapa/autoleitura";

/** O que está digitado nos três campos (texto, como a pessoa escreve). */
export type CorpoDigitado = { altura: string; peso: string; sexo: SexoFormula | "" };

const texto = (n: number | null | undefined) => (n != null ? String(n).replace(".", ",") : "");

/** Os campos de partida, de dados que a tela já tem (o peso da pré-consulta, a altura da avaliação). */
export const corpoInicial = (d?: Partial<DadosDoCorpo>): CorpoDigitado => ({
  altura: texto(d?.altura_cm),
  peso: texto(d?.peso_kg),
  sexo: d?.sexo ?? "",
});

const numero = (t: string, min: number, max: number): number | null => {
  const n = Number(t.trim().replace(",", "."));
  return t.trim() && Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** O que vai gravado: fora da faixa que a edge function aceita (altura 120 a 230, peso 30 a 300), vale como não informado. */
export function corpoDeTexto(c: CorpoDigitado): DadosDoCorpo {
  return {
    altura_cm: numero(c.altura, 120, 230),
    peso_kg: numero(c.peso, 30, 300),
    sexo: c.sexo || null,
  };
}

/**
 * Altura, peso e o sexo para a fórmula da estimativa corporal (02/12/2026).
 * São opcionais: sem eles a leitura postural segue normal, só não há estimativa.
 */
export function CamposDoCorpo({
  valor,
  onChange,
  idBase,
}: {
  valor: CorpoDigitado;
  onChange: (v: CorpoDigitado) => void;
  idBase: string;
}) {
  const corpo = corpoDeTexto(valor);
  const alturaFora = valor.altura.trim() !== "" && corpo.altura_cm === null;
  const pesoFora = valor.peso.trim() !== "" && corpo.peso_kg === null;
  return (
    <div className="space-y-3 rounded-md border p-3">
      <p className="text-sm font-semibold">Para a estimativa do corpo (opcional)</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-altura`}>Altura (cm)</Label>
          <Input
            id={`${idBase}-altura`}
            inputMode="decimal"
            placeholder="Ex.: 172"
            value={valor.altura}
            onChange={(e) => onChange({ ...valor, altura: e.target.value })}
            aria-invalid={alturaFora}
            aria-describedby={alturaFora ? `${idBase}-altura-erro` : undefined}
          />
          {alturaFora && (
            <p id={`${idBase}-altura-erro`} className="text-xs text-destructive">
              Use uma altura entre 120 e 230 cm, ou deixe em branco.
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idBase}-peso`}>Peso (kg)</Label>
          <Input
            id={`${idBase}-peso`}
            inputMode="decimal"
            placeholder="Ex.: 72,5"
            value={valor.peso}
            onChange={(e) => onChange({ ...valor, peso: e.target.value })}
            aria-invalid={pesoFora}
            aria-describedby={pesoFora ? `${idBase}-peso-erro` : undefined}
          />
          {pesoFora && (
            <p id={`${idBase}-peso-erro`} className="text-xs text-destructive">
              Use um peso entre 30 e 300 kg, ou deixe em branco.
            </p>
          )}
        </div>
      </div>
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Sexo para a fórmula</legend>
        <RadioGroup
          className="flex flex-wrap gap-4"
          value={valor.sexo}
          onValueChange={(v) => onChange({ ...valor, sexo: v as SexoFormula })}
          aria-label="Sexo para a fórmula"
        >
          {(Object.keys(ROTULO_SEXO_FORMULA) as SexoFormula[]).map((s) => (
            <div key={s} className="flex items-center gap-2">
              <RadioGroupItem id={`${idBase}-sexo-${s}`} value={s} />
              <Label htmlFor={`${idBase}-sexo-${s}`} className="font-normal">
                {ROTULO_SEXO_FORMULA[s]}
              </Label>
            </div>
          ))}
        </RadioGroup>
        <p className="text-xs text-muted-foreground">A fórmula da estimativa é diferente para corpo masculino e feminino.</p>
      </fieldset>
    </div>
  );
}
