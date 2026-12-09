import { useLocale, useT } from "@shared/i18n";
import clsx from "clsx";
import { useId } from "react";
import type { Step } from "./campaign";
import { levelText, rewardText } from "./ZoneCard";

/**
 * Uma área com o checkbox de concluída e, embaixo, as recompensas permanentes dela. Desmarcar volta a campanha para
 * ela; marcar conclui até ela.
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
  const locale = useLocale();
  const id = useId();
  return (
    <div
      className={clsx(
        "flex items-start gap-2 rounded px-1.5 py-0.5",
        current ? "bg-base-700 text-ink-100" : done ? "text-ink-500" : "text-ink-300",
      )}
      aria-current={current ? "step" : undefined}
    >
      <input
        id={id}
        type="checkbox"
        checked={done}
        onChange={(event) => onCheck(event.target.checked)}
        className="mt-0.5 size-3.5 shrink-0 accent-[var(--color-accent-500)]"
      />
      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer flex-col">
        <span className={clsx("truncate", done && "line-through decoration-ink-600")}>
          {step.name}
          {step.optional ? <span className="ml-1 text-ink-500">· {t("poe2.campOptional")}</span> : null}
          {hasNote ? <span className="ml-1 text-accent-400">•</span> : null}
        </span>
        {step.rewards?.length ? (
          <span className={clsx("text-[11px] leading-tight", done ? "text-ink-500" : "text-accent-300")}>
            <span className="sr-only">{t("poe2.campRewards")}: </span>★ {step.rewards.map((reward) => rewardText(t, reward, locale)).join(" · ")}
          </span>
        ) : null}
      </label>
      <span className="shrink-0 self-start text-[11px] text-ink-500">{levelText(t, step)}</span>
    </div>
  );
}
