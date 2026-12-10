import type { DesktopGameFiles } from "@shared/host";
import { describe, expect, it } from "vitest";
import { newProgress, stepsOf, type Progress } from "./campaign";
import { createLogTail, enterArea, locateLog, parseAreas, stepForArea } from "./game-log";

const zone = (id: string, name: string, level: number, town = false) => ({ id, name, level, town, waypoint: true, bosses: 0, connections: [] });
const steps = stepsOf({
  source: { from: "teste", gameVersion: "0" },
  acts: [
    { act: 1, zones: [zone("G1_1", "The Riverbank", 1), zone("G1_town", "Clearfell Encampment", 15, true), zone("G1_2", "Clearfell", 2), zone("G1_3", "Mud Burrow", 3)] },
    { act: 4, zones: [zone("G4_9_", "Kedge Bay", 40)] },
  ],
});

const line = (area: string, level = 1) => `2026/12/10 01:02:03 123456 abc [INFO Client 1] Generating level ${level} area "${area}" with seed 42`;

describe("log do jogo: linhas", () => {
  it("acha as áreas na ordem, e não a mesma frase dita no chat", () => {
    const text = [line("G1_1"), "2026/12/10 01:02:04 1 a [INFO Client 1] @From Ana: Generating level 9 area \"G1_3\"", line("G1_town", 15)].join("\r\n");
    expect(parseAreas(text)).toEqual([
      { area: "g1_1", level: 1 },
      { area: "g1_town", level: 15 },
    ]);
  });

  it("acha o passo mesmo com c_ na frente ou com o _ do fim diferente", () => {
    expect(stepForArea(steps, "g1_2")?.id).toBe("G1_2");
    expect(stepForArea(steps, "c_g1_2")?.id).toBe("G1_2");
    expect(stepForArea(steps, "g4_9")?.id).toBe("G4_9_");
    expect(stepForArea(steps, "hideoutcave")).toBeNull();
  });
});

describe("log do jogo: avançar", () => {
  const at = (step: string, done: Record<string, number> = {}): Progress => ({ step, done, started: 1 });

  it("vai até a área nova e marca a atual como concluída agora", () => {
    expect(enterArea(steps, at("G1_1"), "g1_2", 50)).toEqual({ step: "G1_2", done: { G1_1: 50 }, started: 1 });
  });

  it("começa a contar o tempo no primeiro avanço", () => {
    expect(enterArea(steps, newProgress(), "g1_town", 7)).toEqual({ step: "G1_town", done: { G1_1: 7 }, started: 7 });
  });

  it("voltar à cidade, repetir a área ou entrar fora da campanha não muda nada", () => {
    const progress = at("G1_2", { G1_1: 5 });
    expect(enterArea(steps, progress, "g1_town", 9)).toBe(progress);
    expect(enterArea(steps, progress, "g1_2", 9)).toBe(progress);
    expect(enterArea(steps, progress, "hideoutcave", 9)).toBe(progress);
  });
});

/** Uma pasta do jogo de mentira: o log cresce entre as leituras e o host lê a partir de `from`. */
function fakeFiles(roots: { id: string; path: string; log?: () => string }[]) {
  const reads: number[] = [];
  const files: DesktopGameFiles = {
    roots: async () => roots.map(({ id, path }) => ({ id, path, label: path })),
    list: async (folder, root) => {
      const found = roots.find((item) => item.id === root);
      if (folder !== "logs" || !found?.log) return [];
      return [{ name: "Client.txt", size: found.log().length, modified: 0 }];
    },
    read: async (_folder, root, _name, from = 0) => {
      reads.push(from);
      const text = roots.find((item) => item.id === root)!.log!();
      return { text: text.slice(from), size: text.length };
    },
  };
  return { files, reads };
}

describe("log do jogo: leitura", () => {
  it("acha a pasta que tem o log e, sem nenhuma, pede para escolher", async () => {
    expect((await locateLog(fakeFiles([{ id: "a", path: "C:/jogo" }, { id: "b", path: "F:/jogo", log: () => "" }]).files)).state).toEqual({
      kind: "reading",
      folder: "F:/jogo",
    });
    expect((await locateLog(fakeFiles([{ id: "a", path: "C:/jogo" }]).files)).state).toEqual({ kind: "noLog", folder: "C:/jogo" });
    expect((await locateLog(fakeFiles([]).files)).state).toEqual({ kind: "noFolder" });
  });

  it("o que já estava no log é histórico; depois lê só o que cresceu", async () => {
    let log = `${line("G1_1")}\n${line("G1_town")}\n`;
    const { files, reads } = fakeFiles([{ id: "a", path: "F:/jogo", log: () => log }]);
    const tail = createLogTail(files);

    const first = await tail.tick();
    expect(first.state).toEqual({ kind: "reading", folder: "F:/jogo" });
    expect(first.areas).toEqual([]);
    expect(first.history?.areas.map((item) => item.area)).toEqual(["g1_1", "g1_town"]);

    expect((await tail.tick()).areas).toEqual([]);
    const before = log.length;
    log += `${line("G1_2", 2)}\n${line("G1_3", 3)}\n`;
    const next = await tail.tick();
    expect(next.areas.map((item) => item.area)).toEqual(["g1_2", "g1_3"]);
    expect(next.history).toBeUndefined();
    expect(reads).toEqual([0, before]);
  });

  it("a linha que o jogo ainda está escrevendo espera a próxima leitura", async () => {
    let log = "";
    const { files } = fakeFiles([{ id: "a", path: "F:/jogo", log: () => log }]);
    const tail = createLogTail(files);
    await tail.tick();
    const whole = `${line("G1_2", 2)}\n`;
    log += whole.slice(0, 40);
    expect((await tail.tick()).areas).toEqual([]);
    log += whole.slice(40);
    expect((await tail.tick()).areas).toEqual([{ area: "g1_2", level: 2 }]);
  });

  it("se o log encolher (o jogo recomeçou), lê de novo pelo fim", async () => {
    let log = `${line("G1_1")}\n${line("G1_2")}\n`;
    const { files } = fakeFiles([{ id: "a", path: "F:/jogo", log: () => log }]);
    const tail = createLogTail(files);
    await tail.tick();
    log = `${line("G1_3")}\n`;
    expect((await tail.tick()).areas.map((item) => item.area)).toEqual(["g1_3"]);
  });
});
