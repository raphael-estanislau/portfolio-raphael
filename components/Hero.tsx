"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { BlockBar } from "@/components/pixel/BlockBar";
import {
  AgentStatic,
  useFloorAgent,
  usePixel,
} from "@/components/pixel/PixelProvider";
import { useSecrets } from "@/components/Secrets";
import { PROFILE, type Bi } from "@/lib/content";

const COPY = {
  lead: {
    pt: "Engenheiro de IA. Construo sistemas com",
    en: "AI engineer. I build systems with",
  } as Bi,
  stack: { pt: "LLMs e agentes", en: "LLMs and agents" } as Bi,
  tail: {
    pt: "sobre dados reais de negócio, em produção.",
    en: "on real business data, in production.",
  } as Bi,
  now: { pt: "Hoje", en: "Now" } as Bi,
  cta: { pt: "Ver projetos", en: "See projects" } as Bi,
  ctaSay: { pt: "OS CASOS TÃO AQUI", en: "CASE STUDIES IN HERE" } as Bi,
  githubSay: { pt: "CÓDIGO DE VERDADE", en: "REAL CODE" } as Bi,
  mailSay: { pt: "MANDA UM OI", en: "SAY HI" } as Bi,
  skip: { pt: "PULAR INTRO", en: "SKIP INTRO" } as Bi,
  loading: { pt: "CARREGANDO", en: "LOADING" } as Bi,
  ready: { pt: "PRONTO", en: "READY" } as Bi,
  building: { pt: "MONTANDO", en: "BUILDING" } as Bi,
};

const INTRO_KEY = "hero-intro-seen";
const TOUCH_INTRO_KEY = "hero-intro-touch-v2";
const TOUCH_MEDIA = "(hover: none) and (pointer: coarse)";
function introKey() {
  return window.matchMedia(TOUCH_MEDIA).matches ? TOUCH_INTRO_KEY : INTRO_KEY;
}

const LOADING_MS = 400;
const READY_MS = 80;
// Em segundos após o carregador. Frase, Hoje, botão e links têm equipes escalonadas.
const BUILD_TIMING = {
  desktop: {
    name: 1.0,
    copy: [[0.3, 1.3], [1.0, 1.5], [1.15, 1.7], [1.5, 1.95]],
    limit: 2.8,
  },
  mobile: {
    name: 1.4,
    copy: [[0.4, 1.7], [1.4, 2.0], [1.7, 2.35], [2.1, 2.6]],
    limit: 3.4,
  },
} as const;

type IntroPhase = "initial" | "loading" | "building" | "done";
let introSeen = false;

// Define a visibilidade antes de o navegador pintar o conteúdo do hero.
const INTRO_INIT = `try {
  if (localStorage.getItem(matchMedia("${TOUCH_MEDIA}").matches ? "${TOUCH_INTRO_KEY}" : "${INTRO_KEY}") !== "1")
    document.documentElement.classList.add("hero-intro-new");
} catch {}`;

/** A equipe monta as peças a partir do DOM, que assume ao fim de cada montagem. */
export function Hero() {
  const { lang } = useLang();
  const { engine, reduced, ready } = usePixel();
  const { unlock } = useSecrets();
  const sectionRef = useRef<HTMLElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const leadRef = useRef<HTMLParagraphElement>(null);
  const nowRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const linksRef = useRef<HTMLUListElement>(null);
  const floorRef = useRef<HTMLDivElement>(null);
  const [intro, setIntro] = useState<IntroPhase>("initial");
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [oopsProgress, setOopsProgress] = useState<number | null>(null);
  const [nameBuilt, setNameBuilt] = useState(false);
  const skipIntro = useRef<() => void>(() => {});
  const announce = useRef(false);

  // A ordem também é usada quando o agente do chão remonta o hero no OOPS.
  const getHeroTarget = useCallback(() => {
    const root = sectionRef.current;
    const name = nameRef.current;
    const lead = leadRef.current;
    const now = nowRef.current;
    const cta = ctaRef.current;
    const links = linksRef.current;
    if (!root || !name || !lead || !now || !cta || !links) return null;
    return {
      root,
      onProgress: setOopsProgress,
      parts: [
        Array.from(name.querySelectorAll<HTMLElement>(".glyph")),
        [lead],
        [now],
        [cta],
        Array.from(links.querySelectorAll("a")),
      ],
    };
  }, []);

  useLayoutEffect(() => {
    try {
      introSeen ||= localStorage.getItem(introKey()) === "1";
    } catch {
      // Sem storage, vale a sessão atual.
    }
    document.documentElement.classList.toggle("hero-intro-new", !introSeen);
  }, []);

  useEffect(() => {
    const name = nameRef.current;
    const floor = floorRef.current;
    const target = getHeroTarget();
    if (!ready || !name || !floor || !target) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    let timer = 0;
    let deadline = 0;
    let stopLoading: (() => void) | undefined;
    let finished = false;

    const finish = (completed = false) => {
      if (finished) return;
      finished = true;
      announce.current = completed;
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
      stopLoading?.();
      controller.abort();
      if (!introSeen) {
        introSeen = true;
        try {
          localStorage.setItem(introKey(), "1");
        } catch {
          // A intro também termina quando o storage está indisponível.
        }
      }
      document.documentElement.classList.remove("hero-intro-new");
      setIntro("done");
    };

    if (!engine || reduced || motion.matches || introSeen) {
      finish();
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !finished) {
        event.preventDefault();
        finish();
      }
    };
    const onMotionChange = () => {
      if (motion.matches) finish();
    };
    window.addEventListener("keydown", onKeyDown);
    motion.addEventListener("change", onMotionChange);
    skipIntro.current = () => finish();

    const timing = BUILD_TIMING[engine.isMobile ? "mobile" : "desktop"];
    const loadingTime = LOADING_MS + READY_MS;
    const startAt = (performance.now() + loadingTime) / 1000;
    setLoadingProgress(0);
    setIntro("loading");
    stopLoading = engine.startHeroLoading(floor, LOADING_MS / 1000, setLoadingProgress);
    const copy = engine.buildHeroCopy({ ...target, parts: target.parts.slice(1) }, startAt, timing.copy, controller.signal)
      .catch(() => false);
    deadline = window.setTimeout(() => finish(), loadingTime + timing.limit * 1000);
    timer = window.setTimeout(() => {
      stopLoading?.();
      setIntro("building");
      const built = engine.buildHeroName(name, timing.name, controller.signal).then(() => {
        if (!finished) setNameBuilt(true);
      });
      void Promise.all([built, copy]).then(([, completed]) => finish(completed));
    }, loadingTime);

    return () => {
      finished = true;
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
      stopLoading?.();
      controller.abort();
      skipIntro.current = () => {};
      window.removeEventListener("keydown", onKeyDown);
      motion.removeEventListener("change", onMotionChange);
    };
  }, [engine, getHeroTarget, ready, reduced]);

  useFloorAgent(floorRef, getHeroTarget, intro === "done");
  useEffect(() => {
    if (!engine || intro !== "done") return;
    if (nameRef.current) engine.ensureHeroCompanions(nameRef.current);
    if (announce.current && floorRef.current) {
      announce.current = false;
      engine.sayHeroShipped(floorRef.current);
    }
  }, [engine, intro]);

  const words = PROFILE.name.toUpperCase().split(" ");
  const assembling = intro === "loading" || intro === "building";
  const settling = intro === "building" && nameBuilt;
  let i = 0;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-name"
      className="col relative pb-16 pt-[12vh] sm:pt-[16vh]"
      data-hero-intro={intro}
    >
      <script dangerouslySetInnerHTML={{ __html: INTRO_INIT }} />
      <h1 id="hero-name" className="leading-none">
        <span className="sr-only">{PROFILE.name}</span>
        <span
          ref={nameRef}
          aria-hidden
          className={`hero-name block text-fg ${assembling && !nameBuilt ? "" : "is-built"}`}
        >
          {words.map((word, w) => (
            <span key={w}>
              {w > 0 ? " " : null}
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((ch) => {
                  const index = i++;
                  const delay = settling ? index * 12 : -360;
                  return (
                    <span key={index} className="glyph" style={{ animationDelay: `${delay}ms` }}>
                      {ch}
                    </span>
                  );
                })}
              </span>
            </span>
          ))}
        </span>
      </h1>

      <div className="mt-10 max-w-[820px]">
        <p ref={leadRef} data-hero-part="text" className="hero-lead text-fg">
          {COPY.lead[lang]} <span className="text-accent">{COPY.stack[lang]}</span>{" "}
          {COPY.tail[lang]}
        </p>
        <p ref={nowRef} data-hero-part="text" className="mt-5 text-[14px] text-muted md:text-[16px]">
          {COPY.now[lang]}: {PROFILE.jobTitle[lang]}
        </p>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-6">
        <a
          ref={ctaRef}
          href="#projetos"
          className="btn-pixel text-[16px] md:!px-[28px] md:!py-[18px] md:text-[18px]"
          data-hero-part="box"
          data-perch
          data-say-pt={COPY.ctaSay.pt}
          data-say-en={COPY.ctaSay.en}
        >
          {COPY.cta[lang]} <span aria-hidden>↓</span>
        </a>

        <ul ref={linksRef} className="flex items-center gap-6 text-[14px] md:text-[16px]">
          <li>
            <a
              href={PROFILE.github}
              target="_blank"
              rel="noreferrer"
              className="link-u"
              data-hero-part="text"
              data-perch
              data-say-pt={COPY.githubSay.pt}
              data-say-en={COPY.githubSay.en}
            >
              GitHub <span aria-hidden>↗</span>
            </a>
          </li>
          <li>
            <a
              href={`mailto:${PROFILE.email}`}
              className="link-u"
              data-hero-part="text"
              data-perch
              data-say-pt={COPY.mailSay.pt}
              data-say-en={COPY.mailSay.en}
            >
              E-mail <span aria-hidden>↗</span>
            </a>
          </li>
        </ul>
      </div>

      {/* Chão de traços. Um agente patrulha aqui e cochila se ninguém mexe. */}
      <div className="relative mt-20">
        {oopsProgress !== null ? (
          <div className="pointer-events-none absolute bottom-full left-0 z-[41] mb-8 bg-bg">
            <BlockBar value={oopsProgress} label={COPY.building[lang]} />
          </div>
        ) : null}
        {/* Sem movimento: o clique só faz o agente dizer "OOPS" (nada explode) */}
        {ready && reduced ? (
          <AgentStatic
            className="absolute bottom-full left-6"
            phrase="oops"
            onPoke={() => unlock("oops")}
          />
        ) : null}
        <div ref={floorRef} aria-hidden className="floor hero-intro-floor" />
      </div>
      {intro === "loading" ? (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[41] -translate-x-1/2 bg-bg">
          <BlockBar value={loadingProgress} label={COPY[loadingProgress === 100 ? "ready" : "loading"][lang]} />
        </div>
      ) : null}
      {assembling ? (
        <button
          type="button"
          aria-keyshortcuts="Escape"
          className="fixed bottom-4 right-4 z-50 border border-line bg-card px-3 py-2 text-xs text-muted hover:border-accent hover:text-fg focus-visible:text-fg"
          onClick={() => skipIntro.current()}
        >
          {COPY.skip[lang]} <kbd className="ml-1 font-pixel normal-case">Esc</kbd>
        </button>
      ) : null}
    </section>
  );
}
