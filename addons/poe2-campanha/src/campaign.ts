import type { Zone, ZonesFile } from "@shared/lib/poe2-data";

/**
 * O guia da campanha: as áreas de cada ato na ordem da rota, como passos. A pessoa avança e volta pelo atalho ou pelo
 * painel, e a página de fundo avança sozinha quando o log do jogo (Client.txt) diz que ela entrou numa área mais à frente
 * (game-log.ts).
 *
 * O progresso é linear: tudo antes do passo atual está concluído (marcado). Avançar conclui o atual e vai ao próximo;
 * desmarcar uma área volta a campanha para ela e desmarca as que vêm depois.
 */

export interface Step extends Zone {
  /** O nome em inglês, que muita gente conhece dos guias: a busca acha a área por ele também. */
  nameEn: string;
  act: number;
  /** O número do interlúdio, quando o "ato" é um deles. */
  interlude?: number;
  /** A posição na campanha inteira, a partir de 0. */
  index: number;
}

export interface Progress {
  /** O id da área atual; sem ele, a primeira. */
  step: string | null;
  /** Quando cada área foi concluída (ms). Área pulada ou marcada de uma vez pela busca fica sem hora. */
  done: Record<string, number>;
  /** Quando a campanha começou: o primeiro avanço. */
  started: number | null;
}

export const newProgress = (): Progress => ({ step: null, done: {}, started: null });

/** Os passos com o nome da área e dos chefes no idioma da pessoa (o oficial do jogo); sem tradução, o inglês. */
export function stepsOf(file: ZonesFile, locale: string = "en"): Step[] {
  const steps: Step[] = [];
  for (const { act, interlude, zones } of file.acts) {
    for (const zone of zones) {
      const local = locale === "pt-BR" || locale === "es" ? zone.i18n?.[locale] : undefined;
      steps.push({
        ...zone,
        name: local?.name ?? zone.name,
        ...(zone.bossNames ? { bossNames: local?.bossNames ?? zone.bossNames } : {}),
        nameEn: zone.name,
        act,
        ...(interlude ? { interlude } : {}),
        index: steps.length,
      });
    }
  }
  return steps;
}

/** O passo atual pelo id guardado; sem ele (ou se a área saiu dos dados), o primeiro. */
export function currentStep(steps: readonly Step[], zoneId: string | null): Step | null {
  return steps.find((step) => step.id === zoneId) ?? steps[0] ?? null;
}

/** Concluída: antes da atual, ou a última área depois de concluída. */
export function isDone(step: Step, steps: readonly Step[], progress: Progress): boolean {
  const current = currentStep(steps, progress.step);
  if (!current) return false;
  return step.index < current.index || (step.index === current.index && progress.done[step.id] !== undefined);
}

/** A campanha inteira concluída: a última área marcada. */
export function isFinished(steps: readonly Step[], progress: Progress): boolean {
  const last = steps[steps.length - 1];
  return !!last && isDone(last, steps, progress);
}

/** Só as horas das áreas antes de `index`: voltar apaga a hora do que deixou de estar concluído. */
function doneBefore(steps: readonly Step[], done: Record<string, number>, index: number): Record<string, number> {
  const position = new Map(steps.map((step) => [step.id, step.index]));
  return Object.fromEntries(Object.entries(done).filter(([id]) => (position.get(id) ?? Infinity) < index));
}

/** Leva a campanha a uma área: as de antes ficam concluídas, ela e as de depois não. */
export function goTo(steps: readonly Step[], progress: Progress, zoneId: string): Progress {
  const target = steps.find((step) => step.id === zoneId);
  if (!target) return progress;
  const done = doneBefore(steps, progress.done, target.index);
  return { step: target.id, done, started: target.index === 0 ? null : progress.started };
}

/**
 * Conclui a área atual e vai à próxima (com `skipOptional`, pula as opcionais). Na última, só a marca. Sem dados
 * carregados não mexe em nada: o progresso guardado nunca se perde por causa de um atalho apertado cedo demais.
 */
export function advance(steps: readonly Step[], progress: Progress, now: number, skipOptional = false): Progress {
  const current = currentStep(steps, progress.step);
  if (!current) return progress;
  const done = { ...progress.done, [current.id]: now };
  const started = progress.started ?? now;
  let next = current.index + 1;
  while (skipOptional && next < steps.length - 1 && steps[next]!.optional) next++;
  if (next >= steps.length) return { step: current.id, done, started };
  return { step: steps[next]!.id, done, started };
}

/** Volta uma área (com `skipOptional`, pula as opcionais), desmarcando-a. Na última já concluída, só a desmarca. */
export function back(steps: readonly Step[], progress: Progress, skipOptional = false): Progress {
  const current = currentStep(steps, progress.step);
  if (!current) return progress;
  if (current.index === steps.length - 1 && progress.done[current.id] !== undefined) return goTo(steps, progress, current.id);
  let previous = current.index - 1;
  while (skipOptional && previous > 0 && steps[previous]!.optional) previous--;
  if (previous < 0) return progress;
  return goTo(steps, progress, steps[previous]!.id);
}

/**
 * O checkbox de uma área. Desmarcar volta a campanha para ela (e desmarca as de depois). Marcar conclui ela e todas as
 * de antes, e a campanha segue para a próxima; as que ainda não tinham hora ganham a de agora.
 */
export function setDone(steps: readonly Step[], progress: Progress, zoneId: string, checked: boolean, now: number): Progress {
  const target = steps.find((step) => step.id === zoneId);
  if (!target) return progress;
  if (!checked) return goTo(steps, progress, zoneId);
  const current = currentStep(steps, progress.step)!;
  const done = { ...progress.done };
  for (let index = current.index; index <= target.index; index++) done[steps[index]!.id] ??= now;
  const next = steps[target.index + 1];
  return { step: next ? next.id : target.id, done, started: progress.started ?? now };
}

export interface ActTime {
  act: number;
  /** Quanto durou (ms); null quando faltam as horas (áreas marcadas de uma vez). */
  ms: number | null;
  /** O ato da área atual, ainda contando. */
  running: boolean;
}

/** O tempo de cada ato já começado: do fim do ato anterior (ou do começo) até a última área concluída dele. */
export function actTimes(steps: readonly Step[], progress: Progress, now: number): ActTime[] {
  const current = currentStep(steps, progress.step);
  if (!current || progress.started === null) return [];
  const times: ActTime[] = [];
  let start: number | null = progress.started;
  for (const act of new Set(steps.map((step) => step.act))) {
    const inAct = steps.filter((step) => step.act === act);
    if (inAct[0]!.index > current.index) break;
    if (!inAct.every((step) => isDone(step, steps, progress))) {
      times.push({ act, ms: start === null ? null : Math.max(0, now - start), running: true });
      break;
    }
    const stamps = inAct.map((step) => progress.done[step.id]).filter((stamp): stamp is number => stamp !== undefined);
    const end = stamps.length > 0 ? Math.max(...stamps) : null;
    times.push({ act, ms: start === null || end === null ? null : Math.max(0, end - start), running: false });
    start = end;
  }
  return times;
}

/** "1h 05min", "12min", "40s". */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}min`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}min`;
}

/** O nível para mostrar: a cidade vem nos dados com o nível do fim do ato, que só confunde, então fica sem. */
export const shownLevel = (step: Pick<Step, "town" | "level">): number | null => (step.town ? null : step.level);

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
  return steps.filter((step) => words.every((word) => plain(step.name).includes(word)) || words.every((word) => plain(step.nameEn).includes(word))).slice(0, 8);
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

/** As notas de um arquivo exportado (`{ notes }`) ou de um objeto solto: só os pares de texto, cortados no limite. */
export function notesFromJson(value: unknown): Record<string, string> | null {
  const source = typeof value === "object" && value !== null && "notes" in value ? (value as { notes: unknown }).notes : value;
  if (typeof source !== "object" || source === null || Array.isArray(source)) return null;
  const notes: Record<string, string> = {};
  for (const [id, text] of Object.entries(source)) if (typeof text === "string" && text.trim() && id.length <= 64) notes[id] = text.slice(0, MAX_NOTE);
  return notes;
}
