"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { BuiltText } from "@/components/pixel/BuiltText";
import { useBlockBuild } from "@/components/pixel/PixelProvider";
import { STAND_OFFSET, type BlockSpec } from "@/components/pixel/sample";
import { PROFILE, type Bi } from "@/lib/content";
import type { ContributionDay, ContributionsPayload } from "@/lib/contributions";

const COPY = {
  title: { pt: "Um ano em blocos", en: "A year in blocks" } as Bi,
  total: { pt: "contribuições no GitHub nos últimos 12 meses", en: "GitHub contributions in the last 12 months" } as Bi,
  less: { pt: "menos", en: "less" } as Bi,
  more: { pt: "mais", en: "more" } as Bi,
  profile: { pt: "Ver no GitHub", en: "See on GitHub" } as Bi,
};

const GAP = 3;

/**
 * Abaixo disso a seção não aparece. Hoje o perfil só mostra as contribuições
 * públicas (o trabalho está em repositório privado); quando as privadas
 * passarem a contar no perfil, o total sobe e a seção volta sozinha.
 */
export const MIN_CONTRIBUTIONS = 100;

/**
 * Grafo de contribuições do GitHub, pintado pelos agentes dia a dia.
 * Os dados vêm de /api/contributions. Se a rota falhar, ou o total ficar
 * abaixo de `MIN_CONTRIBUTIONS`, a seção inteira some: melhor nada do que
 * um ano quase vazio que não conta o que aconteceu.
 */
export function YearInBlocks() {
  const [data, setData] = useState<ContributionsPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fetch("/api/contributions", { signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: ContributionsPayload) => {
        if (signal.aborted) return;
        if (
          !Array.isArray(json?.days) ||
          !json.days.length ||
          !Number.isFinite(Date.parse(`${json.days[0]?.date}T00:00:00Z`)) ||
          !(typeof json.total === "number" && json.total >= MIN_CONTRIBUTIONS)
        )
          setFailed(true);
        else setData(json);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  if (failed || !data) return null;
  return <Year data={data} />;
}

function Year({ data }: { data: ContributionsPayload }) {
  const { lang } = useLang();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Colunas = semanas (domingo no topo), como no GitHub
  const weeks = useMemo(() => {
    const first = new Date(`${data.days[0].date}T00:00:00Z`).getUTCDay();
    const cells: (ContributionDay | null)[] = [...Array(first).fill(null), ...data.days];
    const out: (ContributionDay | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [data]);

  // No celular cabem menos semanas: mostra as mais recentes, sem rolagem
  // Na coluna larga, o maior bloco em que o ano inteiro cabe
  const cell =
    width && width < 600
      ? 10
      : ([16, 14].find((c) => weeks.length * (c + GAP) - GAP <= width) ?? 12);
  const fit = width ? Math.max(8, Math.floor((width + GAP) / (cell + GAP))) : weeks.length;
  const shown = weeks.slice(-Math.min(fit, weeks.length));

  return (
    <section aria-labelledby="ano-title" className="col scroll-mt-8 py-20">
      <div id="ano-title">
        <BuiltText
          text={COPY.title[lang]}
          id={`title-ano-${lang}`}
          className="text-[32px] leading-[1.15] text-fg sm:text-[40px]"
        />
      </div>
      <p className="mt-4 text-[14px] text-muted md:text-[16px]">
        <span className="metric text-[18px] md:text-[20px]">{data.total.toLocaleString(lang === "pt" ? "pt-BR" : "en-US")}</span>{" "}
        {COPY.total[lang]}
      </p>

      <div className="card-pixel mt-8 p-4 sm:p-6">
        <div ref={wrapRef} className="w-full">
          {width ? <Graph weeks={shown} cell={cell} /> : <div style={{ height: 7 * 15 }} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
          <a href={PROFILE.github} target="_blank" rel="noreferrer" className="link-u">
            {COPY.profile[lang]} <span aria-hidden>↗</span>
          </a>
          <span className="flex items-center gap-1.5" aria-hidden>
            {COPY.less[lang]}
            {[0, 1, 2, 3, 4].map((l) => (
              <span
                key={l}
                className="inline-block h-[10px] w-[10px]"
                style={{ background: `var(--block-${l})` }}
              />
            ))}
            {COPY.more[lang]}
          </span>
        </div>
      </div>
    </section>
  );
}

/** A grade em si. Só monta com dados e largura, para a obra ter alvo. */
function Graph({ weeks, cell }: { weeks: (ContributionDay | null)[][]; cell: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const status = useBlockBuild(ref, {
    specs: graphSpecs,
    id: "gh-graph",
    crew: 8,
    threshold: 0.4,
  });

  return (
    <div
      ref={ref}
      aria-hidden
      className={`flex ${status === "done" ? "gh-built" : ""}`}
      style={{ gap: GAP, ["--cell" as string]: `${cell}px` }}
    >
      {weeks.map((week, w) => (
        <div key={w} className="flex flex-col" style={{ gap: GAP }}>
          {Array.from({ length: 7 }, (_, d) => {
            const day = week[d];
            if (!day) return <span key={d} style={{ width: cell, height: cell }} />;
            return (
              <span
                key={d}
                className="gh-cell"
                data-l={day.level}
                title={`${day.date}: ${day.count}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Um bloco por dia com contribuição, na cor do nível, lido do próprio DOM. */
function graphSpecs(el: HTMLElement): BlockSpec[] {
  const base = el.getBoundingClientRect();
  const s = getComputedStyle(document.documentElement);
  const color = (l: string) => s.getPropertyValue(`--block-${l}`).trim() || "#39d353";
  const out: BlockSpec[] = [];
  el.querySelectorAll<HTMLElement>(".gh-cell").forEach((c) => {
    const l = c.dataset.l;
    if (!l || l === "0") return;
    const r = c.getBoundingClientRect();
    const x = r.left - base.left;
    out.push({
      x,
      y: r.top - base.top,
      w: r.width,
      h: r.height,
      color: color(l),
      gx: x + r.width / 2,
      gy: base.height + STAND_OFFSET,
      group: Math.round(x),
    });
  });
  return out;
}
