import { useEffect, useRef, useState } from "react";
import { MAX_NOTE } from "./campaign";

const SAVE_DELAY_MS = 400;

/**
 * A nota de uma área. Guarda enquanto a pessoa digita (com uma pausa curta) e, no que faltar, quando o campo sai da
 * tela: fechar a edição com Esc ou voltar ao jogo não perde o que foi escrito.
 */
export function NoteField({
  zoneId,
  note,
  save,
  rows,
  placeholder,
  className,
}: {
  zoneId: string;
  note: string | undefined;
  save: (zoneId: string, text: string) => void;
  rows: number;
  placeholder?: string;
  className: string;
}) {
  const [text, setText] = useState(note ?? "");
  const pending = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const latestSave = useRef(save);
  latestSave.current = save;

  // Outra página mudou a nota (ou a área mudou): segue o guardado, menos no meio da digitação.
  useEffect(() => {
    if (!pending.current) setText(note ?? "");
  }, [note, zoneId]);

  useEffect(
    () => () => {
      const waiting = pending.current;
      if (!waiting) return;
      clearTimeout(waiting.timer);
      pending.current = null;
      latestSave.current(zoneId, waiting.text);
    },
    [zoneId],
  );

  const change = (next: string) => {
    setText(next);
    if (pending.current) clearTimeout(pending.current.timer);
    const timer = setTimeout(() => {
      pending.current = null;
      latestSave.current(zoneId, next);
    }, SAVE_DELAY_MS);
    pending.current = { text: next, timer };
  };

  return (
    <textarea
      value={text}
      onChange={(event) => change(event.target.value)}
      rows={rows}
      maxLength={MAX_NOTE}
      placeholder={placeholder}
      className={className}
    />
  );
}
