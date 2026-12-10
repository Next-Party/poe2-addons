import { currentStep, type Progress, type Step } from "./campaign";

/*
  A campanha pelo log do jogo: a leitura do Client.txt é a de shared/lib/poe2-log.ts (a mesma da build). Aqui fica só o
  que é da campanha: achar o passo da área e avançar até ele.
*/
export { createLogTail, locateLog, parseAreas, type AreaEntered, type LogState } from "@shared/lib/poe2-log";

/**
 * O passo da área do log. O jogo às vezes escreve a área com "c_" na frente ou com um "_" a mais ou a menos no fim
 * (G4_9_ nos dados); nos três casos vale a mesma área.
 */
export function stepForArea(steps: readonly Step[], area: string): Step | null {
  const byId = new Map(steps.map((step) => [step.id.toLowerCase(), step]));
  const id = area.toLowerCase().replace(/^c_(?=[gp]\d)/, "");
  return byId.get(id) ?? byId.get(id.replace(/_+$/, "")) ?? byId.get(`${id}_`) ?? null;
}

/**
 * Entrou numa área da campanha: se ela vem depois da atual, a campanha vai até ela e a atual fica concluída agora (como
 * no avanço pelo atalho). Voltar à cidade ou a uma área anterior não muda nada: só se avança pelo log.
 */
export function enterArea(steps: readonly Step[], progress: Progress, area: string, now: number): Progress {
  const target = stepForArea(steps, area);
  const current = currentStep(steps, progress.step);
  if (!target || !current || target.index <= current.index) return progress;
  return { step: target.id, done: { ...progress.done, [current.id]: now }, started: progress.started ?? now };
}
