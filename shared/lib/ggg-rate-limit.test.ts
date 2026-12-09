import { describe, expect, it } from "vitest";
import { isClientError, rateLimitWait } from "./ggg-rate-limit";

const headers = (values: Record<string, string>) => new Headers(values);

describe("limites da API da GGG", () => {
  it("segue sem esperar com folga (exemplo da doc)", () => {
    expect(rateLimitWait(headers({ "X-Rate-Limit-Rules": "client", "X-Rate-Limit-Client": "10:5:10", "X-Rate-Limit-Client-State": "1:5:0" }))).toBe(0);
  });

  it("espera o castigo ativo (exemplo do 429 da doc)", () => {
    expect(
      rateLimitWait(headers({ "X-Rate-Limit-Rules": "client", "X-Rate-Limit-Client": "10:5:10", "X-Rate-Limit-Client-State": "11:5:10", "Retry-After": "10" })),
    ).toBe(10_000);
  });

  it("espera a janela quando falta uma chamada para o máximo, em qualquer regra", () => {
    expect(
      rateLimitWait(
        headers({
          "X-Rate-Limit-Rules": "ip,account",
          "X-Rate-Limit-Ip": "45:60:120,180:1800:600",
          "X-Rate-Limit-Ip-State": "3:60:0,10:1800:0",
          "X-Rate-Limit-Account": "3:5:60",
          "X-Rate-Limit-Account-State": "2:5:0",
        }),
      ),
    ).toBe(5_000);
  });

  it("ignora cabeçalho torto e resposta sem limite", () => {
    expect(rateLimitWait(headers({}))).toBe(0);
    expect(rateLimitWait(headers({ "X-Rate-Limit-Rules": "client", "X-Rate-Limit-Client": "lixo", "X-Rate-Limit-Client-State": "1:2" }))).toBe(0);
  });

  it("não repete erro de quem chama", () => {
    expect(isClientError(400)).toBe(true);
    expect(isClientError(403)).toBe(true);
    expect(isClientError(429)).toBe(false);
    expect(isClientError(404)).toBe(false);
    expect(isClientError(503)).toBe(false);
  });
});
