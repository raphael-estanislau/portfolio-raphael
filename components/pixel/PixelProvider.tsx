"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useLang } from "@/components/LanguageProvider";
import { PixelEngine, type BuildOptions, type OopsTarget } from "./engine";
import type { PhraseKey } from "./phrases";
import { readPalette } from "./palette";
import { drawAgent, spriteSize } from "./sprite";
import { pick } from "./phrases";

interface PixelCtx {
  engine: PixelEngine | null;
  /** true quando o usuário pede menos movimento (ou o canvas falhou). */
  reduced: boolean;
  /** false até o efeito de montagem decidir entre motor e modo estático. */
  ready: boolean;
}

const Ctx = createContext<PixelCtx>({ engine: null, reduced: false, ready: false });

function isMobile() {
  return window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 640;
}

/**
 * Cria o motor dos agentes uma vez por página e o canvas fixo onde ele
 * desenha. O canvas é decorativo: `aria-hidden` e sem eventos de ponteiro.
 */
export function PixelProvider({ children }: { children: ReactNode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { lang } = useLang();
  const langRef = useRef(lang);
  langRef.current = lang;
  const [state, setState] = useState<PixelCtx>({ engine: null, reduced: false, ready: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce), (hover: none) and (pointer: coarse)");
    let engine: PixelEngine | null = null;
    const stop = () => {
      document.documentElement.classList.remove("pixel-on");
      engine?.destroy();
      engine = null;
    };
    const syncMotion = () => {
      if (motion.matches || !canvas) {
        stop();
      } else if (!engine) {
        try {
          engine = new PixelEngine(canvas, { lang: langRef.current, mobile: isMobile() });
          engine.start();
          document.documentElement.classList.add("pixel-on");
        } catch {
          stop();
        }
      }
      setState({ engine, reduced: !engine, ready: true });
    };
    syncMotion();
    motion.addEventListener("change", syncMotion);
    return () => {
      motion.removeEventListener("change", syncMotion);
      stop();
    };
  }, []);

  useEffect(() => {
    state.engine?.setLang(lang);
  }, [lang, state.engine]);

  return (
    <Ctx.Provider value={state}>
      {children}
      <canvas ref={canvasRef} aria-hidden className="pixel-layer" />
    </Ctx.Provider>
  );
}

export function usePixel() {
  return useContext(Ctx);
}

export type BuildStatus = "pending" | "building" | "done";

/** Obras já entregues nesta sessão (por `id`): voltar à página não remonta. */
const builtOnce = new Set<string>();

/**
 * Monta o elemento com uma equipe de agentes quando ele entra na tela.
 * Sem motor (movimento reduzido) o status vai direto para "done".
 *
 *   const ref = useRef<HTMLHeadingElement>(null);
 *   const status = useBlockBuild(ref, { kind: "text" });
 *   <h2 ref={ref} className={status === "done" ? "is-built" : "build-pending"}>
 */
export function useBlockBuild<T extends HTMLElement>(
  ref: RefObject<T>,
  opts: BuildOptions & { threshold?: number; id?: string } = {},
): BuildStatus {
  const { engine, reduced, ready } = usePixel();
  const { id } = opts;
  const [build, setBuild] = useState<{ id?: string; status: BuildStatus }>({ id, status: "pending" });
  const optsRef = useRef(opts);
  optsRef.current = opts;

  useEffect(() => {
    if (!ready) return;
    const el = ref.current;
    if (!el) return;
    if (!engine || reduced || (id && builtOnce.has(id))) return;
    setBuild({ id, status: "pending" });
    if (typeof IntersectionObserver === "undefined") {
      setBuild({ id, status: "done" });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (
          started || signal.aborted || !el.isConnected || optsRef.current.id !== id ||
          !entries.some((e) => e.isIntersecting)
        ) return;
        started = true;
        io.disconnect();
        setBuild({ id, status: "building" });
        const { kind, crew, blockSize, color, specs, budget } = optsRef.current;
        void engine.buildElement(el, { kind, crew, blockSize, color, specs, budget }, signal).then((completed) => {
          if (signal.aborted || !el.isConnected || optsRef.current.id !== id) return;
          if (completed && id) builtOnce.add(id);
          setBuild({ id, status: "done" });
        });
      },
      { threshold: optsRef.current.threshold ?? 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      controller.abort();
    };
  }, [ready, engine, reduced, ref, id]);

  if (ready && (!engine || reduced || (id && builtOnce.has(id)))) return "done";
  return build.id === id ? build.status : "pending";
}

/**
 * Põe um agente patrulhando o elemento (barra de chão). Com `oops`, um clique
 * nele derruba o que a função devolver e a equipe remonta (ver `OopsTarget`).
 */
export function useFloorAgent<T extends HTMLElement>(
  ref: RefObject<T>,
  oops?: () => OopsTarget | null,
  enabled = true,
) {
  const { engine } = usePixel();
  const oopsRef = useRef(oops);
  oopsRef.current = oops;
  const hasOops = Boolean(oops);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !engine || !el) return;
    return engine.addFloor(el, hasOops ? () => oopsRef.current?.() ?? null : undefined);
  }, [engine, ref, hasOops, enabled]);
}

/**
 * Agente parado, desenhado uma vez. Usado quando não há animação
 * (prefers-reduced-motion) para o chão não ficar vazio. Clicado, só fala:
 * sem pulo nem arraste. `phrase` troca o grupo de falas; `onPoke` avisa o clique.
 */
export function AgentStatic({
  className = "",
  phrase = "cutucado",
  onPoke,
}: {
  className?: string;
  phrase?: PhraseKey;
  onPoke?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { lang } = useLang();
  const [say, setSay] = useState<{ text: string; key: number } | null>(null);
  const [viewportWidth, setViewportWidth] = useState(
    () => typeof window === "undefined" ? Infinity : window.innerWidth,
  );
  const size = spriteSize(viewportWidth);
  const last = useRef("");

  useEffect(() => {
    if (!say) return;
    const t = window.setTimeout(() => setSay(null), 1800);
    return () => window.clearTimeout(t);
  }, [say]);

  const poke = () => {
    const text = pick(phrase, lang, last.current);
    last.current = text;
    setSay({ text, key: Date.now() });
    onPoke?.();
  };

  useEffect(() => {
    const resize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.ceil(size.width * d);
    c.height = Math.ceil(size.height * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawAgent(ctx, 0, 0, { facing: 1, leg: 0, eyesClosed: false }, readPalette(), size.px);
  }, [size.width, size.height, size.px, viewportWidth]);
  return (
    <span
      aria-hidden
      className={`${className} block`}
      style={{ width: size.width, height: size.height }}
      onClick={poke}
    >
      <span className="relative block h-full w-full">
        <canvas
          ref={ref}
          className="block"
          style={{ width: size.width, height: size.height, imageRendering: "pixelated", cursor: "pointer" }}
        />
        {say ? (
          <span
            key={say.key}
            className="pointer-events-none absolute bottom-full left-0 mb-2 whitespace-nowrap border border-line bg-card px-2 py-1.5 text-[13px] leading-none text-fg sm:text-[14px]"
          >
            {say.text}
          </span>
        ) : null}
      </span>
    </span>
  );
}
