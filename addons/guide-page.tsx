/*
  O "Testar aqui" do guia de cada addon (addons/<id>/index.html): o motor do overlay de verdade, sobre uma tela de jogo,
  com os painéis do addon, e a interface do addon logo abaixo. Esta página faz o papel do NextParty
  (shared/catalog/demo-host.ts); os botões fazem o papel do Windows: a tecla do atalho, o item copiado no jogo.
*/
import "@shared/styles.css";
import { type DemoConfig } from "@shared/catalog/render";
import { createDemoHost, type DemoHost, demoUrl, engineUrl } from "@shared/catalog/demo-host";
import { SAMPLES } from "@shared/lib/poe2-samples";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { type Manifest, validateManifest } from "../vendor/overlay-kit/src/manifesto.ts";
import { parseThemeCss } from "../vendor/overlay-kit/src/tema.ts";
import themeCss from "../vendor/overlay-kit/temas/poe2/tema.css?raw";

const chip = "rounded-md border border-line-strong bg-base-800 px-3 py-1.5 text-xs text-ink-100 hover:border-brand-500 hover:bg-base-700 disabled:opacity-50";
const toggle = (on: boolean) => `${chip} ${on ? "border-brand-500 text-brand-300" : ""}`;

/** A tela do jogo em que o motor roda, antes de reduzir para caber na página. */
const SCREEN = { width: 1280, height: 720 };

const parsedTheme = parseThemeCss(themeCss);
const THEME = parsedTheme.ok ? parsedTheme.value : {};

function Helpers({ config, demo }: { config: DemoConfig; demo: DemoHost | null }) {
  const [copied, setCopied] = useState(false);
  // O navegador pode negar a cópia: aí o código aparece num campo, para copiar à mão.
  const [manual, setManual] = useState<string | null>(null);
  const keys = config.shortcuts.filter((item) => item.id !== "item");
  const readsItem = config.addon === "poe2-item";
  const building = config.addon === "poe2-build";
  if (keys.length === 0 && !readsItem && !building) return null;

  return (
    <div className="flex flex-col gap-3 border border-line bg-base-900 p-4">
      {readsItem ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-300">
            No jogo você passa o mouse no item, aperta <kbd className="font-mono text-ink-100">Ctrl+C</kbd> e depois <kbd className="font-mono text-ink-100">Ctrl+Alt+D</kbd>. Aqui, escolha um item de exemplo:
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button key={sample.id} type="button" className={chip} disabled={!demo} onClick={() => demo?.paste(sample.text)}>
                {sample.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {building ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-ink-300">No Path of Building, &quot;Share&quot; copia o código da build. Aqui, copie o de exemplo e cole na janela do addon, logo abaixo:</p>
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
              {copied ? "Código copiado: cole na janela do addon" : "Copiar o código de uma build de exemplo"}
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
              <button key={item.id} type="button" className={chip} disabled={!demo} onClick={() => demo?.press(item.id)}>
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

function Demo({ config, manifest, manifestUrl, onRestart }: { config: DemoConfig; manifest: Manifest; manifestUrl: string; onRestart: () => void }) {
  const engine = useRef<HTMLIFrameElement>(null);
  const background = useRef<HTMLIFrameElement>(null);
  const addonInterface = useRef<HTMLIFrameElement>(null);
  const [demo, setDemo] = useState<DemoHost | null>(null);
  const [mode, setMode] = useState({ editing: false, hidden: false });
  const current = useRef(mode);
  current.current = mode;
  const hasPanels = config.panels.length > 0;
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setScale(element.clientWidth / SCREEN.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const backgroundUrl = config.background ? demoUrl(new URL(config.background, manifestUrl).href) : null;
  const interfaceUrl = demoUrl(new URL(config.interface, manifestUrl).href);

  useEffect(() => {
    if (!engine.current) return;
    const pages: Parameters<typeof createDemoHost>[0]["pages"] = [];
    if (background.current && backgroundUrl) pages.push({ frame: background.current, url: backgroundUrl, role: "background" });
    if (addonInterface.current) pages.push({ frame: addonInterface.current, url: interfaceUrl, role: "interface" });
    const created = createDemoHost({ engine: engine.current, manifest, manifestUrl, theme: THEME, pages, onMode: setMode });
    setDemo(created);
    // F8 e F9 nesta página, como no jogo.
    const keys = (event: KeyboardEvent) => {
      if (event.key === "F8") created.setMode({ editing: !current.current.editing });
      if (event.key === "F9") created.setMode({ hidden: !current.current.hidden });
    };
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("keydown", keys);
      created.destroy();
    };
    // O host nasce uma vez por montagem; "Recomeçar" remonta tudo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const engineSrc = `${engineUrl()}index.html?host=${encodeURIComponent(window.location.origin)}`;

  return (
    <div className="flex flex-col gap-4">
      <Helpers config={config} demo={demo} />
      {hasPanels ? (
        <section aria-label="Sobre o jogo" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto font-semibold text-ink-100">Sobre o jogo</h3>
            <button type="button" className={toggle(mode.editing)} aria-pressed={mode.editing} disabled={!demo} onClick={() => demo?.setMode({ editing: !mode.editing })}>
              <span className="mr-1.5 font-mono text-brand-300">F8</span>Arrumar os painéis
            </button>
            <button type="button" className={toggle(mode.hidden)} aria-pressed={mode.hidden} disabled={!demo} onClick={() => demo?.setMode({ hidden: !mode.hidden })}>
              <span className="mr-1.5 font-mono text-brand-300">F9</span>Esconder tudo
            </button>
            <button type="button" className="text-xs text-ink-500 hover:text-ink-300" onClick={onRestart}>
              Recomeçar o teste
            </button>
          </div>
          <p className="text-xs text-ink-500">É o motor do overlay de verdade. Em &quot;Arrumar os painéis&quot;, arraste pelo título, mude o tamanho e a opacidade e abra as opções de cada painel.</p>
          {/* Um fundo no lugar do jogo; o motor fica por cima, transparente, como no PC. */}
          <div ref={stage} className="relative aspect-video w-full overflow-hidden border border-line-strong bg-[radial-gradient(circle_at_22%_28%,var(--ui-brand-600),transparent_45%),radial-gradient(circle_at_78%_72%,var(--ui-danger-500),transparent_42%),linear-gradient(160deg,var(--ui-base-800),var(--ui-base-950))]">
            <p className="pointer-events-none absolute bottom-3 left-4 font-display text-xs tracking-widest text-ink-500 uppercase">a tela do jogo</p>
            {/* O motor roda numa tela de 1280×720, reduzida para caber: os painéis ficam do tamanho que teriam no jogo. */}
            <iframe
              ref={engine}
              src={engineSrc}
              title="Motor do overlay"
              className="absolute top-0 left-0 border-0 bg-transparent"
              style={{ colorScheme: "normal", width: SCREEN.width, height: SCREEN.height, transform: `scale(${scale})`, transformOrigin: "0 0" }}
            />
          </div>
        </section>
      ) : (
        // Sem painéis não há motor para mostrar; o host ainda precisa de um quadro do outro lado, e um vazio basta.
        <iframe ref={engine} title="Motor do overlay (sem painéis)" className="hidden" aria-hidden="true" tabIndex={-1} />
      )}
      <section aria-label="Janela do addon" className="flex flex-col gap-2">
        <h3 className="font-semibold text-ink-100">A janela do addon no NextParty</h3>
        <p className="text-xs text-ink-500">Com as opções, as listas e o histórico.{hasPanels ? "" : " Este addon não tem painel sobre o jogo."}</p>
        <div className="border border-line-strong bg-base-950">
          <iframe ref={addonInterface} src={interfaceUrl} title="Interface do addon" className="block h-[40rem] w-full" />
        </div>
        {hasPanels ? null : (
          <button type="button" className="self-start text-xs text-ink-500 hover:text-ink-300" onClick={onRestart}>
            Recomeçar o teste
          </button>
        )}
      </section>
      {backgroundUrl ? <iframe ref={background} src={backgroundUrl} title="Página de fundo do addon" className="hidden" aria-hidden="true" tabIndex={-1} /> : null}
    </div>
  );
}

function Root({ config }: { config: DemoConfig }) {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [failed, setFailed] = useState(false);
  const [run, setRun] = useState(0);
  const manifestUrl = new URL("./manifest.json", window.location.href).href;

  useEffect(() => {
    fetch(manifestUrl)
      .then((response) => response.json())
      .then((raw: unknown) => {
        const checked = validateManifest(raw);
        if (checked.ok) setManifest(checked.value);
        else setFailed(true);
      })
      .catch(() => setFailed(true));
  }, [manifestUrl]);

  if (failed) return <p className="text-sm text-ink-400">Não deu para abrir o teste agora. Tente recarregar a página.</p>;
  if (!manifest) return <p className="text-sm text-ink-400">Carregando o teste…</p>;
  return (
    <Demo
      key={run}
      config={config}
      manifest={manifest}
      manifestUrl={manifestUrl}
      onRestart={() => {
        sessionStorage.clear();
        setRun((value) => value + 1);
      }}
    />
  );
}

const root = document.getElementById("demo");
const raw = root?.dataset.demo;
if (root && raw) createRoot(root).render(<Root config={JSON.parse(raw) as DemoConfig} />);
