import { AddonShortcutRows } from "@shared/components/AddonShortcutRows";
import { GggNotice } from "@shared/components/Poe2Bits";
import { useT } from "@shared/i18n";
import { CambioView } from "./CambioView";

/** A interface do câmbio: a tela inteira, o atalho que abre o câmbio sobre o jogo e o aviso da GGG. */
export function CambioInterface() {
  const t = useT();
  return (
    <div className="h-full overflow-y-auto">
      <CambioView />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 pb-8">
        <h2 className="text-base font-semibold text-ink-100">{t("poe2.shortcutsTitle")}</h2>
        <div className="max-w-md">
          <AddonShortcutRows />
        </div>
        <GggNotice />
      </div>
    </div>
  );
}
