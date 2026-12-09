/*
  Os anúncios de serviço do PoE2. Cada pessoa guarda os seus neste PC e o addon manda só eles a quem está na mesma sala
  de voz (como a build da party); nada fica no servidor. O whisper é texto copiado: a pessoa cola no chat do jogo.
*/

/** O identificador fixo das mensagens dos serviços na sala de voz. */
export const SERVICES_APP_ID = "8c2d4e61-7b3a-4f95-a1d0-6e9b2c5f7a34";

/** "offer": eu faço; "want": eu procuro. */
export type AdKind = "offer" | "want";
export const AD_KINDS: readonly AdKind[] = ["offer", "want"];

export type AdCategory = "campaign" | "boss" | "trial" | "craft" | "maps" | "other";
export const AD_CATEGORIES: readonly AdCategory[] = ["campaign", "boss", "trial", "craft", "maps", "other"];

export interface Ad {
  id: string;
  kind: AdKind;
  category: AdCategory;
  title: string;
  price: string;
  /** O personagem que recebe o whisper. */
  character: string;
}

export const MAX_ADS = 5;
export const MAX_TITLE = 60;
export const MAX_PRICE = 30;

/** Nome de personagem do PoE2: letras, números e _ (sem espaço nem @), de 3 a 23. */
export const CHARACTER_PATTERN = /^[\p{L}\d_]{3,23}$/u;

export const isCharacterName = (name: string) => CHARACTER_PATTERN.test(name.trim());

/** O que vai à sala: os anúncios de quem mandou, ou o pedido para os outros mandarem os deles. */
export type BoardMessage = { t: "ads"; ads: Ad[] } | { t: "hello" };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Tira quebra de linha e caractere de controle (o texto vira whisper) e corta no tamanho. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Um anúncio válido, ou nulo. Serve para o que a pessoa escreveu e para o que chega dos outros. */
export function readAd(value: unknown): Ad | null {
  if (!isRecord(value)) return null;
  const kind = AD_KINDS.find((item) => item === value.kind);
  const category = AD_CATEGORIES.find((item) => item === value.category);
  const title = cleanText(value.title, MAX_TITLE);
  const character = cleanText(value.character, 23);
  const id = cleanText(value.id, 40);
  if (!kind || !category || !title || !id || !isCharacterName(character)) return null;
  return { id, kind, category, title, price: cleanText(value.price, MAX_PRICE), character };
}

export function readAds(value: unknown): Ad[] {
  return Array.isArray(value) ? value.map(readAd).filter((ad): ad is Ad => ad !== null).slice(0, MAX_ADS) : [];
}

export function encodeBoard(message: BoardMessage): string {
  return JSON.stringify(message.t === "ads" ? { t: "ads", ads: message.ads.slice(0, MAX_ADS) } : message);
}

/** Confere o que chegou da sala antes de mostrar: só o formato esperado, com textos curtos. */
export function readBoard(payload: string): BoardMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(payload);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  if (value.t === "hello") return { t: "hello" };
  if (value.t === "ads") return { t: "ads", ads: readAds(value.ads) };
  return null;
}

/**
 * O whisper para colar no chat do jogo: `@Personagem` e a frase. `template` é a frase no idioma da pessoa, com
 * `{title}` no lugar do serviço.
 */
export function whisperFor(ad: Pick<Ad, "character" | "title">, template: string): string {
  return `@${ad.character} ${template.replace("{title}", ad.title)}`;
}
