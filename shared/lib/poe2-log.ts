import type { DesktopGameFiles } from "../host";

/*
  O Client.txt: o log que o próprio jogo grava na pasta dele (logs/Client.txt). Os addons só leem o que ele já escreveu,
  pela pasta que o manifesto declara (`{game}/logs`, permissão game.files); o jogo não é aberto nem tocado. Daqui saem a
  área em que a pessoa entrou e o nível do personagem quando ele sobe.
*/

export const LOG_FOLDER = "logs";
export const LOG_NAME = "Client.txt";
/** Ao começar, o fim do log basta para achar o último nível (o arquivo passa de centenas de MB). */
export const HISTORY_BYTES = 1024 * 1024;
/** O host lê até 4 MB por vez; acima disso, pula para o fim. */
const MAX_CHUNK = 4 * 1024 * 1024 - 1024;

/** Só as linhas do sistema ("] Generating", "] : "), para uma mensagem de chat com o mesmo texto não contar. */
const AREA_LINE = /\] Generating level (\d+) area "([^"]+)"/;
const LEVEL_LINE = /\] : (.+?) \(([^)]+)\) is now level (\d+)\s*$/;

export interface AreaEntered {
  /** Como o jogo escreve, em minúsculas. */
  area: string;
  level: number;
}

export interface LevelUp {
  character: string;
  className: string;
  level: number;
}

/** As áreas e os níveis, na ordem do texto. */
export function parseLog(text: string): { areas: AreaEntered[]; levels: LevelUp[] } {
  const areas: AreaEntered[] = [];
  const levels: LevelUp[] = [];
  for (const line of text.split(/\r?\n/)) {
    const area = AREA_LINE.exec(line);
    if (area) {
      areas.push({ area: area[2]!.toLowerCase(), level: Number(area[1]) });
      continue;
    }
    const level = LEVEL_LINE.exec(line);
    if (level) levels.push({ character: level[1]!.trim(), className: level[2]!.trim(), level: Number(level[3]) });
  }
  return { areas, levels };
}

/** As áreas em que a pessoa entrou, na ordem do texto. */
export const parseAreas = (text: string): AreaEntered[] => parseLog(text).areas;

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

export interface LogTick {
  state: LogState;
  /** O que o jogo escreveu desde a leitura anterior, na ordem. */
  areas: AreaEntered[];
  levels: LevelUp[];
  /**
   * Só na primeira leitura (ou depois de `reset`): o fim do que já estava no arquivo. É histórico: pode ser de outro
   * personagem ou de outra sessão, então quem usa decide (a campanha ignora; a build mostra o último nível com o nome).
   */
  history?: { areas: AreaEntered[]; levels: LevelUp[] };
}

/**
 * Acompanha o log: a cada `tick`, lê só o que cresceu desde a última vez.
 *
 * - O que já estava no arquivo ao começar vem à parte, em `history`.
 * - O jogo pode estar no meio de uma linha quando lemos: o pedaço sem o fim de linha espera a próxima leitura.
 * - Se o arquivo encolher, o jogo recomeçou o log: lê desde o começo. Se crescer demais de uma vez, pula para o fim.
 */
export function createLogTail(files: DesktopGameFiles) {
  let root: { id: string; path: string } | null = null;
  let size: number | null = null;
  let partial = "";
  const nothing = () => ({ areas: [] as AreaEntered[], levels: [] as LevelUp[] });

  return {
    async tick(): Promise<LogTick> {
      if (!root) {
        const found = await locateLog(files);
        root = found.root;
        if (!root) return { state: found.state, ...nothing() };
      }
      const folder = root.path;
      const entry = (await files.list(LOG_FOLDER, root.id)).find((file) => isLog(file.name));
      if (!entry) {
        root = null;
        size = null;
        return { state: { kind: "noLog", folder }, ...nothing() };
      }
      const reading = { kind: "reading", folder } as const;
      // Encolheu: o jogo recomeçou o log, e o que está nele já é desta sessão.
      if (size !== null && entry.size < size) {
        size = 0;
        partial = "";
      }
      if (size === null || entry.size - size > MAX_CHUNK) {
        const from = Math.max(0, entry.size - HISTORY_BYTES);
        const read = from < entry.size ? await files.read(LOG_FOLDER, root.id, entry.name, from) : { text: "", size: entry.size };
        size = read.size;
        partial = "";
        // Começando no meio do arquivo, a primeira linha vem cortada; a última pode estar sendo escrita.
        const lines = read.text.split(/\r?\n/);
        if (from > 0) lines.shift();
        lines.pop();
        return { state: reading, ...nothing(), history: parseLog(lines.join("\n")) };
      }
      if (entry.size === size) return { state: reading, ...nothing() };
      const read = await files.read(LOG_FOLDER, root.id, entry.name, size);
      size = read.size;
      const lines = (partial + read.text).split(/\r?\n/);
      partial = lines.pop() ?? "";
      return { state: reading, ...parseLog(lines.join("\n")) };
    },
    /** Esquece a pasta e a posição: a próxima leitura procura de novo (depois de a pessoa escolher outra pasta). */
    reset() {
      root = null;
      size = null;
      partial = "";
    },
  };
}
