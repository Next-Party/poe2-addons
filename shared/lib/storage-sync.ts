/**
 * As páginas de um addon (interface, painel e a de fundo) guardam a configuração no localStorage da mesma origem.
 * Quando uma muda, as outras releem na hora: a pessoa mexe na interface e o painel sobre o jogo já segue o novo.
 * Devolve a função que desliga.
 */
export function onStorageChange(key: string, apply: (raw: string | null) => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const listener = (event: StorageEvent) => {
    if (event.key === key) apply(event.newValue);
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}
