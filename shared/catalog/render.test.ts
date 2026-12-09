import { describe, expect, it } from "vitest";
import { type CatalogGame, type CatalogManifest, demoConfig, escapeHtml, formatKey, markdown, renderCatalog, renderGuide, shortName } from "./render";

const GAME: CatalogGame = { name: "Path of Exile 2", addons: ["poe2-cambio"], code: "https://github.com/Next-Party/poe2-addons/tree/main/addons/{id}", notice: "Not affiliated." };

const MANIFEST: CatalogManifest = {
  id: "poe2-cambio",
  name: "PoE2: câmbio",
  description: "O valor de <moedas> & omens.",
  version: "0.1.0",
  interface: "interface.html",
  background: "background.html",
  panels: [{ id: "cambio", name: "Câmbio", url: "cambio.html", width: 420 }],
  permissions: ["shortcuts", "overlay"],
  shortcuts: [{ id: "cambio", label: { "pt-BR": "Abrir e fechar o câmbio no jogo", en: "Open" }, default: "Ctrl+Alt+KeyX" }],
  access: ["Um painel sobre o jogo."],
};

describe("markdown", () => {
  it("escreve títulos, parágrafos, listas e dica", () => {
    const html = markdown("## Para que serve\n\nUm texto\nem duas linhas.\n\n- um\n- dois\n\n1. primeiro\n2. segundo\n\n> dica **forte**");
    expect(html).toContain(">Para que serve</h2>");
    expect(html).toContain(">Um texto em duas linhas.</p>");
    expect(html).toMatch(/<ul[^>]*><li>um<\/li><li>dois<\/li><\/ul>/);
    expect(html).toMatch(/<ol[^>]*><li>primeiro<\/li><li>segundo<\/li><\/ol>/);
    expect(html).toMatch(/<aside[^>]*>dica <strong[^>]*>forte<\/strong><\/aside>/);
  });

  it("escapa HTML e só faz link de https, relativo ou âncora", () => {
    const html = markdown("<script>x</script> [bom](https://a.b/c) [ruim](javascript:alert(1)) [rel](./x/) `<b>`");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="https://a.b/c"');
    expect(html).not.toContain('href="javascript:');
    expect(html).toContain('href="./x/"');
    expect(html).toContain("&lt;b&gt;</code>");
  });

  it("junta a continuação de um item da lista", () => {
    expect(markdown("- um item\n  que continua")).toContain("<li>um item que continua</li>");
  });
});

describe("pedaços", () => {
  it("formata as teclas do manifesto", () => {
    expect(formatKey("Ctrl+Alt+KeyX")).toBe("Ctrl+Alt+X");
    expect(formatKey("Ctrl+Alt+PageDown")).toBe("Ctrl+Alt+PageDown");
    expect(formatKey("Alt+Digit1")).toBe("Alt+1");
  });

  it("tira o prefixo do jogo do nome", () => {
    expect(shortName("PoE2: consulta do item")).toBe("Consulta do item");
  });

  it("escapa aspas para atributo", () => {
    expect(escapeHtml(`"a" & 'b'`)).toBe("&quot;a&quot; &amp; &#39;b&#39;");
  });
});

describe("páginas", () => {
  it("o catálogo tem um cartão por addon com o link do guia", () => {
    const html = renderCatalog(GAME, [MANIFEST]);
    expect(html).toContain('href="./poe2-cambio/"');
    expect(html).toContain("O valor de &lt;moedas&gt; &amp; omens.");
    expect(html).toContain("Ctrl+Alt+X");
    expect(html).toContain("Not affiliated.");
  });

  it("o guia tem o texto, os atalhos, o que acessa e o teste", () => {
    const html = renderGuide(GAME, MANIFEST, "## Como usar\n\nAperte o atalho.");
    expect(html).toContain(">Câmbio</h1>");
    expect(html).toContain(">Como usar</h2>");
    expect(html).toContain("Abrir e fechar o câmbio no jogo");
    expect(html).toContain("Um painel sobre o jogo.");
    expect(html).toContain("https://github.com/Next-Party/poe2-addons/tree/main/addons/poe2-cambio");
    const attribute = /data-demo="([^"]*)"/.exec(html)?.[1] ?? "";
    const decoded = attribute.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    expect(JSON.parse(decoded)).toEqual(demoConfig(MANIFEST));
  });

  it("o teste recebe as páginas e os atalhos do manifesto", () => {
    expect(demoConfig(MANIFEST)).toEqual({
      addon: "poe2-cambio",
      interface: "interface.html",
      background: "background.html",
      panels: [{ id: "cambio", name: "Câmbio", url: "cambio.html", width: 420 }],
      shortcuts: [{ id: "cambio", label: "Abrir e fechar o câmbio no jogo", key: "Ctrl+Alt+X" }],
    });
  });
});
