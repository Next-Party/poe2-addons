/*
  As teclas no teste do guia (addons/guide-page.tsx): no app quem ouve os atalhos é o NextParty, no Windows; no site,
  a própria página confere cada tecla apertada contra as do manifesto (o formato do kit: "Ctrl+Alt+KeyX").
*/

export interface PressedKey {
  code: string;
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

const MODIFIERS: Record<string, "ctrlKey" | "altKey" | "shiftKey" | "metaKey"> = {
  ctrl: "ctrlKey",
  control: "ctrlKey",
  commandorcontrol: "ctrlKey",
  alt: "altKey",
  shift: "shiftKey",
  meta: "metaKey",
  super: "metaKey",
  cmd: "metaKey",
  command: "metaKey",
};

/** A tecla apertada é a do atalho: os mesmos modificadores (nem um a mais) e a mesma tecla, pelo código físico. */
export function matchesAccelerator(event: PressedKey, accelerator: string): boolean {
  const parts = accelerator.split("+").map((part) => part.trim()).filter(Boolean);
  const main = parts.pop();
  if (!main) return false;
  const wanted = { ctrlKey: false, altKey: false, shiftKey: false, metaKey: false };
  for (const part of parts) {
    const modifier = MODIFIERS[part.toLowerCase()];
    if (!modifier) return false;
    wanted[modifier] = true;
  }
  for (const name of Object.keys(wanted) as (keyof typeof wanted)[]) if (event[name] !== wanted[name]) return false;
  // "KeyX", "Digit1", "PageDown", "F5"… comparam pelo código; uma letra solta ("X") também vale.
  if (event.code === main) return true;
  if (/^[A-Z]$/i.test(main)) return event.code === `Key${main.toUpperCase()}`;
  if (/^\d$/.test(main)) return event.code === `Digit${main}`;
  return event.key.toLowerCase() === main.toLowerCase();
}

/** O atalho do manifesto que a tecla apertada aciona, se algum. */
export function shortcutFor(event: PressedKey, shortcuts: readonly { id: string; default?: string }[]): string | null {
  return shortcuts.find((shortcut) => shortcut.default && matchesAccelerator(event, shortcut.default))?.id ?? null;
}
