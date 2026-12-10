import { describe, expect, it } from "vitest";
import { favoritesFirst, readFavorites, toggleFavorite } from "./favorites";

describe("favoritos do câmbio", () => {
  it("lê só ids de texto, sem repetir", () => {
    expect(readFavorites('["divine", 3, "divine", "exalted"]')).toEqual(["divine", "exalted"]);
    expect(readFavorites("lixo")).toEqual([]);
    expect(readFavorites(null)).toEqual([]);
    expect(readFavorites('{"a":1}')).toEqual([]);
  });

  it("marca no fim e desmarca", () => {
    expect(toggleFavorite(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleFavorite(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("favoritos primeiro", () => {
  it("põe os marcados na frente sem mudar a ordem de cada grupo", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(favoritesFirst(rows, ["c", "a"]).map((row) => row.id)).toEqual(["a", "c", "b", "d"]);
  });
});
