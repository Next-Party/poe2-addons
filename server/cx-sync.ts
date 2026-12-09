/*
  O serviço do câmbio: guarda as horas da API pública da Currency Exchange do PoE2 e escreve o resumo de cada liga
  que os addons leem (`data/cx/leagues.json` e `data/cx/<liga>.json`). A API não libera chamada direta do navegador
  (sem CORS) e cada hora tem ~700 KB: por isso passa por aqui, e a página só baixa o resumo.

  Sem token: a API do câmbio é pública. Uma chamada por vez, com pausa entre elas e respeitando o Retry-After.

    node server/cx-sync.ts            # busca as horas que faltam e escreve o resumo
    node server/cx-sync.ts --watch    # o mesmo, e de novo a cada hora (no contêiner)

  CX_STATE (padrão server/state): onde ficam as horas. CX_OUT (padrão public/data): onde sai o resumo.
*/
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isClientError, rateLimitWait } from "../shared/lib/ggg-rate-limit.ts";
import { type CxHour, type CxHourResponse, type CxLeagueFile, leagueList, leagueSlug, priceHour, summarizeLeague } from "../shared/lib/poe2-cx.ts";

const root = resolve(import.meta.dirname, "..");
const STATE = resolve(process.env.CX_STATE ?? join(root, "server", "state"));
const OUT = resolve(process.env.CX_OUT ?? join(root, "public", "data"));
const HOURS_DIR = join(STATE, "hours");
const API = "https://web.poecdn.com/api/currency-exchange/poe2";
// A GGG pede um User-Agent que diga quem é e como falar com quem fez. Sem app registrado não há clientId.
const USER_AGENT = "NextParty-poe2-addons/0.1 (contact: social@nextpartyapp.com)";
const HOUR = 3600;
// A GGG avisa que pode apagar horas antigas da API: o que fica aqui é a nossa cópia (CX_KEEP_DAYS para mais).
const KEEP_DAYS = Math.max(8, Number(process.env.CX_KEEP_DAYS ?? "8") || 8);
const PAUSE_MS = 1500;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A hora mais nova que a API já tem: a anterior à corrente. */
const latestHour = () => Math.floor(Date.now() / 1000 / HOUR) * HOUR - HOUR;

function readHours(): Map<number, CxHour> {
  mkdirSync(HOURS_DIR, { recursive: true });
  const hours = new Map<number, CxHour>();
  for (const name of readdirSync(HOURS_DIR)) {
    const hour = Number(name.replace(/\.json$/, ""));
    if (!Number.isInteger(hour)) continue;
    try {
      hours.set(hour, JSON.parse(readFileSync(join(HOURS_DIR, name), "utf8")) as CxHour);
    } catch {
      // Arquivo pela metade (o processo caiu no meio): busca de novo.
    }
  }
  return hours;
}

/** Grava pelo nome temporário e troca: quem lê nunca pega o arquivo pela metade. */
function writeAtomic(path: string, data: unknown): void {
  const temporary = `${path}.tmp`;
  writeFileSync(temporary, JSON.stringify(data));
  renameSync(temporary, path);
}

async function fetchHour(hour: number): Promise<CxHourResponse | null> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(`${API}/${hour}`, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
    // Segue os cabeçalhos de limite antes de estourar (a doc pede, e 4xx demais cortam o acesso).
    const wait = rateLimitWait(response.headers);
    if (response.status === 429) {
      const ms = wait || 60_000;
      console.warn(`limite da API: esperando ${ms / 1000} s`);
      await sleep(ms);
      continue;
    }
    if (wait > 0) {
      console.warn(`perto do limite da API: esperando ${wait / 1000} s`);
      await sleep(wait);
    }
    if (response.status === 404) return null;
    if (isClientError(response.status)) {
      console.warn(`hora ${hour}: ${response.status}, sem tentar de novo`);
      return null;
    }
    if (!response.ok) {
      console.warn(`hora ${hour}: ${response.status}`);
      await sleep(5000 * (attempt + 1));
      continue;
    }
    return (await response.json()) as CxHourResponse;
  }
  return null;
}

export async function sync(): Promise<void> {
  const hours = readHours();
  const latest = latestHour();
  const first = latest - KEEP_DAYS * 24 * HOUR + HOUR;

  for (let hour = first; hour <= latest; hour += HOUR) {
    if (hours.has(hour)) continue;
    const answer = await fetchHour(hour);
    await sleep(PAUSE_MS);
    if (!answer) continue;
    const priced = priceHour(answer.markets);
    hours.set(hour, priced);
    writeAtomic(join(HOURS_DIR, `${hour}.json`), priced);
    console.log(`hora ${new Date(hour * 1000).toISOString()}: ${answer.markets.length} pares`);
  }

  // O que passou da janela sai do disco.
  for (const hour of hours.keys()) {
    if (hour >= first) continue;
    hours.delete(hour);
    rmSync(join(HOURS_DIR, `${hour}.json`), { force: true });
  }

  const leagues = new Set<string>();
  for (const hour of hours.values()) for (const league of Object.keys(hour)) leagues.add(league);
  const files: CxLeagueFile[] = [];
  for (const league of leagues) {
    const file = summarizeLeague(league, hours, latest);
    if (file && Object.keys(file.items).length > 0) files.push(file);
  }

  const out = join(OUT, "cx");
  mkdirSync(out, { recursive: true });
  const list = leagueList(files, latest);
  for (const entry of list) writeAtomic(join(out, `${entry.slug}.json`), files.find((file) => leagueSlug(file.league) === entry.slug));
  writeAtomic(join(out, "leagues.json"), list);
  console.log(`${list.length} ligas: ${list.map((entry) => `${entry.league} (${entry.items})`).join(", ")}`);
}

async function main(): Promise<void> {
  await sync();
  if (!process.argv.includes("--watch")) return;
  for (;;) {
    // Cinco minutos depois da virada, quando a hora anterior já está na API.
    const next = (Math.floor(Date.now() / 1000 / HOUR) + 1) * HOUR + 5 * 60;
    await sleep(next * 1000 - Date.now());
    await sync().catch((error: unknown) => console.error("falhou:", error));
  }
}

await main();
