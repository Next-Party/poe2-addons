import { useT } from "@shared/i18n";
import { Button } from "@shared/ui/Button";
import { type ReactNode, useState } from "react";
import { PLANNER_FOLDER, PLANNER_SITE, plannerFileName, toPlannerBuild } from "./build-planner";
import { decodePobCode } from "./pob";
import { treeUrl } from "./tree-data";
import { TreeView, useTreeFile } from "./TreeView";

/**
 * O que dá para fazer com a árvore de uma build: abrir no site oficial, ver aqui e, na build da própria pessoa (com o
 * código do PoB), baixar o arquivo do planejador de build do jogo.
 */
export function BuildTreeTools({ tree, pobCode, actions }: { tree?: string; pobCode?: string; actions?: ReactNode }) {
  const t = useT();
  const file = useTreeFile();
  const [show, setShow] = useState(false);
  const [plannerError, setPlannerError] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  async function download() {
    setPlannerError(false);
    try {
      if (!pobCode || !file.data) throw new Error("no_data");
      const build = toPlannerBuild(await decodePobCode(pobCode), file.data, {
        description: t("poe2tools.plannerDescription"),
        attribute: { str: t("poe2tools.attrStr"), dex: t("poe2tools.attrDex"), int: t("poe2tools.attrInt") },
      });
      if (!build) throw new Error("no_tree");
      const blob = new Blob([JSON.stringify(build, null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = plannerFileName(build);
      link.click();
      URL.revokeObjectURL(link.href);
      setDownloaded(true);
    } catch {
      setPlannerError(true);
    }
  }

  if (!tree && !pobCode && !actions) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {tree ? (
          <>
            <Button size="sm" variant="outline" aria-expanded={show} onClick={() => setShow(!show)}>
              {t(show ? "poe2tools.treeHide" : "poe2tools.treeShow")}
            </Button>
            <a
              href={treeUrl(tree)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-8 items-center rounded-[10px] px-3 text-xs font-semibold text-ink-200 ring-1 ring-line-strong ring-inset hover:bg-base-800 hover:text-ink-100"
            >
              {t("poe2tools.treeOpenSite")}
            </a>
          </>
        ) : null}
        {pobCode ? (
          <Button size="sm" variant="outline" onClick={() => void download()} disabled={!file.data} loading={file.isLoading}>
            {t("poe2tools.plannerDownload")}
          </Button>
        ) : null}
        {/* As ações da build (copiar, tirar) na mesma fileira, e não numa segunda linha de botões. */}
        {actions}
      </div>
      {show && tree ? <TreeView code={tree} /> : null}
      {plannerError ? <p className="text-sm text-danger-400">{t("poe2tools.plannerFailed")}</p> : null}
      {pobCode && downloaded ? (
        <p className="text-xs text-ink-400">
          {t("poe2tools.plannerHelp", { folder: PLANNER_FOLDER })}{" "}
          <a href={PLANNER_SITE} target="_blank" rel="noreferrer" className="text-accent-300 underline">
            {t("poe2tools.plannerSite")}
          </a>
        </p>
      ) : null}
    </div>
  );
}
