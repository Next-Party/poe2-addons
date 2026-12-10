/*
  O mapa da área: os desenhos do Exile-UI (data/layouts.json, ver NOTICE.md) formam uma árvore de pistas do minimapa.
  "1" e "2" são as primeiras pistas da área; escolhida a "1", aparecem a "1_1", a "1_2"…; a que não tem filhas é o
  desenho final, com o caminho. "x" (e "x_x") são exemplos soltos de como a área pode ser.
*/

export interface LayoutsFile {
  source: { from: string; commit: string };
  areas: Record<string, string[]>;
}

const isSample = (variant: string) => variant.startsWith("x");
const depth = (variant: string) => variant.split("_").length;

/** A chave da área nos desenhos: o id do passo em minúsculas, sem o "_" que sobra no fim (G4_9_). */
export function layoutKey(file: LayoutsFile, stepId: string): string | null {
  const id = stepId.toLowerCase();
  if (file.areas[id]) return id;
  const trimmed = id.replace(/_+$/, "");
  return file.areas[trimmed] ? trimmed : null;
}

/** As opções depois de uma escolha: sem escolha, as primeiras pistas; depois, as filhas diretas da escolhida. */
export function optionsAfter(variants: readonly string[], chosen: string | null): string[] {
  const real = variants.filter((variant) => !isSample(variant));
  if (chosen === null) return real.filter((variant) => depth(variant) === 1);
  return real.filter((variant) => variant.startsWith(`${chosen}_`) && depth(variant) === depth(chosen) + 1);
}

/** Os exemplos soltos da área. */
export const samplesOf = (variants: readonly string[]): string[] => variants.filter(isSample);

/** O endereço do desenho, no mesmo site dos addons. */
export const layoutUrl = (base: string, area: string, variant: string) => `${base}layouts/${area}/${variant}.jpg`;
