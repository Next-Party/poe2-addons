import { describe, expect, it } from "vitest";
import { connectionNames, currentStep, moveStep, searchSteps, setNote, stepsOf } from "./campaign";

const zone = (id: string, name: string, level: number, connections: string[] = []) => ({ id, name, level, town: false, waypoint: true, bosses: 0, connections });
const file = {
  source: { from: "teste", gameVersion: "0" },
  acts: [
    { act: 1, zones: [zone("G1_1", "The Riverbank", 1, ["G1_2"]), zone("G1_2", "Clearfell", 2, ["G1_1", "G1_3", "G1_3"])] },
    { act: 2, zones: [zone("G2_1", "Vastiri Outskirts", 16)] },
  ],
};

describe("campanha", () => {
  const steps = stepsOf(file);

  it("põe as áreas de todos os atos em ordem, com o número do passo", () => {
    expect(steps.map((step) => [step.act, step.index, step.name])).toEqual([
      [1, 0, "The Riverbank"],
      [1, 1, "Clearfell"],
      [2, 2, "Vastiri Outskirts"],
    ]);
  });

  it("começa no primeiro passo e para nas pontas", () => {
    expect(currentStep(steps, null)?.id).toBe("G1_1");
    expect(currentStep(steps, "sumiu")?.id).toBe("G1_1");
    expect(moveStep(steps, "G1_1", 1)).toBe("G1_2");
    expect(moveStep(steps, "G1_1", -1)).toBe("G1_1");
    expect(moveStep(steps, "G2_1", 1)).toBe("G2_1");
  });

  it("dá o nome das áreas ligadas, sem repetir nem citar o que não está nos dados", () => {
    expect(connectionNames(steps[1]!, steps)).toEqual(["The Riverbank"]);
  });

  it("procura a área sem acento e sem caixa", () => {
    expect(searchSteps(steps, "clear").map((step) => step.id)).toEqual(["G1_2"]);
    expect(searchSteps(steps, "  ")).toEqual([]);
  });

  it("guarda a nota curta e apaga a vazia", () => {
    const notes = setNote({}, "G1_1", "pegar a gema");
    expect(notes).toEqual({ G1_1: "pegar a gema" });
    expect(setNote(notes, "G1_1", "   ")).toEqual({});
    expect(setNote({}, "G1_2", "x".repeat(900)).G1_2).toHaveLength(500);
  });
});
