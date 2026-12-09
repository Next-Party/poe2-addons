/*
  A lista do `npm run dev` (/dev.html): cada addon com as páginas dele, para a revisão abrir uma por uma. Não entra no build.
  A página de fundo, aberta numa aba, alimenta os painéis e a interface abertos em outras abas do mesmo addon. Daqui
  também sai o que no app vem do Windows: o item "copiado no jogo" e outra pessoa na sala de voz (`?user=`).
*/
import "@shared/styles.css";
import { DEV_CLIPBOARD_CHANNEL } from "@shared/dev-host";
import { SAMPLES } from "@shared/lib/poe2-samples";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import type { Manifest } from "../vendor/overlay-kit/src/manifesto.ts";
import { encodePobCode, SAMPLE_POB_XML } from "./poe2-build/src/pob-sample";

const manifests = Object.values(import.meta.glob<Manifest>("./*/manifest.json", { eager: true, import: "default" })).sort((a, b) => a.id.localeCompare(b.id));

const clipboard = new BroadcastChannel(DEV_CLIPBOARD_CHANNEL);

const OTHERS = [
  { id: "u-bruno", name: "Bruno Kaith" },
  { id: "u-caio", name: "Caio Rhen" },
];

function Tools() {
  const [copied, setCopied] = useState(false);
  return (
    <section className="flex flex-col gap-3 border border-line-strong bg-base-900 p-4">
      <h2 className="font-semibold text-ink-100">Copiar no jogo e apertar o atalho</h2>
      <p className="text-sm text-ink-400">Abra a página de fundo e o painel da consulta do item; cada botão manda o texto como se a pessoa tivesse copiado o item e apertado o atalho.</p>
      <div className="flex flex-wrap gap-2">
        {SAMPLES.map((sample) => (
          <button key={sample.id} type="button" onClick={() => clipboard.postMessage({ text: sample.text })} className="rounded-md bg-base-700 px-3 py-1.5 text-xs text-ink-100 hover:bg-base-600">
            {sample.label}
          </button>
        ))}
        <button type="button" onClick={() => clipboard.postMessage({ text: "texto qualquer" })} className="rounded-md bg-base-700 px-3 py-1.5 text-xs text-ink-100 hover:bg-base-600">
          Texto que não é item
        </button>
      </div>
      <h2 className="mt-2 font-semibold text-ink-100">Build da party</h2>
      <p className="text-sm text-ink-400">
        Copie o código de exemplo e cole na interface. Para ver a party, abra a página de fundo e a interface também como outra pessoa:{" "}
        {OTHERS.map((person, index) => (
          <span key={person.id}>
            {index > 0 ? ", " : ""}
            {person.name} (<a className="text-brand-300" href={`./poe2-build/background.html?user=${person.id}`}>fundo</a>,{" "}
            <a className="text-brand-300" href={`./poe2-build/interface.html?user=${person.id}`}>interface</a>)
          </span>
        ))}
        .
      </p>
      <div>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(await encodePobCode(SAMPLE_POB_XML));
            setCopied(true);
          }}
          className="rounded-md bg-base-700 px-3 py-1.5 text-xs text-ink-100 hover:bg-base-600"
        >
          {copied ? "Código copiado" : "Copiar código do PoB de exemplo"}
        </button>
      </div>
    </section>
  );
}

function Index() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-8">
      <header>
        <h1 className="font-display text-xl font-bold text-ink-100">Addons do Path of Exile 2: modo de desenvolvimento</h1>
        <p className="mt-1 text-sm text-ink-400">
          Host de exemplo. O câmbio usa os dados de verdade gerados por <code>npm run cx</code> e os nomes de <code>npm run data</code>. Em um painel, <code>?preview=1</code> mostra
          o exemplo da prévia; <code>?lang=en</code> ou <code>?lang=es</code> troca o idioma.
        </p>
      </header>
      <Tools />
      {manifests.map((manifest) => (
        <section key={manifest.id} className="flex flex-col gap-2 border border-line-strong bg-base-900 p-4">
          <h2 className="font-semibold text-ink-100">
            {manifest.name} <span className="text-xs text-ink-500">{manifest.id}</span>
          </h2>
          <p className="text-sm text-ink-400">{manifest.description}</p>
          <p className="text-xs text-ink-500">Permissões: {manifest.permissions.join(", ") || "nenhuma"}</p>
          <ul className="flex flex-wrap gap-3 text-sm text-brand-300">
            <li>
              <a href={`./${manifest.id}/${manifest.interface}`}>Interface</a>
            </li>
            {manifest.background ? (
              <li>
                <a href={`./${manifest.id}/${manifest.background}`}>Página de fundo</a>
              </li>
            ) : null}
            {manifest.panels.map((panel) => (
              <li key={panel.id}>
                <a href={`./${manifest.id}/${panel.url}`}>Painel: {panel.name}</a> (<a href={`./${manifest.id}/${panel.url}?preview=1`}>prévia</a>)
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<Index />);
