"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLang } from "@/components/LanguageProvider";
import { usePixel } from "@/components/pixel/PixelProvider";
import { pick } from "@/components/pixel/phrases";
import type { Bi } from "@/lib/content";

/**
 * Segredos do site. Ficam salvos no localStorage e aparecem no rodapé como
 * SEGREDOS x/N. Como acionar cada um está em `hint` (não aparece na tela).
 */
export const SECRETS = [
  { id: "matrix", name: { pt: "Matrix", en: "Matrix" }, hint: "comando `matrix` no terminal" },
  { id: "sudo", name: { pt: "Sem permissão", en: "Permission denied" }, hint: "`sudo` no terminal" },
  { id: "velha", name: { pt: "Jogo da velha", en: "Tic-tac-toe" }, hint: "comando `play` no terminal" },
  { id: "vitoria", name: { pt: "Venceu o agente", en: "Beat the agent" }, hint: "ganhar o jogo da velha" },
  { id: "cutucar", name: { pt: "Cutucão", en: "Poke" }, hint: "5 cliques seguidos num agente fora do chão do hero" },
  { id: "konami", name: { pt: "Konami", en: "Konami" }, hint: "↑↑↓↓←→←→BA" },
  { id: "sono", name: { pt: "Soneca", en: "Nap" }, hint: "30 s sem mexer em nada" },
  { id: "oops", name: { pt: "Ops", en: "Oops" }, hint: "1 clique no agente do chão do hero" },
] as const satisfies readonly { id: string; name: Bi; hint: string }[];

export type SecretId = (typeof SECRETS)[number]["id"];

const KEY = "secrets";
const IDLE_MS = 30_000;
const KONAMI = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
];

interface SecretsCtx {
  found: SecretId[];
  total: number;
  unlock: (id: SecretId) => void;
}

const Ctx = createContext<SecretsCtx>({ found: [], total: SECRETS.length, unlock: () => {} });

function load(): SecretId[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    const valid = new Set<string>(SECRETS.map((s) => s.id));
    return raw.filter((x): x is SecretId => typeof x === "string" && valid.has(x));
  } catch {
    return [];
  }
}

export function SecretsProvider({ children }: { children: ReactNode }) {
  const { lang } = useLang();
  const { engine } = usePixel();
  const [found, setFound] = useState<SecretId[]>([]);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const foundRef = useRef<SecretId[]>([]);
  const langRef = useRef(lang);
  langRef.current = lang;
  const engineRef = useRef(engine);
  engineRef.current = engine;

  useEffect(() => {
    const saved = load();
    foundRef.current = saved;
    setFound(saved);
  }, []);

  const unlock = useCallback((id: SecretId) => {
    if (foundRef.current.includes(id)) return;
    const next = [...foundRef.current, id];
    foundRef.current = next;
    setFound(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* modo privado: vale só nesta visita */
    }
    const l = langRef.current;
    const s = SECRETS.find((x) => x.id === id);
    const label = l === "pt" ? "Segredo" : "Secret";
    setToast({ text: `${label} ${next.length}/${SECRETS.length}: ${s?.name[l] ?? id}`, key: Date.now() });
    if (id !== "oops") engineRef.current?.say(pick("secret", l));
  }, []);

  // Some sozinho
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Cinco cliques num agente
  useEffect(() => {
    if (!engine) return;
    engine.onPoke = () => unlock("cutucar");
    // Um clique no agente do chão do hero: OOPS
    engine.onOops = () => unlock("oops");
    return () => {
      engine.onPoke = null;
      engine.onOops = null;
    };
  }, [engine, unlock]);

  // Konami
  useEffect(() => {
    let pos = 0;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      pos = k === KONAMI[pos] ? pos + 1 : k === KONAMI[0] ? 1 : 0;
      if (pos === KONAMI.length) {
        pos = 0;
        unlock("konami");
        engineRef.current?.say(langRef.current === "pt" ? "+30 VIDAS" : "+30 LIVES");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unlock]);

  // 30 s sem ninguém mexer: o agente dorme
  useEffect(() => {
    let last = Date.now();
    const touch = () => {
      last = Date.now();
    };
    const events = ["pointermove", "pointerdown", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
    const onVis = () => {
      if (!document.hidden) touch();
    };
    document.addEventListener("visibilitychange", onVis);
    const timer = window.setInterval(() => {
      if (!document.hidden && Date.now() - last > IDLE_MS) unlock("sono");
    }, 1000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touch));
      document.removeEventListener("visibilitychange", onVis);
      window.clearInterval(timer);
    };
  }, [unlock]);

  return (
    <Ctx.Provider value={{ found, total: SECRETS.length, unlock }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-4 z-50">
        {toast ? (
          <p key={toast.key} className="panel-in card-pixel px-3 py-2 text-[14px] text-fg">
            <span className="text-accent">★</span> {toast.text}
          </p>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}

export function useSecrets() {
  return useContext(Ctx);
}
