import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { useT } from "@shared/i18n";
import { useFromBackground } from "@shared/lib/page-messages";
import { Button } from "@shared/ui/Button";
import { useState } from "react";
import { AdLine, CATEGORY_NAMES } from "./AdLine";
import { AD_CATEGORIES, type AdCategory, type AdKind, isCharacterName, MAX_ADS, MAX_PRICE, MAX_TITLE, readAd } from "./services";
import { useCharacter, useMyAds } from "./services-store";
import { BOARD_STATE, type BoardState } from "./ServicesWatch";

const FIELD = "h-9 rounded-md bg-base-800 px-3 text-sm text-ink-100 ring-1 ring-line ring-inset placeholder:text-ink-500 focus:ring-accent-500";

/**
 * A interface dos serviços: o personagem, o formulário do anúncio, os anúncios da pessoa e o mural de quem está na
 * mesma sala de voz, com o whisper pronto para copiar.
 */
export function ServicesInterface() {
  const t = useT();
  const { ads, add, remove } = useMyAds();
  const [character, setCharacter] = useCharacter();
  const board = useFromBackground<BoardState | null>(BOARD_STATE, null);
  const [kind, setKind] = useState<AdKind>("offer");
  const [category, setCategory] = useState<AdCategory>("boss");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const characterOk = isCharacterName(character);
  const full = ads.length >= MAX_ADS;
  const others = board?.entries.filter((entry) => !entry.me) ?? [];

  function publish() {
    const ad = readAd({ id: crypto.randomUUID(), kind, category, title, price, character });
    if (!ad || full) return;
    add(ad);
    setTitle("");
    setPrice("");
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-ink-100">{t("services.title")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-400">{t("services.intro")}</p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="flex flex-col gap-3 rounded-panel bg-base-900 p-4 ring-1 ring-line">
            <h2 className="text-base font-semibold text-ink-100">{t("services.newAd")}</h2>
            <label className="flex flex-col gap-1 text-xs text-ink-400">
              {t("services.character")}
              <input
                defaultValue={character}
                key={character}
                onBlur={(event) => setCharacter(event.target.value)}
                maxLength={23}
                placeholder={t("services.characterHint")}
                aria-invalid={!!character && !characterOk}
                className={FIELD}
              />
              {character && !characterOk ? <span className="text-danger-400">{t("services.characterInvalid")}</span> : null}
            </label>
            <form
              className="flex flex-col gap-3"
              onSubmit={(event) => {
                event.preventDefault();
                publish();
              }}
            >
              <div className="flex gap-2">
                <label className="flex flex-1 flex-col gap-1 text-xs text-ink-400">
                  {t("services.kind")}
                  <select value={kind} onChange={(event) => setKind(event.target.value as AdKind)} className={FIELD}>
                    <option value="offer">{t("services.kindOffer")}</option>
                    <option value="want">{t("services.kindWant")}</option>
                  </select>
                </label>
                <label className="flex flex-1 flex-col gap-1 text-xs text-ink-400">
                  {t("services.category")}
                  <select value={category} onChange={(event) => setCategory(event.target.value as AdCategory)} className={FIELD}>
                    {AD_CATEGORIES.map((id) => (
                      <option key={id} value={id}>
                        {t(CATEGORY_NAMES[id])}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                {t("services.adTitle")}
                <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={MAX_TITLE} placeholder={t("services.adTitleHint")} className={FIELD} />
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                {t("services.price")}
                <input value={price} onChange={(event) => setPrice(event.target.value)} maxLength={MAX_PRICE} placeholder={t("services.priceHint")} className={FIELD} />
              </label>
              {full ? <p className="text-xs text-ink-400">{t("services.full", { max: MAX_ADS })}</p> : null}
              <div>
                <Button size="sm" type="submit" disabled={full || !characterOk || !title.trim()}>
                  {t("services.publish")}
                </Button>
              </div>
            </form>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold text-ink-100">{t("services.mine")}</h2>
            {ads.length === 0 ? <p className="text-sm text-ink-500">{t("services.mineEmpty")}</p> : null}
            <ul className="flex flex-col gap-2">
              {ads.map((ad) => (
                <li key={ad.id} className="flex items-center gap-2 rounded-md bg-base-900 px-3 py-2 ring-1 ring-line">
                  <div className="min-w-0 flex-1">
                    <AdLine ad={ad} who={null} />
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => remove(ad.id)}>
                    {t("services.remove")}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("services.board")}</h2>
          {!board?.channelId ? <p className="text-sm text-ink-500">{t("services.boardOutside")}</p> : null}
          {board?.channelId && others.length === 0 ? <p className="text-sm text-ink-500">{t("services.boardEmpty")}</p> : null}
          <ul className="flex flex-col gap-2">
            {others.map((entry) => (
              <li key={`${entry.userId}-${entry.ad.id}`} className="rounded-md bg-base-900 px-3 py-2 ring-1 ring-line">
                <AdLine ad={entry.ad} who={entry.name} />
              </li>
            ))}
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
          <div className="max-w-md">
            <AddonShortcutRows />
          </div>
          <GggNotice />
        </section>
      </div>
    </div>
  );
}
