import type { Zone, ZonesFile } from "@shared/lib/poe2-data";

/**
 * O guia da campanha: as áreas de cada ato em ordem de nível, como passos. A pessoa avança e volta pelo atalho ou pelo
 * painel; o addon nunca descobre sozinho onde ela está (isso pediria ler arquivo do jogo, o que a GGG proíbe).
 */

export interface Step extends Zone {
  act: number;
  /** A posição na campanha inteira, a partir de 0. */
  index: number;
}

export function stepsOf(file: ZonesFile): Step[] {
  const steps: Step[] = [];
  for (const { act, zones } of file.acts) for (const zone of zones) steps.push({ ...zone, act, index: steps.length });
  return steps;
}

/** O passo atual pelo id guardado; sem ele (ou se a área saiu dos dados), o primeiro. */
export function currentStep(steps: readonly Step[], zoneId: string | null): Step | null {
  return steps.find((step) => step.id === zoneId) ?? steps[0] ?? null;
}

/** O id do passo seguinte (+1) ou anterior (-1), parando nas pontas. */
export function moveStep(steps: readonly Step[], zoneId: string | null, delta: 1 | -1): string | null {
  const current = currentStep(steps, zoneId);
  if (!current) return null;
  const next = steps[Math.min(steps.length - 1, Math.max(0, current.index + delta))];
  return next?.id ?? current.id;
}

/** O nome das áreas ligadas a esta, sem repetir (a mesma área pode ter duas versões nos dados). */
export function connectionNames(step: Step, steps: readonly Step[]): string[] {
  const names = new Map(steps.map((item) => [item.id, item.name]));
  return [...new Set(step.connections.map((id) => names.get(id)).filter((name): name is string => !!name && name !== step.name))];
}

/** Sem acento e sem caixa, para a busca da área. */
const plain = (text: string) => text.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function searchSteps(steps: readonly Step[], query: string): Step[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return steps.filter((step) => words.every((word) => plain(step.name).includes(word))).slice(0, 8);
}

/** Notas da pessoa por área: só texto curto. */
export const MAX_NOTE = 500;

export function setNote(notes: Readonly<Record<string, string>>, zoneId: string, text: string): Record<string, string> {
  const next = { ...notes };
  const clean = text.slice(0, MAX_NOTE);
  if (clean.trim()) next[zoneId] = clean;
  else delete next[zoneId];
  return next;
}
