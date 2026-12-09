import { describe, expect, it } from "vitest";
import { matchesAccelerator, type PressedKey, shortcutFor } from "./keys";

const press = (code: string, mods: Partial<PressedKey> = {}, key = ""): PressedKey => ({ code, key, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods });

describe("matchesAccelerator", () => {
  it("confere modificadores e o código da tecla", () => {
    expect(matchesAccelerator(press("KeyX", { ctrlKey: true, altKey: true }), "Ctrl+Alt+KeyX")).toBe(true);
    expect(matchesAccelerator(press("PageDown", { ctrlKey: true, altKey: true }), "Ctrl+Alt+PageDown")).toBe(true);
    expect(matchesAccelerator(press("F8"), "F8")).toBe(true);
  });

  it("modificador a mais ou a menos não vale", () => {
    expect(matchesAccelerator(press("KeyX", { ctrlKey: true }), "Ctrl+Alt+KeyX")).toBe(false);
    expect(matchesAccelerator(press("KeyX", { ctrlKey: true, altKey: true, shiftKey: true }), "Ctrl+Alt+KeyX")).toBe(false);
    expect(matchesAccelerator(press("KeyY", { ctrlKey: true, altKey: true }), "Ctrl+Alt+KeyX")).toBe(false);
  });

  it("aceita letra e número soltos", () => {
    expect(matchesAccelerator(press("KeyD", { altKey: true }), "Alt+D")).toBe(true);
    expect(matchesAccelerator(press("Digit1", { ctrlKey: true }), "Ctrl+1")).toBe(true);
  });

  it("modificador desconhecido não casa", () => {
    expect(matchesAccelerator(press("KeyX"), "Hyper+KeyX")).toBe(false);
  });
});

describe("shortcutFor", () => {
  it("acha o atalho do manifesto pela tecla", () => {
    const shortcuts = [
      { id: "next", default: "Ctrl+Alt+PageDown" },
      { id: "previous", default: "Ctrl+Alt+PageUp" },
      { id: "sem-tecla" },
    ];
    expect(shortcutFor(press("PageUp", { ctrlKey: true, altKey: true }), shortcuts)).toBe("previous");
    expect(shortcutFor(press("PageUp"), shortcuts)).toBeNull();
  });
});
