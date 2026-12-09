import { useT } from "@shared/i18n";
import clsx from "clsx";
import { useId } from "react";
import type { Step } from "./campaign";
import { levelText } from "./ZoneCard";

/**
 * Uma área com o checkbox de concluída. Desmarcar volta a campanha para ela; marcar conclui até ela.
 */
export function StepCheck({
  step,
  done,
  current,
  hasNote = false,
  onCheck,
}: {
  step: Step;
  done: boolean;
  current: boolean;
  hasNote?: boolean;
  onCheck: (checked: boolean) => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <div
      className={clsx(
        "flex items-center gap-2 rounded px-1.5 py-0.5",
        current ? "bg-base-700 text-ink-100" : done ? "text-ink-500" : "text-ink-300",
      )}
      aria-current={current ? "step" : undefined}
    >
      <input
        id={id}
        type="checkbox"
        checked={done}
        onChange={(event) => onCheck(event.target.checked)}
        className="size-3.5 shrink-0 accent-[var(--color-accent-500)]"
      />
      <label htmlFor={id} className={clsx("min-w-0 flex-1 cursor-pointer truncate", done && "line-through decoration-ink-600")}>
        {step.name}
        {step.optional ? <span className="ml-1 text-ink-500">· {t("poe2.campOptional")}</span> : null}
        {step.rewards?.length ? <span className="ml-1 text-accent-400" title={t("poe2.campRewards")}>★</span> : null}
        {hasNote ? <span className="ml-1 text-accent-400">•</span> : null}
      </label>
      <span className="shrink-0 text-[11px] text-ink-500">{levelText(t, step)}</span>
    </div>
  );
}
