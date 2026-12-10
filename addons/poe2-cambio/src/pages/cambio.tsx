import { startPage } from "@shared/page";
import { CambioPanel } from "../CambioPanel";

// Abre exatamente na largura das colunas escolhidas ("Ao lado do item").
startPage({ addon: "poe2-cambio", role: "panel", panel: "cambio", autoWidth: true }, CambioPanel);
