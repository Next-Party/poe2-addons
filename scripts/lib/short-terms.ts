/*
  O trecho mais curto de uma linha que não aparece em nenhuma outra: é o que vai no regex da busca do jogo, que tem só
  250 letras. A busca não liga para maiúscula; o número da linha muda de item para item, então o trecho não leva número.
*/

/** Só letras, espaço, vírgula, apóstrofo e hífen: nada que o regex leia como comando. */
const SAFE = /^[a-z][a-z ,'-]*[a-z]$/;

/**
 * O trecho mais curto (de `min` letras para cima) de `line` que nenhuma linha de `others` tem. Empate: o que vem
 * primeiro. Nulo se todo trecho aparece em outra linha.
 */
export function shortestUnique(line: string, others: readonly string[], min = 3): string | null {
  const text = line.toLowerCase();
  const rest = others.map((other) => other.toLowerCase()).filter((other) => other !== text);
  for (let size = min; size <= text.length; size += 1) {
    for (let start = 0; start + size <= text.length; start += 1) {
      const piece = text.slice(start, start + size);
      if (SAFE.test(piece) && !rest.some((other) => other.includes(piece))) return piece;
    }
  }
  return null;
}

/** A linha com cada número ou faixa "(10-14)" trocado por #, como o addon mostra. */
export function withHash(line: string): string {
  return line.replace(/[+-]?\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)/g, "#").replace(/[+-]?\d+(?:\.\d+)?/g, "#");
}
