/** Quanto tempo depois de sair pela borda de cima o foco perdido ainda conta como clique no cabeçalho do card. */
export const CARD_HEADER_GRACE_MS = 1500;

/**
 * Fecha o painel quando a página dele perde o foco (a pessoa voltou ao jogo), menos quando o mouse acabou de sair pela
 * borda de cima: aí ele foi ao cabeçalho do card (arrastar, recolher, travar), que fica no motor, fora desta página, e
 * o foco sai daqui do mesmo jeito. Voltando o mouse ao painel, o foco volta (quando o navegador deixa) e o próximo
 * clique no jogo fecha de novo. Devolve quem desliga.
 */
export function closeOnLeave(close: () => void, target: Window = window, now: () => number = Date.now): () => void {
  const root = target.document.documentElement;
  let towardHeader = -Infinity;
  const onPointerLeave = (event: PointerEvent) => {
    towardHeader = event.clientY <= 0 ? now() : -Infinity;
  };
  const onPointerEnter = () => {
    towardHeader = -Infinity;
    if (!target.document.hasFocus()) target.focus();
  };
  const onBlur = () => {
    if (now() - towardHeader > CARD_HEADER_GRACE_MS) close();
  };
  root.addEventListener("pointerleave", onPointerLeave);
  root.addEventListener("pointerenter", onPointerEnter);
  target.addEventListener("blur", onBlur);
  return () => {
    root.removeEventListener("pointerleave", onPointerLeave);
    root.removeEventListener("pointerenter", onPointerEnter);
    target.removeEventListener("blur", onBlur);
  };
}
