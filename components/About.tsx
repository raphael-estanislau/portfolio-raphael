"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { BuiltText } from "@/components/pixel/BuiltText";
import { PixelArt, StaticArt } from "@/components/pixel/PixelArt";
import { PROFILE, SKILLS, type Bi } from "@/lib/content";
import { INVENTORY } from "@/lib/projects";

const COPY = {
  title: { pt: "Sobre", en: "About" } as Bi,
  player: { pt: "Player 1", en: "Player 1" } as Bi,
  klass: { pt: "Classe", en: "Class" } as Bi,
  klassValue: { pt: "Engenheiro de IA", en: "AI Engineer" } as Bi,
  base: { pt: "Base", en: "Base" } as Bi,
  now: { pt: "Hoje", en: "Now" } as Bi,
  lvlNote: { pt: "LVL = projetos no inventário", en: "LVL = projects in the inventory" } as Bi,
  inventory: { pt: "Inventário", en: "Inventory" } as Bi,
  skills: { pt: "Skills", en: "Skills" } as Bi,
  wip: { pt: "em construção", en: "in progress" } as Bi,
  special: { pt: "Special move", en: "Special move" } as Bi,
  move: { pt: "Orquestrar agentes", en: "Orchestrate agents" } as Bi,
  moveBody: {
    pt: "Claude coordena. Codex implementa e revisa. Cada etapa deixa brief, relatório e passagem de contexto, e a revisão roda em somente leitura.",
    en: "Claude coordinates. Codex implements and reviews. Every step leaves a brief, a report and a context handoff, and review runs read-only.",
  } as Bi,
  avatar: { pt: "Avatar em pixel com as iniciais RE", en: "Pixel avatar with the initials RE" } as Bi,
  flag: { pt: "Brasil", en: "Brazil" } as Bi,
};

/** Se o observer falhar, o cartão abre sozinho depois deste tempo à vista. */
const OPEN_FALLBACK_MS = 4000;
/** Duração do `unroll` (0,7 s) com folga: depois disso o recorte sai. */
const UNROLL_MS = 900;

type Phase = "wait" | "go" | "done";

/**
 * Sobre, como ficha de jogador. O cartão abre com `unroll` (clip-path da
 * esquerda para a direita) quando entra na tela, e os agentes montam o avatar.
 *
 * O observer olha o invólucro, nunca o cartão: com `clip-path: inset(0 100% 0 0)`
 * a área visível do cartão é zero e o Chrome nunca o dá como visível.
 */
export function About() {
  const { lang } = useLang();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("wait");
  const open = phase !== "wait";

  useEffect(() => {
    if (open) return;
    const el = wrapRef.current;
    if (!el) return;
    const openNow = () => setPhase((p) => (p === "wait" ? "go" : p));
    if (typeof IntersectionObserver === "undefined") {
      openNow();
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) openNow();
      },
      { threshold: 0, rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);

    // Rede de segurança por geometria pura: à vista por 4 s, abre direto
    let timer: number | undefined;
    const check = () => {
      const r = el.getBoundingClientRect();
      const visible = r.top < window.innerHeight && r.bottom > 0;
      if (visible && timer === undefined) timer = window.setTimeout(openNow, OPEN_FALLBACK_MS);
      else if (!visible && timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [open]);

  // Fim do unroll: tira o recorte de vez (o avatar dentro dele é observado
  // pelo motor). Sem animação (movimento reduzido) o timer resolve sozinho.
  useEffect(() => {
    if (phase !== "go") return;
    const t = window.setTimeout(() => setPhase("done"), UNROLL_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  return (
    <section id="sobre" aria-labelledby="sobre-title" className="col scroll-mt-8 py-20">
      <div id="sobre-title">
        <BuiltText
          text={COPY.title[lang]}
          id={`title-sobre-${lang}`}
          className="text-[32px] leading-[1.15] text-fg sm:text-[40px]"
        />
      </div>

      <div ref={wrapRef} className="mt-10">
      <div
        className={`card-pixel p-5 sm:p-7 lg:p-10 ${
          phase === "wait" ? "unroll-wait" : phase === "go" ? "unroll-go" : ""
        }`}
      >
        <div className="grid gap-6 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
          {/* Avatar: só monta depois que o cartão abriu */}
          <div
            role="img"
            aria-label={COPY.avatar[lang]}
            className="relative aspect-[14/12] w-[140px] border border-line2 bg-bg p-2 sm:w-[160px] lg:w-[220px]"
          >
            {phase === "done" ? <PixelArt name="avatar" id="art-avatar" crew={3} /> : null}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px]">
              <span className="bg-accent px-2 py-0.5 text-bg">{COPY.player[lang]}</span>
              <span className="flex items-center gap-2 text-muted">
                <span role="img" aria-label={COPY.flag[lang]} className="inline-block">
                  <StaticArt name="flag" className="h-[12px] w-[17px]" />
                </span>
                BR
              </span>
              <span className="text-fg" title={COPY.lvlNote[lang]}>
                LVL <span className="metric">{String(INVENTORY.length).padStart(2, "0")}</span>
              </span>
            </div>
            <p className="mt-3 text-[22px] leading-tight text-fg sm:text-[28px] lg:text-[32px]">{PROFILE.name}</p>
            <dl className="mt-4 grid gap-1.5 text-[14px]">
              <Row k={COPY.klass[lang]} v={COPY.klassValue[lang]} />
              <Row k={COPY.base[lang]} v={PROFILE.location[lang]} />
              <Row k={COPY.now[lang]} v={PROFILE.jobTitle[lang]} />
            </dl>
            <p className="read mt-3 text-[13px] text-dim">{COPY.lvlNote[lang]}</p>
          </div>
        </div>

        {/* Inventário */}
        <h3 className="tag-pixel mt-8 border-t border-line pt-6 text-fg">{COPY.inventory[lang]}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {INVENTORY.map((it) => (
            <li key={it.item.en} className="border border-line2 bg-bg p-3">
              <p className="metric text-[20px] leading-none lg:text-[24px]">{it.value}</p>
              <p className="read mt-1.5 text-[13px] leading-snug text-muted">{it.unit[lang]}</p>
              <p className="mt-2 text-[13px] leading-snug text-fg">{it.item[lang]}</p>
            </li>
          ))}
        </ul>

        {/* Skills */}
        <h3 className="tag-pixel mt-8 border-t border-line pt-6 text-fg">{COPY.skills[lang]}</h3>
        <dl className="mt-3 space-y-4">
          {SKILLS.map((g) => (
            <div key={g.group.en} className="grid gap-2 sm:grid-cols-[190px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)]">
              <dt className="text-[14px] text-muted">{g.group[lang]}</dt>
              <dd>
                <ul className="flex flex-wrap gap-1.5">
                  {g.items.map((s) => (
                    <li key={s.label} className="chip-pixel read !text-[13px]">
                      {s.label}
                      {s.wip ? <span className="text-dim">· {COPY.wip[lang]}</span> : null}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>

        {/* Special move */}
        <div className="mt-8 border-t border-line pt-6">
          <h3 className="tag-pixel text-fg">{COPY.special[lang]}</h3>
          <div className="mt-3 border border-accent bg-bg p-4">
            <p className="text-[16px] text-accent lg:text-[18px]">{COPY.move[lang]}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-muted" aria-hidden>
              <span className="chip-pixel">Claude</span>→<span className="chip-pixel">Codex</span>→
              <span className="chip-pixel">{lang === "pt" ? "Revisão" : "Review"}</span>
            </p>
            <p className="read mt-3 max-w-[760px] text-[14px] leading-relaxed text-muted">{COPY.moveBody[lang]}</p>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-wrap gap-x-3">
      <dt className="w-20 shrink-0 text-dim">{k}</dt>
      <dd className="text-fg">{v}</dd>
    </div>
  );
}
