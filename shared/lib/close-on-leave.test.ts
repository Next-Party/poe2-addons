import { describe, expect, it, vi } from "vitest";
import { CARD_HEADER_GRACE_MS, closeOnLeave } from "./close-on-leave";

function leave(clientY: number) {
  const event = new Event("pointerleave") as Event & { clientY: number };
  Object.defineProperty(event, "clientY", { value: clientY });
  document.documentElement.dispatchEvent(event);
}

describe("closeOnLeave", () => {
  it("o mouse saiu pela borda de cima (cabeçalho do card): perder o foco não fecha", () => {
    let time = 1000;
    const close = vi.fn();
    const stop = closeOnLeave(close, window, () => time);
    leave(-3);
    window.dispatchEvent(new Event("blur"));
    expect(close).not.toHaveBeenCalled();
    // Bem depois (foi ao jogo passando pelo cabeçalho): fecha.
    time += CARD_HEADER_GRACE_MS + 1;
    window.dispatchEvent(new Event("blur"));
    expect(close).toHaveBeenCalledTimes(1);
    stop();
  });

  it("saiu por outro lado, ou nem saiu: voltar ao jogo fecha", () => {
    const close = vi.fn();
    const stop = closeOnLeave(close);
    leave(120);
    window.dispatchEvent(new Event("blur"));
    expect(close).toHaveBeenCalledTimes(1);
    stop();
    window.dispatchEvent(new Event("blur"));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("recolhido no motor (quadro sem altura): o clique em Abrir não fecha o painel", () => {
    const close = vi.fn();
    const height = Object.getOwnPropertyDescriptor(window, "innerHeight");
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 0 });
    const stop = closeOnLeave(close);
    window.dispatchEvent(new Event("blur"));
    expect(close).not.toHaveBeenCalled();
    // Aberto de novo (o quadro voltou a ter altura): voltar ao jogo fecha, como sempre.
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 300 });
    window.dispatchEvent(new Event("blur"));
    expect(close).toHaveBeenCalledTimes(1);
    stop();
    if (height) Object.defineProperty(window, "innerHeight", height);
  });
});
