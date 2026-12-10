import type { DesktopGameFiles } from "@shared/host";
import { currentStep, type Progress, type Step } from "./campaign";

/*
  O Client.txt: o log que o próprio jogo grava na pasta dele (logs/Client.txt). Só lemos o que ele já escreveu, pela
  pasta que o manifesto declara (`logs`, permissão game.files); o jogo não é aberto nem tocado. Dele sai só a área em que
  a pessoa entrou ("Generating level 12 area "G1_5""), para a campanha avançar sozinha.
*/

export const LOG_FOLDER = "logs";
export const LOG_NAME = "Client.txt";
/** O host lê até 4 MB por vez; acima disso, pula para o fim. */
const MAX_CHUNK = 4 * 1024 * 1024 - 1024;

/** Só as linhas do sistema ("] Generating"), para uma mensagem de chat com o mesmo texto não contar. */
const AREA_LINE = /\] Generating level (\d+) area "([^"]+)"/;

export interface AreaEntered {
  /** Como o jogo escreve, em minúsculas. */
  area: string;
  level: number;
}

/** As áreas em que a pessoa entrou, na ordem do texto. */
export function parseAreas(text: string): AreaEntered[] {
  const found: AreaEntered[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = AREA_LINE.exec(line);
    if (match) found.push({ area: match[2]!.toLowerCase(), level: Number(match[1]) });
  }
  return found;
}

/**
 * O passo da área do log. O jogo às vezes escreve a área com "c_" na frente ou com um "_" a mais ou a menos no fim
 * (G4_9_ nos dados); nos três casos vale a mesma área.
 */
export function stepForArea(steps: readonly Step[], area: string): Step | null {
  const byId = new Map(steps.map((step) => [step.id.toLowerCase(), step]));
  const id = area.toLowerCase().replace(/^c_(?=[gp]\d)/, "");
  return byId.get(id) ?? byId.get(id.replace(/_+$/, "")) ?? byId.get(`${id}_`) ?? null;
}

/**
 * Entrou numa área da campanha: se ela vem depois da atual, a campanha vai até ela e a atual fica concluída agora (como
 * no avanço pelo atalho). Voltar à cidade ou a uma área anterior não muda nada: só se avança pelo log.
 */
export function enterArea(steps: readonly Step[], progress: Progress, area: string, now: number): Progress {
  const target = stepForArea(steps, area);
  const current = currentStep(steps, progress.step);
  if (!target || !current || target.index <= current.index) return progress;
  return { step: target.id, done: { ...progress.done, [current.id]: now }, started: progress.started ?? now };
}

export type LogState =
  /** Nenhuma pasta do jogo achada: a pessoa precisa escolher. */
  | { kind: "noFolder" }
  /** A pasta existe, mas sem logs/Client.txt (o jogo ainda não rodou nela). */
  | { kind: "noLog"; folder: string }
  | { kind: "reading"; folder: string };

const isLog = (name: string) => name.toLowerCase() === LOG_NAME.toLowerCase();

/**
 * Onde está o log: a primeira pasta do jogo que tem logs/Client.txt. Sem ler o arquivo. Com `choose`, a pessoa escolhe
 * antes mais uma pasta (o jogo instalado fora do lugar comum).
 */
export async function locateLog(files: DesktopGameFiles, choose = false): Promise<{ state: LogState; root: { id: string; path: string } | null }> {
  const roots = await files.roots(choose);
  for (const candidate of roots) {
    const list = await files.list(LOG_FOLDER, candidate.id).catch(() => []);
    if (list.some((file) => isLog(file.name))) return { state: { kind: "reading", folder: candidate.path }, root: { id: candidate.id, path: candidate.path } };
  }
  return { state: roots.length ? { kind: "noLog", folder: roots[0]!.path } : { kind: "noFolder" }, root: null };
}

/**
 * Acompanha o log: a cada `tick`, lê só o que cresceu desde a última vez e devolve as áreas novas, na ordem.
 *
 * - O que já estava no arquivo ao começar é histórico e não conta: pode ser de outro personagem ou de outra campanha, e
 *   avançar por ele levaria a campanha para o lugar errado. Só conta o que o jogo escrever daqui em diante.
 * - O jogo pode estar no meio de uma linha quando lemos: o pedaço sem o fim de linha espera a próxima leitura.
 * - Se o arquivo encolher (o jogo recomeçou o log) ou crescer demais de uma vez, recomeça pelo fim.
 */
export function createLogTail(files: DesktopGameFiles) {
  let root: { id: string; path: string } | null = null;
  let size: number | null = null;
  let partial = "";

  return {
    async tick(): Promise<{ state: LogState; areas: AreaEntered[] }> {
      if (!root) {
        const found = await locateLog(files);
        root = found.root;
        if (!root) return { state: found.state, areas: [] };
      }
      const folder = root.path;
      const entry = (await files.list(LOG_FOLDER, root.id)).find((file) => isLog(file.name));
      if (!entry) {
        root = null;
        size = null;
        return { state: { kind: "noLog", folder }, areas: [] };
      }
      const reading = { kind: "reading", folder } as const;
      // Encolheu: o jogo recomeçou o log, e o que está nele já é desta sessão.
      if (size !== null && entry.size < size) {
        size = 0;
        partial = "";
      }
      if (size === null || entry.size - size > MAX_CHUNK) {
        size = entry.size;
        partial = "";
        return { state: reading, areas: [] };
      }
      if (entry.size === size) return { state: reading, areas: [] };
      const read = await files.read(LOG_FOLDER, root.id, entry.name, size);
      size = read.size;
      const lines = (partial + read.text).split(/\r?\n/);
      partial = lines.pop() ?? "";
      return { state: reading, areas: parseAreas(lines.join("\n")) };
    },
    /** Esquece a pasta e a posição: a próxima leitura procura de novo (depois de a pessoa escolher outra pasta). */
    reset() {
      root = null;
      size = null;
      partial = "";
    },
  };
}
