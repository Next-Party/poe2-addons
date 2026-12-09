import { startPage } from "@shared/page";
import { CambioPanel } from "../CambioPanel";

startPage({ addon: "poe2-cambio", role: "panel", panel: "cambio" }, CambioPanel);
