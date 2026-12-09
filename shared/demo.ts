/*
  O modo de teste do site (`?demo=1`): a página do addon roda com o host de exemplo (shared/dev-host.ts), dentro do
  guia do addon no próprio site, para a pessoa experimentar antes de instalar. Nada sai do navegador.

  O que a página guardaria no localStorage vai para o sessionStorage da aba: o teste não mistura com o que o addon de
  verdade guardou (no NextParty pelo navegador, o site dos addons pode ser o mesmo) e some quando a aba fecha. Este
  módulo precisa rodar antes de qualquer store dos addons: é o primeiro que o shared/page.tsx importa.
*/
export const DEMO = new URLSearchParams(window.location.search).has("demo");

if (DEMO) {
  try {
    Object.defineProperty(window, "localStorage", { configurable: true, value: window.sessionStorage });
  } catch {
    // Navegador que não deixa trocar: o teste segue, só guardando no localStorage mesmo.
  }
}
