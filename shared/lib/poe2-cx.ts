/**
 * O câmbio do Path of Exile 2 pela API pública da GGG (`web.poecdn.com/api/currency-exchange/poe2/<hora>`): cada hora
 * traz, por liga, os pares negociados na Currency Exchange do jogo, com quanto de cada lado foi trocado. Daqui sai o
 * valor de cada item em Exalted Orb, que é a moeda de referência dos addons.
 *
 * O cálculo é puro (sem rede): roda no serviço que guarda as horas (server/cx-sync.ts) e nos testes.
 */

export const EXALTED = "Metadata/Items/Currency/CurrencyAddModToRare";
export const DIVINE = "Metadata/Items/Currency/CurrencyModValues";
export const CHAOS = "Metadata/Items/Currency/CurrencyRerollRare";

/** Um par de uma hora, como a API manda (só os campos usados). */
export interface CxMarket {
  league: string;
  market_pair: [string, string] | string[];
  volume_traded: Record<string, number>;
  /** O menor e o maior estoque à venda de cada lado na hora. */
  lowest_stock?: Record<string, number>;
  highest_stock?: Record<string, number>;
  /** A menor e a maior taxa da hora, como "tanto de a por tanto de b" (0 sem troca). */
  lowest_ratio?: Record<string, number>;
  highest_ratio?: Record<string, number>;
}

export interface CxHourResponse {
  next_change_id: number;
  markets: CxMarket[];
}

/** O valor de um item numa hora: em Exalted e quanto dele foi trocado. */
export interface CxPrice {
  ex: number;
  vol: number;
  /** A taxa mais baixa e a mais alta da hora, em Exalted, pelos pares com item de valor conhecido. */
  lo?: number;
  hi?: number;
  /** O estoque do item à venda a hora toda (o menor da hora), no par contra a moeda de referência. */
  stock?: number;
}

/** Os valores de uma hora, por liga e por item. */
export type CxHour = Record<string, Record<string, CxPrice>>;

/** As moedas contra as quais a faixa e o estoque de um item são lidos, na ordem de preferência. */
const REFERENCES = [EXALTED, DIVINE, CHAOS];

/** Quantas voltas o cálculo dá: cada volta precifica quem só foi trocado por itens precificados na anterior. */
const MAX_PASSES = 4;

/**
 * Os valores de uma hora. A taxa de um par é a média do que foi trocado de fato (o volume de um lado sobre o do
 * outro), não o anúncio. Primeiro valem os pares direto com o Exalted; quem só foi trocado por outra coisa entra nas
 * voltas seguintes, pelo valor dela. Várias estimativas do mesmo item viram uma média geométrica pesada pelo volume.
 */
export function priceHour(markets: readonly CxMarket[]): CxHour {
  const byLeague = new Map<string, CxMarket[]>();
  for (const market of markets) {
    const list = byLeague.get(market.league) ?? [];
    list.push(market);
    byLeague.set(market.league, list);
  }
  const out: CxHour = {};
  for (const [league, list] of byLeague) out[league] = priceLeague(list);
  return out;
}

function priceLeague(markets: readonly CxMarket[]): Record<string, CxPrice> {
  const volume = new Map<string, number>();
  const pairs: { a: string; b: string; va: number; vb: number }[] = [];
  for (const market of markets) {
    const [a, b] = market.market_pair;
    if (!a || !b) continue;
    const va = market.volume_traded[a] ?? 0;
    const vb = market.volume_traded[b] ?? 0;
    if (!(va > 0) || !(vb > 0)) continue;
    pairs.push({ a, b, va, vb });
    volume.set(a, (volume.get(a) ?? 0) + va);
    volume.set(b, (volume.get(b) ?? 0) + vb);
  }

  const known = new Map<string, number>([[EXALTED, 1]]);
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    // log(valor) * peso e o peso, por item ainda sem valor.
    const sums = new Map<string, { log: number; weight: number }>();
    const add = (item: string, value: number, weight: number) => {
      const sum = sums.get(item) ?? { log: 0, weight: 0 };
      sum.log += Math.log(value) * weight;
      sum.weight += weight;
      sums.set(item, sum);
    };
    for (const { a, b, va, vb } of pairs) {
      const pa = known.get(a);
      const pb = known.get(b);
      // a vale vb/va de b.
      if (pa === undefined && pb !== undefined) add(a, (vb / va) * pb, va);
      if (pb === undefined && pa !== undefined) add(b, (va / vb) * pa, vb);
    }
    if (sums.size === 0) break;
    for (const [item, { log, weight }] of sums) known.set(item, Math.exp(log / weight));
  }

  // A faixa e o estoque da hora saem de um par só: o do item contra a moeda de referência (Exalted, senão Divine,
  // senão Chaos), com troca na hora. Somar os pares mistura quem vende o item com quem paga em item (o Divine aparece
  // em centenas de pares como pagamento), e pares raros trazem taxas absurdas.
  const span = new Map<string, { lo: number; hi: number; stock?: number }>();
  for (const reference of REFERENCES) {
    const referencePrice = known.get(reference);
    if (referencePrice === undefined) continue;
    for (const market of markets) {
      const [a, b] = market.market_pair;
      if (!a || !b || (a !== reference && b !== reference)) continue;
      const item = a === reference ? b : a;
      if (item === EXALTED || span.has(item)) continue;
      if (!((market.volume_traded[item] ?? 0) > 0) || !((market.volume_traded[reference] ?? 0) > 0)) continue;
      const rates = [market.lowest_ratio, market.highest_ratio]
        .map((ratios) => {
          const ri = ratios?.[item] ?? 0;
          const rr = ratios?.[reference] ?? 0;
          // ri do item por rr da referência: o item vale rr/ri da referência.
          return ri > 0 && rr > 0 ? (rr / ri) * referencePrice : null;
        })
        .filter((value): value is number => value !== null && Number.isFinite(value) && value > 0);
      if (rates.length === 0) continue;
      const stock = market.lowest_stock?.[item];
      span.set(item, { lo: Math.min(...rates), hi: Math.max(...rates), ...(stock && stock > 0 ? { stock } : {}) });
    }
  }

  const prices: Record<string, CxPrice> = {};
  for (const [item, ex] of known) {
    const vol = volume.get(item) ?? 0;
    if (!(vol > 0) || !Number.isFinite(ex) || !(ex > 0)) continue;
    const price: CxPrice = { ex, vol };
    const range = span.get(item);
    if (range) {
      price.lo = range.lo;
      price.hi = range.hi;
      if (range.stock) price.stock = range.stock;
    }
    prices[item] = price;
  }
  return prices;
}

/** O resumo de uma liga que os addons leem (`data/cx/<liga>.json`). */
export interface CxLeagueFile {
  league: string;
  /** A última hora com dados (unix, em segundos). */
  hour: number;
  /** Divine e Chaos em Exalted, para converter. */
  anchors: { divine: number | null; chaos: number | null };
  items: Record<string, CxItemSummary>;
}

export interface CxItemSummary {
  /** O valor mais recente em Exalted. */
  ex: number;
  /** Quanto foi trocado nas últimas 24 horas. */
  vol24: number;
  /** A variação contra 24 horas antes (0.1 = subiu 10%); nula sem a hora de comparação. */
  change24: number | null;
  /** As últimas 24 horas, da mais antiga à mais nova; nulo nas horas sem troca. */
  hist: (number | null)[];
  /** Os últimos 7 dias (média do dia pesada pelo volume), do mais antigo ao mais novo. */
  week: (number | null)[];
  /** A taxa mais baixa e a mais alta da hora mais recente com troca, em Exalted; sem: sem taxa ou larga demais. */
  lo?: number;
  hi?: number;
  /** O estoque à venda na hora mais recente com troca. */
  stock?: number;
}

/** Abaixo disso trocado em 24 horas, o valor é de poucas trocas e pode enganar. */
export const THIN_VOLUME = 20;

const HOUR = 3600;

/** Arredonda para guardar menos: 4 algarismos significativos bastam para preço. */
const round = (value: number) => Number(value.toPrecision(4));

/** Acima disso (o maior sobre o menor), a faixa da hora não é mostrada. */
const MAX_SPREAD = 3;

/** Quantas horas entram no valor atual: uma hora sozinha oscila demais (na Standard, o Divine vai de 850 a 2400). */
const RECENT_HOURS = 6;

/**
 * O resumo de uma liga a partir das horas guardadas (`hours`: hora unix → valores daquela hora). `latest` é a hora
 * mais nova que a API já tem. O valor atual é a média (geométrica, pesada pelo volume) das últimas 6 horas, e a
 * variação compara com as mesmas 6 horas um dia antes.
 */
export function summarizeLeague(league: string, hours: ReadonlyMap<number, CxHour>, latest: number): CxLeagueFile | null {
  const at = (hour: number) => hours.get(hour)?.[league];
  /** A média das horas de `from` até `to` (inclusive) para o item; nula sem troca nelas. */
  const mean = (id: string, from: number, to: number): number | null => {
    let log = 0;
    let weight = 0;
    for (let hour = from; hour <= to; hour += HOUR) {
      const price = at(hour)?.[id];
      if (price) {
        log += Math.log(price.ex) * price.vol;
        weight += price.vol;
      }
    }
    return weight > 0 ? Math.exp(log / weight) : null;
  };
  let last = latest;
  while (last > latest - 7 * 24 * HOUR && !at(last)) last -= HOUR;
  if (!at(last)) return null;

  const ids = new Set<string>();
  for (let hour = latest - 7 * 24 * HOUR + HOUR; hour <= latest; hour += HOUR) for (const id of Object.keys(at(hour) ?? {})) ids.add(id);

  const items: Record<string, CxItemSummary> = {};
  for (const id of ids) {
    const hist: (number | null)[] = [];
    let vol24 = 0;
    for (let hour = latest - 23 * HOUR; hour <= latest; hour += HOUR) {
      const price = at(hour)?.[id];
      hist.push(price ? round(price.ex) : null);
      if (price) vol24 += price.vol;
    }
    const week: (number | null)[] = [];
    let lastDay: number | null = null;
    for (let day = 6; day >= 0; day -= 1) {
      const value = mean(id, latest - (day + 1) * 24 * HOUR + HOUR, latest - day * 24 * HOUR);
      week.push(value === null ? null : round(value));
      if (value !== null) lastDay = value;
    }
    // Sem troca nas últimas horas, vale a média do último dia com troca.
    const current = mean(id, latest - (RECENT_HOURS - 1) * HOUR, latest) ?? lastDay;
    if (current === null) continue;
    const before = mean(id, latest - (24 + RECENT_HOURS - 1) * HOUR, latest - 24 * HOUR);
    const item: CxItemSummary = { ex: round(current), vol24: Math.round(vol24), change24: before ? round(current / before - 1) : null, hist, week };
    // A faixa e o estoque da hora mais recente com troca do item (nas últimas 6). A API só dá a menor e a maior taxa
    // da hora, e uma ordem avulsa a preço absurdo já estica a faixa: larga demais, ela engana mais do que ajuda.
    for (let hour = latest; hour > latest - RECENT_HOURS * HOUR; hour -= HOUR) {
      const price = at(hour)?.[id];
      if (!price) continue;
      // E longe do valor mostrado (a média das 6 horas), o mercado mudou de uma hora para outra: a faixa contradiria o
      // número ao lado dela.
      const near = price.lo !== undefined && price.hi !== undefined && current >= price.lo / 2 && current <= price.hi * 2;
      if (near && price.hi! <= price.lo! * MAX_SPREAD) {
        item.lo = round(price.lo!);
        item.hi = round(price.hi!);
      }
      if (price.stock) item.stock = price.stock;
      break;
    }
    items[id] = item;
  }

  return {
    league,
    hour: last,
    anchors: { divine: items[DIVINE]?.ex ?? null, chaos: items[CHAOS]?.ex ?? null },
    items,
  };
}

/** O nome da liga num arquivo: só letras, números e hífen. */
export function leagueSlug(league: string): string {
  return (
    league
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-") || "liga"
  );
}

/** Ligas privadas (as do jogo têm "(PL<número>)" no nome) não entram na lista. */
export function isPublicLeague(league: string): boolean {
  return !/\(PL\d+\)/.test(league);
}

/** Uma liga na lista (`data/cx/leagues.json`). */
export interface CxLeagueEntry {
  league: string;
  slug: string;
  /** Itens com valor. */
  items: number;
  hour: number;
  /** Teve troca nas últimas 24 horas; falso na liga que acabou. */
  active: boolean;
}

/** 0: liga da temporada; 1: Standard; 2: Hardcore (as duas). */
function leagueRank(league: string): number {
  if (/^(HC |Hardcore)/i.test(league)) return 2;
  return league === "Standard" ? 1 : 0;
}

/**
 * A lista das ligas: as ativas primeiro (a da temporada, depois a Standard e as Hardcore; a mais negociada na frente) e
 * no fim as que pararam de negociar há mais de um dia (a temporada acabou). A primeira é a que os addons usam enquanto a
 * pessoa não escolhe.
 */
export function leagueList(files: readonly CxLeagueFile[], latest: number): CxLeagueEntry[] {
  return files
    .filter((file) => isPublicLeague(file.league))
    .map((file) => ({ league: file.league, slug: leagueSlug(file.league), items: Object.keys(file.items).length, hour: file.hour, active: file.hour > latest - 24 * HOUR }))
    .sort((a, b) => Number(b.active) - Number(a.active) || leagueRank(a.league) - leagueRank(b.league) || b.items - a.items || a.league.localeCompare(b.league));
}

/**
 * Os limites da API da GGG (pathofexile.com/developer/docs/index#ratelimits). Ficam aqui, e não num arquivo à parte,
 * porque a imagem do câmbio só leva server/cx-sync.ts e este arquivo. Cada resposta pode trazer:
 *
 *   X-Rate-Limit-Rules: client            (as regras que valem, separadas por vírgula)
 *   X-Rate-Limit-Client: 10:5:10          (por janela: máximo de chamadas : janela em s : castigo em s)
 *   X-Rate-Limit-Client-State: 1:5:0      (por janela: chamadas feitas : janela em s : castigo ativo em s)
 *   Retry-After: 10                       (no 429)
 *
 * A doc pede para seguir esses cabeçalhos, e erros 4xx demais (o 429 conta) cortam o acesso. Daqui sai quanto esperar
 * antes da próxima chamada: o castigo ativo, ou a janela inteira quando falta uma chamada para o máximo.
 */

interface HeaderReader {
  get(name: string): string | null;
}

const triples = (value: string | null) =>
  (value ?? "")
    .split(",")
    .map((part) => part.split(":").map(Number))
    .filter((parts): parts is [number, number, number] => parts.length === 3 && parts.every((part) => Number.isFinite(part) && part >= 0));

/** Quantos milissegundos esperar antes da próxima chamada (0: pode seguir). */
export function rateLimitWait(headers: HeaderReader): number {
  let seconds = 0;
  const retry = Number(headers.get("retry-after"));
  if (Number.isFinite(retry) && retry > 0) seconds = retry;
  const rules = (headers.get("x-rate-limit-rules") ?? "")
    .split(",")
    .map((rule) => rule.trim())
    .filter(Boolean);
  for (const rule of rules) {
    const limits = triples(headers.get(`x-rate-limit-${rule}`));
    const states = triples(headers.get(`x-rate-limit-${rule}-state`));
    limits.forEach(([max, period], index) => {
      const state = states[index];
      if (!state) return;
      const [hits, , active] = state;
      if (active > 0) seconds = Math.max(seconds, active);
      else if (max > 0 && hits >= max - 1) seconds = Math.max(seconds, period);
    });
  }
  return seconds * 1000;
}

/** Erro do lado de quem chama (4xx, fora o 429 e o 404 de hora que ainda não existe): tentar de novo só piora. */
export const isClientError = (status: number) => status >= 400 && status < 500 && status !== 429 && status !== 404;
