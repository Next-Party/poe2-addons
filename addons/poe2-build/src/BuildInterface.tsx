import { GggNotice } from "@shared/components/Poe2Bits";
import { useT } from "@shared/i18n";
import { useFromBackground } from "@shared/lib/page-messages";
import { Button } from "@shared/ui/Button";
import { useEffect, useRef, useState } from "react";
import { useMyBuild } from "./build-store";
import { BuildTreeTools } from "./BuildTreeTools";
import { BuildHeadline, BuildView } from "./BuildView";
import { PARTY_STATE, type PartyState } from "./BuildWatch";
import { PhaseSection } from "./PhaseSection";
import { type BuildPhases, type BuildSummary, decodePobCode, parsePhases, parsePob } from "./pob";
import { encodeTreeCode, readPobTree, type TreeFile } from "./tree-data";
import { useTreeFile } from "./TreeView";

/** O resumo com o código da árvore oficial, quando a árvore carregou e a classe existe nela. */
function withTree(build: BuildSummary, xml: string, file: TreeFile | undefined): BuildSummary {
  const pob = file ? readPobTree(xml) : null;
  const tree = pob && file ? encodeTreeCode(pob, file) : null;
  return tree ? { ...build, tree } : build;
}

/**
 * A interface da build da party: a pessoa cola o código do Path of Building, confere o resumo e usa; quem está na mesma
 * sala de voz vê. Embaixo, a build de cada um da sala.
 */
export function BuildInterface() {
  const t = useT();
  const { mine, save } = useMyBuild();
  const party = useFromBackground<PartyState | null>(PARTY_STATE, null);
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<BuildSummary | null>(null);
  const [previewPhases, setPreviewPhases] = useState<BuildPhases | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const treeFile = useTreeFile();

  // A build guardada antes da árvore existir ganha o código da árvore uma vez, quando a árvore carrega.
  const backfilled = useRef(false);
  useEffect(() => {
    if (backfilled.current || !mine || mine.build.tree || !treeFile.data) return;
    backfilled.current = true;
    const data = treeFile.data;
    void decodePobCode(mine.code)
      .then((xml) => {
        const build = withTree(mine.build, xml, data);
        if (build.tree) save({ ...mine, build });
      })
      .catch(() => undefined);
  }, [mine, treeFile.data, save]);

  async function read() {
    setBusy(true);
    setError(false);
    try {
      const xml = await decodePobCode(code);
      const file = treeFile.data ?? (await treeFile.refetch()).data;
      setPreview(withTree(parsePob(xml), xml, file));
      setPreviewPhases(parsePhases(xml));
    } catch {
      setPreview(null);
      setPreviewPhases(null);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  function use() {
    if (!preview) return;
    save({ code: code.trim(), build: preview, at: new Date().toISOString(), ...(previewPhases ? { phases: previewPhases } : {}) });
    setPreview(null);
    setPreviewPhases(null);
    setCode("");
  }

  const others = party?.members.filter((member) => !member.me) ?? [];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("poe2.buildTitle")}</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-400">{t("poe2.buildIntro")}</p>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2.buildMine")}</h2>
          {mine ? (
            <div className="flex flex-col gap-3 rounded-panel bg-base-900 p-4 ring-1 ring-line">
              <BuildView build={mine.build} />
              <BuildTreeTools
                tree={mine.build.tree}
                pobCode={mine.code}
                actions={
                  <>
                    <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(mine.code)}>
                      {t("poe2.buildCopyCode")}
                    </Button>
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => save(null)}>
                      {t("poe2.buildRemove")}
                    </Button>
                  </>
                }
              />
            </div>
          ) : (
            <p className="text-sm text-ink-500">{t("poe2.buildMineEmpty")}</p>
          )}
          <label className="flex flex-col gap-1 text-sm text-ink-300">
            {t(mine ? "poe2.buildPasteOther" : "poe2.buildPaste")}
            <textarea
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setError(false);
              }}
              rows={3}
              spellCheck={false}
              placeholder="eNrt…"
              className="rounded-md bg-base-800 p-2 font-mono text-xs text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500"
            />
          </label>
          <div className="flex items-center gap-3">
            <Button size="sm" onClick={() => void read()} disabled={!code.trim()} loading={busy}>
              {t("poe2.buildRead")}
            </Button>
            {error ? <p className="text-sm text-danger-400">{t("poe2.buildInvalid")}</p> : null}
          </div>
          {preview ? (
            <div className="flex flex-col gap-3 rounded-panel bg-base-900 p-4 ring-1 ring-accent-500">
              <BuildView build={preview} />
              <BuildTreeTools tree={preview.tree} />
              <div>
                <Button size="sm" onClick={use}>
                  {t("poe2.buildUse")}
                </Button>
              </div>
            </div>
          ) : null}
          <p className="text-xs text-ink-500">{t("poe2.buildPrivacy")}</p>
        </section>

        {mine?.phases ? <PhaseSection phases={mine.phases} /> : null}

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2.buildParty")}</h2>
          {!party?.channelId ? <p className="text-sm text-ink-500">{t("poe2.buildNoRoom")}</p> : null}
          {party?.channelId && others.length === 0 ? <p className="text-sm text-ink-500">{t("poe2.buildAlone")}</p> : null}
          <ul className="flex flex-col gap-2">
            {others.map((member) => (
              <li key={member.userId} className="rounded-panel bg-base-900 ring-1 ring-line">
                <button
                  type="button"
                  disabled={!member.build}
                  aria-expanded={open === member.userId}
                  onClick={() => setOpen(open === member.userId ? null : member.userId)}
                  className="flex w-full items-baseline justify-between gap-2 px-4 py-2 text-left text-sm disabled:cursor-default"
                >
                  <span className="font-semibold text-ink-100">{member.name}</span>
                  {member.build ? <BuildHeadline build={member.build} className="text-ink-300" /> : <span className="text-ink-500">{t("poe2.buildNone")}</span>}
                </button>
                {open === member.userId && member.build ? (
                  <div className="border-t border-line px-4 py-3">
                    <BuildView build={member.build} />
                    <div className="mt-3">
                      <BuildTreeTools tree={member.build.tree} />
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <GggNotice />
      </div>
    </div>
  );
}
