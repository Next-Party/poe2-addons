/*
  Os canais do host de exemplo (shared/dev-host.ts): por eles a lista do `npm run dev` e o teste no guia de cada addon
  fazem o papel do Windows. À parte do host de exemplo para quem só manda (a lista, o guia) não levar o host junto.
*/

/** O texto "copiado no jogo" (`{ text }`), como se a pessoa tivesse copiado o item e apertado o atalho. */
export const DEV_CLIPBOARD_CHANNEL = "poe2-addons-dev:clipboard";
/** O que um addon manda à sala de voz chega às outras abas, como se fosse outra pessoa. */
export const DEV_ROOM_CHANNEL = "poe2-addons-dev:room";
/** O aperto de um atalho do addon (`{ kind }`, o id do atalho no manifesto): no lugar da tecla, um botão. */
export const DEV_SHORTCUT_CHANNEL = "poe2-addons-dev:shortcut";
