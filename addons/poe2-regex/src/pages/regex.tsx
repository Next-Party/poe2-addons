import { startPage } from "@shared/page";
import { RegexPanel } from "../RegexPanel";

startPage({ addon: "poe2-regex", role: "panel", panel: "regex" }, RegexPanel);
