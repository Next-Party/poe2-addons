import { startPage } from "@shared/page";
import { ServicesPanel } from "../ServicesPanel";

startPage({ addon: "poe2-servicos", role: "panel", panel: "mural" }, ServicesPanel);
