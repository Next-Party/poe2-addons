import { startPage } from "@shared/page";
import { ItemPanel } from "../ItemPanel";

startPage({ addon: "poe2-item", role: "panel", panel: "item" }, ItemPanel);
