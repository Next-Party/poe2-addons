import { useT } from "@shared/i18n";
import { dataUrl } from "@shared/lib/poe2-data";
import { useQuery } from "@tanstack/react-query";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { decodeTreeCode, NODE_KIND, startNodes, type TreeFile } from "./tree-data";

/** A árvore do export oficial da GGG (npm run tree), carregada só quando alguém abre uma árvore ou lê um código. */
export const useTreeFile = () =>
  useQuery({
    queryKey: ["poe2", "tree"],
    queryFn: async () => {
      const response = await fetch(dataUrl("tree.json"));
      if (!response.ok) throw new Error(`tree.json: ${response.status}`);
      return (await response.json()) as TreeFile;
    },
    staleTime: Infinity,
  });

const RADIUS: Record<number, number> = {
  [NODE_KIND.small]: 45,
  [NODE_KIND.attribute]: 45,
  [NODE_KIND.notable]: 75,
  [NODE_KIND.jewel]: 75,
  [NODE_KIND.keystone]: 105,
  [NODE_KIND.mastery]: 0,
  [NODE_KIND.classStart]: 130,
  [NODE_KIND.ascendancyStart]: 70,
};

type Box = [number, number, number, number];

/** Um círculo como pedaço de caminho do SVG, para desenhar milhares de nós num só <path>. */
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;

/**
 * A árvore de passivas de uma build, desenhada com os dados oficiais: os nós pegos acesos, o resto apagado. Arrastar
 * move, a roda do mouse aproxima. Só a ascensão da build aparece.
 */
export function TreeView({ code }: { code: string }) {
  const t = useT();
  const query = useTreeFile();
  const file = query.data;
  const decoded = useMemo(() => decodeTreeCode(code), [code]);

  const drawing = useMemo(() => {
    if (!file || !decoded) return null;
    const ascId = file.classes[decoded.cls]?.asc[decoded.asc - 1]?.id ?? null;
    const taken = new Set([...decoded.entries.map((entry) => entry.hash), ...startNodes(file, decoded.cls, decoded.asc)]);
    const visible = (hash: number) => {
      const node = file.nodes[hash];
      return !!node && (node[5] === undefined || node[5] === ascId);
    };
    let edgesOff = "";
    let edgesOn = "";
    for (let index = 0; index < file.edges.length; index += 2) {
      const a = file.edges[index]!;
      const b = file.edges[index + 1]!;
      if (!visible(a) || !visible(b)) continue;
      const nodeA = file.nodes[a]!;
      const nodeB = file.nodes[b]!;
      // A ascensão fica desenhada à parte: a ligação dela com o início da classe cruzaria a árvore inteira.
      if ((nodeA[5] === undefined) !== (nodeB[5] === undefined)) continue;
      const [ax, ay] = nodeA;
      const [bx, by] = nodeB;
      const segment = `M${ax} ${ay}L${bx} ${by}`;
      if (taken.has(a) && taken.has(b)) edgesOn += segment;
      else edgesOff += segment;
    }
    let nodesOff = "";
    const named: { hash: number; x: number; y: number; r: number; name: string; on: boolean }[] = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [key, node] of Object.entries(file.nodes)) {
      const hash = Number(key);
      if (!visible(hash)) continue;
      const [x, y, , name, kind] = node;
      const r = RADIUS[kind] ?? 45;
      if (r === 0) continue;
      const on = taken.has(hash);
      if (on) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      if (on || kind !== NODE_KIND.small) named.push({ hash, x, y, r, name, on });
      else nodesOff += circle(x, y, r);
    }
    const pad = 1500;
    const fit: Box = Number.isFinite(minX) ? [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2] : [file.bounds[0], file.bounds[1], file.bounds[2] - file.bounds[0], file.bounds[3] - file.bounds[1]];
    return { edgesOff, edgesOn, nodesOff, named, fit, count: decoded.entries.length };
  }, [file, decoded]);

  const [box, setBox] = useState<Box | null>(null);
  const drag = useRef<{ x: number; y: number; box: Box } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const view = box ?? drawing?.fit ?? null;
  const latestView = useRef(view);
  latestView.current = view;

  // A roda aproxima em vez de rolar a página: o ouvinte do React é passivo e não deixa cancelar a rolagem.
  const ready = !!drawing;
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const onWheel = (event: globalThis.WheelEvent) => {
      const current = latestView.current;
      if (!current) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const factor = event.deltaY > 0 ? 1.2 : 1 / 1.2;
      const width = Math.min(60_000, Math.max(1500, current[2] * factor));
      const height = (width * current[3]) / current[2];
      const px = current[0] + ((event.clientX - rect.left) / rect.width) * current[2];
      const py = current[1] + ((event.clientY - rect.top) / rect.height) * current[3];
      setBox([px - ((px - current[0]) * width) / current[2], py - ((py - current[1]) * height) / current[3], width, height]);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [ready]);

  if (query.isError) return <p className="text-sm text-danger-400">{t("poe2tools.treeFailed")}</p>;
  if (!decoded) return <p className="text-sm text-ink-500">{t("poe2tools.treeInvalid")}</p>;
  if (!drawing || !view) return <p className="text-sm text-ink-500">{t("poe2.loading")}</p>;

  const scale = () => (svg.current ? view[2] / svg.current.clientWidth : 1);

  function onPointerDown(event: PointerEvent<SVGSVGElement>) {
    if (!view) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, box: view };
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current;
    if (!start) return;
    const k = scale();
    setBox([start.box[0] - (event.clientX - start.x) * k, start.box[1] - (event.clientY - start.y) * k, start.box[2], start.box[3]]);
  }

  return (
    <div className="flex flex-col gap-1">
      <svg
        ref={svg}
        role="img"
        aria-label={t("poe2tools.treeLabel", { count: drawing.count })}
        viewBox={view.join(" ")}
        preserveAspectRatio="xMidYMid meet"
        className="h-80 w-full cursor-grab touch-none rounded-md bg-base-950 ring-1 ring-line active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onDoubleClick={() => setBox(null)}
      >
        <path d={drawing.edgesOff} className="fill-none stroke-ink-700" strokeWidth={18} />
        <path d={drawing.edgesOn} className="fill-none stroke-accent-400" strokeWidth={36} />
        <path d={drawing.nodesOff} className="fill-base-700" />
        {drawing.named.map((node) => (
          <circle key={node.hash} cx={node.x} cy={node.y} r={node.r} className={node.on ? "fill-accent-400 stroke-ink-100" : "fill-base-600"} strokeWidth={node.on ? 14 : 0}>
            <title>{node.name}</title>
          </circle>
        ))}
      </svg>
      <p className="text-[11px] text-ink-500">{t("poe2tools.treeHint")}</p>
    </div>
  );
}
