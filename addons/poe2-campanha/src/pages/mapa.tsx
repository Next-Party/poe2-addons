import { startPage } from "@shared/page";
import { MapPanel } from "../MapPanel";

startPage({ addon: "poe2-campanha", role: "panel", panel: "mapa" }, MapPanel);
