import { describe, expect, it } from "vitest";
import {
  actTimes,
  advance,
  back,
  connectionNames,
  currentStep,
  formatDuration,
  goTo,
  isDone,
  isFinished,
  newProgress,
  notesFromJson,
  searchSteps,
  setDone,
  setNote,
  shownLevel,
  stepsOf,
  type Progress,
} from "./campaign";
import { activateByName, CHARS_KEY, parseCharacters, readCharacters } from "./campaign-store";

const zone = (id: string, name: string, level: number, extra: { connections?: string[]; optional?: boolean; town?: boolean } = {}) => ({
  id,
  name,
  level,
  town: extra.town ?? false,
  waypoint: true,
  bosses: 0,
  connections: extra.connections ?? [],
  ...(extra.optional ? { optional: true } : {}),
});
const file = {
  source: { from: "teste", gameVersion: "0" },
  acts: [
    {
      act: 1,
      zones: [
        zone("G1_1", "The Riverbank", 1, { connections: ["G1_2"] }),
        zone("G1_town", "Clearfell Encampment", 15, { town: true }),
        zone("G1_2", "Clearfell", 2, { connections: ["G1_1", "G1_3", "G1_3"] }),
        zone("G1_3", "Mud Burrow", 3, { optional: true }),
      ],
    },
    { act: 2, zones: [zone("G2_1", "Vastiri Outskirts", 16)] },
    { act: 5, interlude: 1, zones: [zone("P1_1", "Scorched Farmlands", 54)] },
  ],
};
const steps = stepsOf(file);
const at = (step: string, done: Record<string, number> = {}, started: number | null = 0): Progress => ({ step, done, started });
const ids = (progress: Progress) => steps.filter((step) => isDone(step, steps, progress)).map((step) => step.id);

describe("campanha: passos", () => {
  it("põe as áreas de todos os atos e interlúdios em ordem, com o número do passo", () => {
    expect(steps.map((step) => [step.act, step.index, step.id, step.interlude])).toEqual([
      [1, 0, "G1_1", undefined],
      [1, 1, "G1_town", undefined],
      [1, 2, "G1_2", undefined],
      [1, 3, "G1_3", undefined],
      [2, 4, "G2_1", undefined],
      [5, 5, "P1_1", 1],
    ]);
  });

  it("começa no primeiro passo, também se a área guardada saiu dos dados", () => {
    expect(currentStep(steps, null)?.id).toBe("G1_1");
    expect(currentStep(steps, "sumiu")?.id).toBe("G1_1");
  });

  it("não mostra o nível da cidade, que nos dados é o do fim do ato", () => {
    expect(shownLevel(steps[1]!)).toBeNull();
    expect(shownLevel(steps[2]!)).toBe(2);
  });
});

describe("campanha: avançar e voltar", () => {
  it("avançar conclui a atual (com a hora) e vai à próxima; a primeira vez marca o começo", () => {
    const next = advance(steps, newProgress(), 1000);
    expect(next).toEqual({ step: "G1_town", done: { G1_1: 1000 }, started: 1000 });
    expect(ids(next)).toEqual(["G1_1"]);
  });

  it("sem áreas carregadas, avançar e voltar não mexem no progresso guardado", () => {
    const saved = at("G1_2", { G1_1: 5 });
    expect(advance([], saved, 9)).toBe(saved);
    expect(back([], saved)).toBe(saved);
  });

  it("pula as opcionais só quando a pessoa pede", () => {
    expect(advance(steps, at("G1_2"), 1).step).toBe("G1_3");
    expect(advance(steps, at("G1_2"), 1, true).step).toBe("G2_1");
    expect(back(steps, at("G2_1"), true).step).toBe("G1_2");
  });

  it("na última área, avançar a marca e a campanha fica concluída; voltar desmarca", () => {
    const end = advance(steps, at("P1_1"), 50);
    expect(end.step).toBe("P1_1");
    expect(isFinished(steps, end)).toBe(true);
    expect(isFinished(steps, back(steps, end))).toBe(false);
    expect(back(steps, end).step).toBe("P1_1");
  });

  it("voltar desmarca a anterior e apaga a hora dela; no começo, fica", () => {
    const progress = at("G1_2", { G1_1: 1, G1_town: 2 });
    expect(back(steps, progress)).toEqual({ step: "G1_town", done: { G1_1: 1 }, started: 0 });
    expect(back(steps, at("G1_1"))).toEqual(at("G1_1"));
  });
});

describe("campanha: checkbox", () => {
  it("desmarcar uma área três passos atrás volta a campanha para ela e desmarca as de depois", () => {
    const progress = at("G2_1", { G1_1: 1, G1_town: 2, G1_2: 3, G1_3: 4 });
    const back3 = setDone(steps, progress, "G1_town", false, 99);
    expect(back3.step).toBe("G1_town");
    expect(back3.done).toEqual({ G1_1: 1 });
    expect(ids(back3)).toEqual(["G1_1"]);
  });

  it("marcar uma área à frente conclui ela e as de antes, e segue para a próxima", () => {
    const progress = setDone(steps, at("G1_town", { G1_1: 1 }), "G1_2", true, 7);
    expect(progress.step).toBe("G1_3");
    expect(progress.done).toEqual({ G1_1: 1, G1_town: 7, G1_2: 7 });
  });

  it("ir para uma área pela busca marca as de antes sem hora", () => {
    const progress = goTo(steps, at("G1_1"), "G2_1");
    expect(ids(progress)).toEqual(["G1_1", "G1_town", "G1_2", "G1_3"]);
    expect(progress.done).toEqual({});
  });

  it("voltar ao primeiro passo zera o começo (recomeçar)", () => {
    expect(goTo(steps, at("G2_1", { G1_1: 1 }, 1), "G1_1")).toEqual({ step: "G1_1", done: {}, started: null });
  });
});

describe("campanha: tempo por ato", () => {
  it("conta cada ato do fim do anterior até a última área dele, e o atual até agora", () => {
    const progress = at("P1_1", { G1_1: 10, G1_town: 20, G1_2: 30, G1_3: 60_010, G2_1: 180_010 }, 10);
    expect(actTimes(steps, progress, 200_010)).toEqual([
      { act: 1, ms: 60_000, running: false },
      { act: 2, ms: 120_000, running: false },
      { act: 5, ms: 20_000, running: true },
    ]);
  });

  it("sem horas (área marcada de uma vez), o tempo fica em branco", () => {
    expect(actTimes(steps, goTo(steps, at("G1_1", {}, 0), "G2_1"), 5)[0]).toEqual({ act: 1, ms: null, running: false });
  });

  it("antes do primeiro avanço não há tempo", () => {
    expect(actTimes(steps, newProgress(), 5)).toEqual([]);
  });

  it("escreve a duração curta", () => {
    expect(formatDuration(40_000)).toBe("40s");
    expect(formatDuration(12 * 60_000)).toBe("12min");
    expect(formatDuration(65 * 60_000)).toBe("1h 05min");
  });
});

describe("campanha: áreas e notas", () => {
  it("dá o nome das áreas ligadas, sem repetir nem citar o que não está nos dados", () => {
    expect(connectionNames(steps[2]!, steps)).toEqual(["The Riverbank", "Mud Burrow"]);
  });

  it("procura a área sem acento e sem caixa", () => {
    expect(searchSteps(steps, "clear").map((step) => step.id)).toEqual(["G1_town", "G1_2"]);
    expect(searchSteps(steps, "  ")).toEqual([]);
  });

  it("usa o nome oficial no idioma da pessoa e acha a área pelo nome em inglês também", () => {
    const translated = {
      ...file,
      acts: [
        {
          act: 1,
          zones: [
            {
              ...zone("G1_1", "The Riverbank", 1),
              bossNames: ["The Bloated Miller"],
              i18n: { "pt-BR": { name: "Margem do Rio", bossNames: ["O Moleiro Inchado"] }, es: { name: "La orilla del río" } },
            },
            zone("G1_2", "Clearfell", 2),
          ],
        },
      ],
    };
    const pt = stepsOf(translated, "pt-BR");
    expect(pt.map((step) => [step.name, step.nameEn, step.bossNames])).toEqual([
      ["Margem do Rio", "The Riverbank", ["O Moleiro Inchado"]],
      ["Clearfell", "Clearfell", undefined],
    ]);
    // Sem chefes traduzidos no espanhol, fica o nome em inglês; em inglês, nada muda.
    expect(stepsOf(translated, "es")[0]).toMatchObject({ name: "La orilla del río", bossNames: ["The Bloated Miller"] });
    expect(stepsOf(translated, "en")[0]).toMatchObject({ name: "The Riverbank", bossNames: ["The Bloated Miller"] });
    expect(searchSteps(pt, "margem").map((step) => step.id)).toEqual(["G1_1"]);
    expect(searchSteps(pt, "riverbank").map((step) => step.id)).toEqual(["G1_1"]);
  });

  it("guarda a nota curta e apaga a vazia", () => {
    const notes = setNote({}, "G1_1", "pegar a gema");
    expect(notes).toEqual({ G1_1: "pegar a gema" });
    expect(setNote(notes, "G1_1", "   ")).toEqual({});
    expect(setNote({}, "G1_2", "x".repeat(900)).G1_2).toHaveLength(500);
  });

  it("lê notas importadas do arquivo exportado ou de um objeto solto, e recusa o resto", () => {
    expect(notesFromJson({ addon: "poe2-campanha", notes: { G1_1: "a", G1_2: 3, G1_3: " " } })).toEqual({ G1_1: "a" });
    expect(notesFromJson({ G1_1: "b" })).toEqual({ G1_1: "b" });
    expect(notesFromJson([1, 2])).toBeNull();
    expect(notesFromJson("texto")).toBeNull();
  });
});

describe("campanha: personagem pelo log", () => {
  it("o personagem que subiu de nível passa a ser o ativo, se a campanha tem um com o mesmo nome", () => {
    localStorage.setItem(
      CHARS_KEY,
      JSON.stringify({ active: "a", list: [{ id: "a", name: "Ana", progress: newProgress() }, { id: "b", name: " Bruno ", progress: newProgress() }] }),
    );
    expect(activateByName("bruno")).toBe(true);
    expect(readCharacters().active).toBe("b");
    expect(activateByName("Bruno")).toBe(false);
    expect(activateByName("Caio")).toBe(false);
    expect(readCharacters().active).toBe("b");
    localStorage.clear();
  });
});

describe("campanha: personagens guardados", () => {
  it("o passo da versão antiga vira o progresso do primeiro personagem", () => {
    const chars = parseCharacters(null, "G1_2");
    expect(chars.list).toHaveLength(1);
    expect(chars.list[0]!.progress).toEqual({ step: "G1_2", done: {}, started: null });
    expect(chars.active).toBe(chars.list[0]!.id);
  });

  it("guardado quebrado ou estranho não derruba a página", () => {
    expect(parseCharacters("{nada")).toMatchObject({ list: [{ name: "" }] });
    const chars = parseCharacters(JSON.stringify({ active: "x", list: [{ id: "a", name: 5, progress: { step: "G1_1", done: { G1_1: "ontem", G1_2: 3 } } }, { nome: "sem id" }] }));
    expect(chars).toEqual({ active: "a", list: [{ id: "a", name: "", progress: { step: "G1_1", done: { G1_2: 3 }, started: null } }] });
  });
});
