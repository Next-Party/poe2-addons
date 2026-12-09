/**
 * Os limites da API da GGG (pathofexile.com/developer/docs/index#ratelimits). Cada resposta pode trazer:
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
