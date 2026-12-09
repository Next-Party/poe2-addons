import { DEMO } from "../demo";
import { setEveHost } from "./index";
import { setAddonPages, type PageRole } from "./pages";

export interface PageIdentity {
  addon: string;
  role: PageRole;
  panel?: string;
}

/**
 * As origens de quem pode hospedar estas páginas, separadas por vírgula, no build (`VITE_HOST_ORIGINS`). Sem a
 * lista, vale a primeira que mandar o `init`. Pela ponte de um app, quem confere é o app.
 */
function allowedOrigins(): string[] | undefined {
  const raw = import.meta.env.VITE_HOST_ORIGINS as string | undefined;
  const list = raw?.split(",").map((origin) => origin.trim()).filter(Boolean);
  return list && list.length > 0 ? list : undefined;
}

/** A página foi aberta por alguém: um iframe, uma janela aberta por outra ou uma janela de app com a ponte. */
function embedded(): boolean {
  return window.parent !== window || window.opener !== null || "overlayBridge" in window;
}

/**
 * A emenda única entre as páginas e quem as hospeda. Aberta por um host, fala o protocolo do kit do Next-Party/overlay
 * (`remote.ts`). Aberta sozinha em `npm run dev`, liga o host de exemplo, com dados inventados; o
 * `import.meta.env.DEV` é trocado por `false` no build. No site, `?demo=1` (o teste no guia de cada addon) também liga
 * o host de exemplo, mesmo dentro de um quadro: ele vira um pedaço à parte do pacote, baixado só nesse caso.
 */
export async function connectHost(page: PageIdentity): Promise<void> {
  if (DEMO || (import.meta.env.DEV && !embedded())) {
    const dev = await import("../dev-host");
    setEveHost(dev.createDevHost());
    setAddonPages(dev.createDevPages(page));
    return;
  }
  if (embedded()) {
    const { connectRemote } = await import("./remote");
    try {
      const { host, pages } = await connectRemote(page, allowedOrigins());
      setEveHost(host);
      setAddonPages(pages);
      return;
    } catch {
      throw new HostMissingError();
    }
  }
  throw new HostMissingError();
}

/** A página foi aberta fora de um host que fala o protocolo dos addons. */
export class HostMissingError extends Error {
  constructor() {
    super("Esta página é de um addon: abra pelo programa que abriu o addon.");
    this.name = "HostMissingError";
  }
}
