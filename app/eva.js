import { clock } from "./core/time-engine.js";
import { createEvaView } from "./eva/adapter.js";
export const eva = createEvaView(clock);
window.EVA = eva;
