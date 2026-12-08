"use client";

import { PortalCatalog } from "@/components/PortalCatalog";
import Link from "next/link";
import type { ReactNode } from "react";
import { useLang } from "@/components/LanguageProvider";
import { Diagram } from "@/components/Diagram";
import { ProjectMockup } from "@/components/Mockups";
import { ProjectPreview } from "@/components/ProjectPreview";
import { BuiltText } from "@/components/pixel/BuiltText";
import { caseNeighbours, getCase, type CaseStudy } from "@/lib/cases";
import type { Lang } from "@/lib/content";
import { PORTAL_BI } from "@/lib/projects";

/**
 * Estudo de caso no visual de blocos. Legibilidade primeiro: Silkscreen só
 * em títulos e rótulos; todo texto corrido usa a monospace de leitura
 * (`.read`), em caixa normal.
 */

function Section({
  id,
  n,
  label,
  children,
}: {
  id: string;
  n: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="scroll-mt-8 text-[18px] leading-tight text-fg sm:text-[20px]">
        <span className="text-accent">{String(n).padStart(2, "0")}</span> {label}
      </h2>
      {children}
    </section>
  );
}

const P = "read text-[15px] leading-[1.75] text-text2";

/** Tamanho dos números em destaque: na escala do nome do hero, sem estourar no celular. */
const HEADLINE_NUM = "text-[clamp(40px,9vw,64px)] leading-none";

/**
 * Antes e depois, lado a lado, montados pelos agentes. O "antes" fica
 * apagado; o "depois" vem no verde de dado. No celular, empilham.
 */
function CaseHeadline({
  slug,
  headline,
  lang,
}: {
  slug: string;
  headline: NonNullable<CaseStudy["headline"]>;
  lang: Lang;
}) {
  return (
    <figure className="mt-8 w-fit max-w-full">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:gap-8">
        <div>
          <BuiltText
            as="p"
            aboveFold
            crew={8}
            budget={1.2}
            id={`case-headline-before-${slug}-${lang}`}
            text={headline.before}
            className={`${HEADLINE_NUM} text-dim`}
          />
          <p className="tag-pixel mt-3 uppercase !text-dim">{headline.beforeLabel[lang]}</p>
        </div>
        <p
          aria-hidden
          className="rotate-90 self-start pl-2 text-[clamp(28px,6vw,40px)] leading-none text-muted sm:mb-9 sm:rotate-0 sm:self-auto sm:pl-0"
        >
          →
        </p>
        <span className="sr-only">{lang === "pt" ? "para" : "to"}</span>
        <div>
          <BuiltText
            as="p"
            aboveFold
            crew={8}
            budget={1.2}
            id={`case-headline-after-${slug}-${lang}`}
            text={headline.after}
            className={`${HEADLINE_NUM} metric`}
          />
          <p className="tag-pixel mt-3 uppercase !text-data">{headline.afterLabel[lang]}</p>
        </div>
      </div>
      <figcaption className="read mt-5 border-t-4 border-line pt-3 text-[14px] text-muted">
        {headline.caption[lang]}
      </figcaption>
    </figure>
  );
}

export function CaseView({ slug }: { slug: string }) {
  const { t, lang } = useLang();
  const study = getCase(slug);
  if (!study) return null;

  const { prev, next } = caseNeighbours(slug);
  const ui = t.caseUi;
  const portalPreview = slug === PORTAL_BI.caseSlug;

  const toc = [
    { id: "problema", label: ui.problem },
    ...(study.modules ? [{ id: "modulos", label: ui.modules }] : []),
    ...(study.role ? [{ id: "atuacao", label: ui.role }] : []),
    { id: "arquitetura", label: ui.architecture },
    { id: "decisoes", label: ui.decisions },
    { id: "evidencia", label: ui.evidence },
    ...(study.evalPlan ? [{ id: "avaliacao", label: ui.evalPlan }] : []),
    { id: "resultado", label: ui.result },
  ];
  const num = (id: string) => toc.findIndex((x) => x.id === id) + 1;

  return (
    <article className="col pb-10 pt-6">
      <Link href="/projetos" className="tag-pixel hover:text-fg">
        <span aria-hidden>←</span> {ui.backToIndex}
      </Link>

      {/* ── Cabeçalho ───────────────────────────────────────────────── */}
      <header className="round-in mt-8">
        <p className="tag-pixel">
          <span className="text-accent">{study.index}</span> · {study.kicker[lang]} · {study.year}
        </p>
        <h1 className="mt-4 max-w-[760px] text-[26px] leading-[1.2] text-fg sm:text-[34px]">
          {study.title[lang]}
        </h1>
        {study.headline ? <CaseHeadline slug={study.slug} headline={study.headline} lang={lang} /> : null}
        <p className="read mt-5 max-w-[660px] text-[16px] leading-[1.7] text-text2">
          {study.oneLine[lang]}
        </p>
        <p className="mt-5">
          <span className="chip-pixel">
            <span aria-hidden className="h-2 w-2 bg-ok" />
            {study.status[lang]}
          </span>
        </p>
      </header>

      <div className="read squared card-pixel mt-10 p-3 sm:p-4">
        {portalPreview ? (
          <ProjectPreview slug={study.slug} art={PORTAL_BI.art} label={PORTAL_BI.previewLabel[lang]} video={false} />
        ) : (
          <ProjectMockup slug={study.slug} lang={lang} />
        )}
      </div>

      <div className="mt-16 grid gap-12 lg:grid-cols-[minmax(0,1fr)_200px] lg:gap-12">
        {/* ── Corpo ─────────────────────────────────────────────────── */}
        <div className="min-w-0 space-y-16">
          <Section id="problema" n={num("problema")} label={ui.problem}>
            <div className="mt-6 max-w-[660px] space-y-4">
              {study.problem[lang].map((p, i) => (
                <p key={i} className={P}>
                  {p}
                </p>
              ))}
            </div>
          </Section>

          {study.modules ? (
            <Section id="modulos" n={num("modulos")} label={ui.modules}>
              {portalPreview && <PortalCatalog />}
              <ul className="mt-6 flex flex-wrap gap-2">
                {study.modules.map((module) => (
                  <li key={module.href}>
                    <Link href={module.href} className="chip-pixel">
                      {module.label[lang]} <span aria-hidden>→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {study.role ? (
            <Section id="atuacao" n={num("atuacao")} label={ui.role}>
              <p className={`${P} mt-6 max-w-[660px]`}>{study.role[lang]}</p>
              {study.roleDependencies ? (
                <div className="mt-6 border border-line2 bg-card px-5 py-4">
                  <p className="tag-pixel">{ui.roleDependencies}</p>
                  <ul className="mt-3 space-y-2.5">
                    {study.roleDependencies[lang].map((item, i) => (
                      <li key={i} className="read text-[14px] leading-relaxed text-muted">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Section>
          ) : null}

          <Section id="arquitetura" n={num("arquitetura")} label={ui.architecture}>
            <p className="read mt-4 text-[14px] text-muted">{ui.architectureNote}</p>
            <div className="mt-8">
              <Diagram
                steps={study.diagram}
                lang={lang}
                label={t.a11y.diagramFlow}
                legend={{
                  title: ui.legend,
                  app: ui.legendApp,
                  model: ui.legendModel,
                  guard: ui.legendGuard,
                }}
              />
            </div>
            {study.pullQuote ? (
              <blockquote className="mt-10 border-l-4 border-accent pl-5">
                <p className="read text-[16px] leading-relaxed text-fg">{study.pullQuote.text[lang]}</p>
                <cite className="read mt-3 block text-[14px] not-italic text-dim">
                  {study.pullQuote.source}
                </cite>
              </blockquote>
            ) : null}
          </Section>

          <Section id="decisoes" n={num("decisoes")} label={ui.decisions}>
            {study.decisions.some((decision) => decision.alternative) ? (
              <p className="read mt-4 max-w-[660px] text-[14px] leading-relaxed text-muted">
                {ui.decisionsNote}
              </p>
            ) : null}
            <ol className="mt-8 space-y-6">
              {study.decisions.map((d, i) => (
                <li key={d.id} className="card-pixel p-5">
                  <h3 className="text-[15px] leading-snug text-fg">
                    <span className="text-dim">{String(i + 1).padStart(2, "0")}</span> {d.title[lang]}
                  </h3>
                  <dl className="mt-5 space-y-4">
                    {(
                      [
                        ["pressure", ui.decisionProblem],
                        ["choice", ui.decisionChoice],
                        ["alternative", ui.decisionAlternative],
                        ["limit", ui.decisionLimit],
                      ] as const
                    ).map(([key, label]) => {
                      const detail = d[key]?.[lang];
                      if (!detail) return null;
                      return (
                        <div key={key} className="grid gap-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-5">
                          <dt className={`text-[13px] sm:pt-1 ${key === "limit" ? "text-warn" : "text-dim"}`}>
                            {label}
                          </dt>
                          <dd className="read text-[14px] leading-relaxed text-text2">{detail}</dd>
                        </div>
                      );
                    })}
                  </dl>
                  {d.code ? (
                    <code className="read mt-5 block break-all border border-line bg-bg px-3 py-2 text-[13px] text-muted">
                      {d.code}
                    </code>
                  ) : null}
                </li>
              ))}
            </ol>
          </Section>

          <Section id="evidencia" n={num("evidencia")} label={ui.evidence}>
            <p className={`${P} mt-6 max-w-[660px]`}>{study.evidence.intro[lang]}</p>
            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              {study.evidence.metrics.map((m) => (
                <div key={m.label.en} className="card-pixel p-4">
                  <dt className="metric text-[22px] leading-none">{m.value}</dt>
                  <dd className="mt-3">
                    <p className="read text-[13px] font-medium leading-snug text-text2">{m.label[lang]}</p>
                    {m.note ? (
                      <p className="read mt-2 text-[14px] leading-relaxed text-dim">{m.note[lang]}</p>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 space-y-3">
              {study.evidence.notes[lang].map((note, i) => (
                <li key={i} className="read max-w-[660px] border-l-4 border-line2 pl-4 text-[14px] leading-relaxed text-text2">
                  {note}
                </li>
              ))}
            </ul>
            <div className="mt-8 max-w-[660px] border border-warn px-5 py-4">
              <p className="text-[13px] text-warn">{ui.evidenceCaveat}</p>
              <p className="read mt-2 text-[14px] leading-relaxed text-text2">{study.evidence.caveat[lang]}</p>
            </div>
          </Section>

          {study.evalPlan ? (
            <Section id="avaliacao" n={num("avaliacao")} label={ui.evalPlan}>
              <p className={`${P} mt-6 max-w-[660px]`}>{study.evalPlan.intro[lang]}</p>
              <div className="mt-6 overflow-x-auto border border-line2">
                <table className="w-full border-collapse text-left">
                  <tbody>
                    {study.evalPlan.criteria.map((row, i) => (
                      <tr key={row.criterion.en} className={i > 0 ? "border-t border-line2" : undefined}>
                        <th
                          scope="row"
                          className="w-[11rem] min-w-[9rem] bg-card px-4 py-4 align-top text-[13px] font-normal text-muted"
                        >
                          {row.criterion[lang]}
                        </th>
                        <td className="read px-4 py-4 text-[14px] leading-relaxed text-text2">
                          {row.check[lang]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="read mt-5 max-w-[660px] text-[14px] leading-relaxed text-muted">
                {study.evalPlan.note[lang]}
              </p>
            </Section>
          ) : null}

          <Section id="resultado" n={num("resultado")} label={ui.result}>
            <div className="mt-6 grid gap-8 sm:grid-cols-2">
              {(
                [
                  [ui.resultDone, study.result.done[lang], "bg-ok", "text-ok"],
                  [ui.resultOpen, study.result.open[lang], "bg-warn", "text-warn"],
                ] as const
              ).map(([title, items, dot, color]) => (
                <div key={title}>
                  <p className={`flex items-center gap-2 text-[14px] ${color}`}>
                    <span aria-hidden className={`h-2 w-2 ${dot}`} />
                    {title}
                  </p>
                  <ul className="mt-4 space-y-3">
                    {items.map((item, i) => (
                      <li key={i} className="read text-[14px] leading-relaxed text-text2">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-10 border-l-4 border-accent pl-5">
              <p className="tag-pixel">{ui.resultNext}</p>
              <p className="read mt-2 max-w-[660px] text-[16px] leading-relaxed text-fg">
                {study.result.next[lang]}
              </p>
            </div>
          </Section>
        </div>

        {/* ── Lateral ───────────────────────────────────────────────── */}
        <aside className="lg:sticky lg:top-8 lg:self-start">
          <nav aria-label={ui.onThisPage} className="hidden lg:block">
            <p className="tag-pixel">{ui.onThisPage}</p>
            <ul className="mt-3 space-y-2 border-l-4 border-line pl-3">
              {toc.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`} className="read text-[13px] text-muted hover:text-accent">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:mt-10">
            <p className="tag-pixel">{ui.stack}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {study.stack.map((tech) => (
                <li key={tech} className="chip-pixel read !text-[13px]">
                  {tech}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 border border-line2 bg-card px-4 py-4">
            <p className="tag-pixel">{ui.access}</p>
            <p className="read mt-2 text-[13px] leading-relaxed text-muted">{study.access[lang]}</p>
          </div>
        </aside>
      </div>

      {/* ── Entre casos ─────────────────────────────────────────────── */}
      <nav aria-label={lang === "pt" ? "Outros casos" : "Other cases"} className="mt-20 grid gap-4 sm:grid-cols-2">
        {prev ? (
          <Link href={`/projetos/${prev.slug}`} className="card-pixel group block p-5">
            <p className="tag-pixel">
              <span aria-hidden>←</span> {ui.prevCase}
            </p>
            <p className="mt-2 text-[16px] text-fg group-hover:text-accent">{prev.name}</p>
          </Link>
        ) : (
          <span className="hidden sm:block" />
        )}
        {next ? (
          <Link href={`/projetos/${next.slug}`} className="card-pixel group block p-5 sm:text-right">
            <p className="tag-pixel">
              {ui.nextCase} <span aria-hidden>→</span>
            </p>
            <p className="mt-2 text-[16px] text-fg group-hover:text-accent">{next.name}</p>
          </Link>
        ) : null}
      </nav>
    </article>
  );
}
