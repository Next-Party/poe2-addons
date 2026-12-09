import { startPage } from "@shared/page";
import { BuildPanel } from "../BuildPanel";

startPage({ addon: "poe2-build", role: "panel", panel: "party" }, BuildPanel);
