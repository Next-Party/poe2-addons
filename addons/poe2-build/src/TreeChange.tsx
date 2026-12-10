import { useT } from "@shared/i18n";
import clsx from "clsx";
import { type BuildPhases, phaseFor, previousPhase, treeChange } from "./pob";
import { NODE_KIND, type TreeFile } from "./tree-data";
import { useTreeFile } from "./TreeView";

/** Os nomes dos notáveis e keystones da lista; os outros nós só contam. */
function named(hashes: readonly number[], file: TreeFile | undefined): { names: string[]; others: number } {
  const names: string[] = [];
  let others = 0;
  for (const hash of hashes) {
    const node = file?.nodes[String(hash)];
    if (node && (node[4] === NODE_KIND.notable || node[4] === NODE_KIND.keystone)) names.push(node[3]);
    else others += 1;
  }
  return { names: names.sort((a, b) => a.localeCompare(b)), others };
}

/**
 * O que mudar na árvore ao chegar nesta fase: os notáveis e keystones a pegar e a tirar, pelo nome da árvore oficial, e
 * quantos nós pequenos. Nada na primeira fase ou quando a árvore é a mesma.
 */
export function TreeChange({ phases, level, compact = false }: { phases: BuildPhases; level: number; compact?: boolean }) {
  const t = useT();
  const { data: file } = useTreeFile();
  const now = phaseFor(phases.trees, level);
  const before = previousPhase(phases.trees, now);
  if (!now || !before || !now.hashes) return null;
  const { take, drop } = treeChange(before, now);
  if (take.length === 0 && drop.length === 0) return null;
  const limit = compact ? 4 : 20;
  const rows = [
    { key: "take", label: t("poe2.phaseTake"), tone: "text-success-400", ...named(take, file) },
    { key: "drop", label: t("poe2.phaseDrop"), tone: "text-danger-400", ...named(drop, file) },
  ].filter((row) => row.names.length + row.others > 0);
  return (
    <div className={clsx("flex flex-col", compact ? "gap-0.5" : "gap-1")}>
      <p className="text-ink-400">{t("poe2.phaseTreeChange", { from: before.title })}</p>
      {rows.map((row) => (
        <p key={row.key}>
          <span className={clsx("font-semibold", row.tone)}>{row.label}: </span>
          <span className="text-ink-100">{row.names.slice(0, limit).join(", ")}</span>
          {row.names.length > limit ? <span className="text-ink-400"> {t("poe2.phaseMoreNotables", { count: row.names.length - limit })}</span> : null}
          {row.others > 0 ? <span className="text-ink-500"> {t("poe2.phaseSmallNodes", { count: row.others })}</span> : null}
        </p>
      ))}
    </div>
  );
}
