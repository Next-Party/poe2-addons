import { type MessageKey, useT } from "@shared/i18n";
import { useState } from "react";
import { type Ad, type AdCategory, whisperFor } from "./services";
import { copyText } from "./services-store";

export const CATEGORY_NAMES: Record<AdCategory, MessageKey> = {
  campaign: "services.catCampaign",
  boss: "services.catBoss",
  trial: "services.catTrial",
  craft: "services.catCraft",
  maps: "services.catMaps",
  other: "services.catOther",
};

/** O whisper do anúncio no idioma da pessoa. */
export function useWhisper(): (ad: Ad) => string {
  const t = useT();
  return (ad) => whisperFor(ad, t(ad.kind === "offer" ? "services.whisperOffer" : "services.whisperWant", { title: ad.title }));
}

/** Um anúncio: tipo, serviço, título e preço; com `who` (de outra pessoa), quem é e o botão de copiar o whisper. */
export function AdLine({ ad, who, compact = false }: { ad: Ad; who: string | null; compact?: boolean }) {
  const t = useT();
  const whisper = useWhisper();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className={ad.kind === "offer" ? "text-xs font-semibold text-success-400" : "text-xs font-semibold text-accent-400"}>
        {t(ad.kind === "offer" ? "services.kindOffer" : "services.kindWant")}
      </span>
      <span className="text-xs text-ink-500">{t(CATEGORY_NAMES[ad.category])}</span>
      <span className="min-w-0 flex-1 truncate font-semibold text-ink-100">{ad.title}</span>
      {ad.price ? <span className="text-xs text-rarity-currency">{ad.price}</span> : null}
      {who !== null ? (
        <span className="basis-full text-xs text-ink-400">
          {t("services.by", { name: who, character: ad.character })}
        </span>
      ) : null}
      {who !== null ? (
        <button
          type="button"
          onClick={async () => setCopied(await copyText(whisper(ad)))}
          className={compact ? "text-xs text-brand-300 hover:underline" : "rounded-md bg-base-700 px-2 py-1 text-xs text-ink-100 hover:bg-base-600"}
        >
          {t(copied ? "services.copied" : "services.copyWhisper")}
        </button>
      ) : null}
    </div>
  );
}
