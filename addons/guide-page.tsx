/*
  O teste no guia de cada addon (addons/<id>/index.html): as páginas de verdade do addon em quadros, com `?demo=1`
  (shared/demo.ts liga o host de exemplo). A página de fundo fica escondida, como no app; os botões daqui fazem o papel
  do Windows: a tecla do atalho, o item copiado no jogo. Tudo pelo BroadcastChannel do host de exemplo.
*/
import "@shared/styles.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { DEV_CLIPBOARD_CHANNEL, DEV_SHORTCUT_CHANNEL } from "@shared/dev-channels";
import { SAMPLES } from "@shared/lib/poe2-samples";
import type { DemoConfig } from "@shared/catalog/render";

const QUERY = "?demo=1&lang=pt-BR";

const chip = "rounded-md border border-line-strong bg-base-800 px-3 py-1.5 text-xs text-ink-100 hover:border-brand-500 hover:bg-base-700";

/** O quadro do painel cresce com o conteúdo, como no motor do overlay (a página é da mesma origem). */
function PanelFrame({ src, width, title }: { src: string; width: number; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(240);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let observer: ResizeObserver | null = null;
    const watch = () => {
      const body = element.contentDocument?.body;
      if (!body) return;
      observer?.disconnect();
      observer = new ResizeObserver(() => setHeight(Math.max(120, Math.min(900, body.scrollHeight))));
      observer.observe(body);
    };
    element.addEventListener("load", watch);
    watch();
    return () => {
      element.removeEventListener("load", watch);
      observer?.disconnect();
    };
  }, [src]);
  return (
    <div className="w-full max-w-full border border-line-strong bg-base-950 shadow-[var(--ui-shadow)]" style={{ width }}>
      <p className="border-b border-line bg-base-900 px-3 py-1.5 font-display text-xs font-semibold tracking-wide text-ink-300">{title}</p>
      {/* O painel usa o esquema de cor normal (shared/styles.css): o quadro igual, senão o Chromium pinta fundo branco. */}
      <iframe ref={frame} src={src} title={title} className="block w-full" style={{ height, colorScheme: "normal" }} />
    </div>
  );
}

function Helpers({ config }: { config: DemoConfig }) {
  const [copied, setCopied] = useState(false);
  // O navegador pode negar a cópia: aí o código aparece num campo, para copiar à mão.
  const [manual, setManual] = useState<string | null>(null);
  const clipboard = useRef<BroadcastChannel | null>(null);
  const shortcut = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    clipboard.current = new BroadcastChannel(DEV_CLIPBOARD_CHANNEL);
    shortcut.current = new BroadcastChannel(DEV_SHORTCUT_CHANNEL);
    return () => {
      clipboard.current?.close();
      shortcut.current?.close();
    };
  }, []);

  const keys = config.shortcuts.filter((item) => item.id !== "item");
  const readsItem = config.addon === "poe2-item";
  const hasBuild = config.addon === "poe2-build";
  if (keys.length === 0 && !readsItem && !hasBuild) return null;

  return (
    <div className="flex flex-col gap-3 border border-line bg-base-900 p-4">
      {readsItem ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-300">
            No jogo você passa o mouse no item, aperta <kbd className="font-mono text-ink-100">Ctrl+C</kbd> e depois o atalho. Aqui, escolha um item de exemplo:
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button key={sample.id} type="button" className={chip} onClick={() => clipboard.current?.postMessage({ text: sample.text })}>
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {hasBuild ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-300">No Path of Building, &quot;Export&quot; copia o código da build. Aqui, copie o de exemplo e cole na aba Interface:</p>
          <div>
            <button
              type="button"
              className={chip}
              onClick={async () => {
                const { encodePobCode, SAMPLE_POB_XML } = await import("./poe2-build/src/pob-sample");
                const code = await encodePobCode(SAMPLE_POB_XML);
                try {
                  await navigator.clipboard.writeText(code);
                  setCopied(true);
                } catch {
                  setManual(code);
                }
              }}
            >
              {copied ? "Código copiado: cole na Interface" : "Copiar o código de uma build de exemplo"}
            </button>
          </div>
          {manual ? (
            <input
              readOnly
              value={manual}
              aria-label="Código da build de exemplo"
              onFocus={(event) => event.currentTarget.select()}
              autoFocus
              className="h-8 w-full rounded-md bg-base-800 px-2 font-mono text-xs text-ink-100 ring-1 ring-line ring-inset"
            />
          ) : null}
        </div>
      ) : null}
      {keys.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-300">As teclas do jogo, como botões:</p>
          <div className="flex flex-wrap gap-2">
            {keys.map((item) => (
              <button key={item.id} type="button" className={chip} onClick={() => shortcut.current?.postMessage({ kind: item.id })}>
                {item.key ? <span className="mr-1.5 font-mono text-brand-300">{item.key}</span> : null}
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Demo({ config }: { config: DemoConfig }) {
  const tabs = [...config.panels.map((panel) => ({ id: `panel:${panel.id}`, label: `Painel: ${panel.name}` })), { id: "interface", label: "Interface" }];
  const [tab, setTab] = useState(tabs[0]!.id);
  // Trocar a chave remonta os quadros: "Recomeçar" começa do zero.
  const [run, setRun] = useState(0);
  const panel = config.panels.find((item) => `panel:${item.id}` === tab);

  return (
    <div className="flex flex-col gap-4" key={run}>
      <Helpers config={config} />
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Páginas do addon">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={tab === item.id ? "border-b-2 border-brand-400 px-3 py-1.5 text-sm font-semibold text-ink-100" : "border-b-2 border-transparent px-3 py-1.5 text-sm text-ink-400 hover:text-ink-200"}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          className="ml-auto text-xs text-ink-500 hover:text-ink-300"
          onClick={() => {
            sessionStorage.clear();
            setRun((value) => value + 1);
          }}
        >
          Recomeçar o teste
        </button>
      </div>
      {config.panels.length > 0 ? (
        <p className="text-xs text-ink-500">O painel é o que aparece sobre o jogo; a interface é a janela do addon no NextParty, com as opções e as listas.</p>
      ) : null}
      {config.background ? <iframe src={`./${config.background}${QUERY}`} title="Página de fundo do addon" className="hidden" aria-hidden="true" tabIndex={-1} /> : null}
      {/* Os quadros ficam montados ao trocar de aba: o que um mandou ao outro não se perde. */}
      {config.panels.map((item) => (
        <div key={item.id} hidden={panel?.id !== item.id}>
          <PanelFrame src={`./${item.url}${QUERY}`} width={item.width} title={item.name} />
        </div>
      ))}
      <div hidden={tab !== "interface"} className="border border-line-strong bg-base-950">
        <iframe src={`./${config.interface}${QUERY}`} title="Interface do addon" className="block h-[42rem] w-full" />
      </div>
    </div>
  );
}

const root = document.getElementById("demo");
const raw = root?.dataset.demo;
if (root && raw) createRoot(root).render(<Demo config={JSON.parse(raw) as DemoConfig} />);
