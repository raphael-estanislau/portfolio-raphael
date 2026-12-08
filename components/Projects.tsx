"use client";

import { PortalCatalog } from "@/components/PortalCatalog";
import Link from "next/link";
import { useLang } from "@/components/LanguageProvider";
import { ProjectPreview } from "@/components/ProjectPreview";
import { BuiltText } from "@/components/pixel/BuiltText";
import type { Bi } from "@/lib/content";
import { PORTAL_BI, PROJECT_GROUPS, PROJECTS, type ProjectCard } from "@/lib/projects";

const COPY = {
  title: { pt: "Projetos", en: "Projects" } as Bi,
  intro: {
    pt: "Construo a integração com as APIs, modelo os dados no BigQuery e desenho os painéis que os times usam para decidir.",
    en: "I build API integrations, model the data in BigQuery and design the dashboards teams use to make decisions.",
  } as Bi,
  modules: { pt: "Módulos e fontes", en: "Modules and data sources" } as Bi,
  readCase: { pt: "Ler o estudo de caso", en: "Read the case study" } as Bi,
  allCases: { pt: "Todos os estudos de caso", en: "All case studies" } as Bi,
  caseSay: { pt: "LÊ ESSE", en: "READ THIS ONE" } as Bi,
  video: { pt: "vídeo de demonstração", en: "demo video" } as Bi,
};

/** Id do card na página para links dentro da home. */
export const cardId = (slug: string) => `p-${slug}`;

export function Projects({ videos }: { videos: string[] }) {
  const { lang } = useLang();
  const has = (slug: string) => videos.includes(slug);
  const p = PORTAL_BI;

  return (
    <section id="projetos" aria-labelledby="projetos-title" className="col scroll-mt-8 py-20">
      <div id="projetos-title">
        <BuiltText
          text={COPY.title[lang]}
          id={`title-projetos-${lang}`}
          className="text-[32px] leading-[1.15] text-fg sm:text-[40px]"
        />
      </div>
      <p className="read mt-4 max-w-[720px] text-[16px] leading-relaxed text-muted md:text-[18px]">
        {COPY.intro[lang]}
      </p>

      <ol className="mt-8 grid border border-line bg-card sm:grid-cols-3">
        {[
          { name: "APIs", pt: "Integro as fontes de pedidos, campanhas e tráfego. Cada uma chega com sua frequência e seu identificador.", en: "I integrate order, campaign and traffic sources, each with its own refresh cycle and identifiers." },
          { name: "BigQuery", pt: "Valido as cargas e modelo as consultas. Um pedido, uma sessão e uma resposta de pesquisa têm unidades de análise diferentes.", en: "I validate loads and model the queries. An order, a session and a survey response each have a different unit of analysis." },
          { name: "Portal BI", pt: "Transformo essas consultas em telas por área. A equipe parte do indicador e investiga a marca, o canal ou a loja que explica a variação.", en: "I turn queries into team dashboards. People start with a metric and drill into the brand, channel or store behind a change." },
        ].map(step => (
          <li key={step.name} className="border-l-2 border-accent p-5">
            <h3 className="text-lg">{step.name}</h3>
            <p className="read mt-2 text-sm leading-relaxed text-muted">{step[lang]}</p>
          </li>
        ))}
      </ol>
      <article className="card-pixel mt-10 grid gap-6 p-4 sm:p-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-8 lg:gap-10 lg:p-8">
        <ProjectPreview
          slug={p.slug}
          art={p.art}
          label={has(p.slug) ? `${p.title[lang]}: ${COPY.video[lang]}` : p.previewLabel[lang]}
          video={has(p.slug)}
          crew={4}
        />
        <div className="min-w-0">
          <h3 className="text-[24px] leading-tight text-fg sm:text-[28px] lg:text-[32px]">{p.title[lang]}</h3>
          <p className="read mt-3 text-[15px] leading-relaxed text-muted lg:text-[16px]">{p.problem[lang]}</p>

          <dl className="mt-5 space-y-4">
            {p.metrics.map((metric) => (
              <div key={metric.label.en} className="flex flex-col-reverse gap-2">
                <dt className="read text-[14px] leading-snug text-muted">{metric.label[lang]}</dt>
                <dd className="metric text-[28px] leading-none lg:text-[32px]">{metric.value}</dd>
              </div>
            ))}
          </dl>
          <p className="read mt-4 text-[15px] leading-relaxed text-muted">{p.audience[lang]}</p>

          <StackList stack={p.stack} />
          <p className="mt-5">
            <Link href={`/projetos/${p.caseSlug}`} className="link-u text-[14px]">
              {COPY.readCase[lang]} <span aria-hidden>→</span>
            </Link>
          </p>
        </div>
        <div className="md:col-span-2"><PortalCatalog /></div>
      </article>

      {PROJECT_GROUPS.map(group => (
        <section key={group.title.en} className="mt-12">
          <h3 className="tag-pixel">{group.title[lang]}</h3>
          <ul className="mt-4 grid gap-6 md:grid-cols-2">
            {PROJECTS.filter(card => group.slugs.includes(card.slug)).map(card => (
              <Card key={card.slug} card={card} video={has(card.slug)} />
            ))}
          </ul>
        </section>
      ))}

      <p className="mt-10">
        <Link href="/projetos" className="link-u text-[14px] md:text-[16px]">
          {COPY.allCases[lang]} <span aria-hidden>→</span>
        </Link>
      </p>
    </section>
  );
}

function Card({ card, video }: { card: ProjectCard; video: boolean }) {
  const { lang } = useLang();
  return (
    <li id={cardId(card.slug)} className="card-pixel flex scroll-mt-8 flex-col p-4 sm:p-5 lg:p-6">
      <ProjectPreview
        slug={card.slug}
        art={card.art}
        label={video ? `${card.title[lang]}: ${COPY.video[lang]}` : card.previewLabel[lang]}
        video={video}
      />
      <h3 className="mt-5 text-[20px] leading-tight text-fg lg:text-[22px]">{card.title[lang]}</h3>
      <p className="read mt-2 text-[15px] leading-relaxed text-muted">{card.problem[lang]}</p>

      <div className="mt-4">
        <p className="metric text-[24px] leading-none lg:text-[28px]">{card.metric.value}</p>
        <p className="read mt-1.5 text-[14px] leading-snug text-muted">{card.metric.label[lang]}</p>
        {card.note ? (
          <p className="read mt-2 text-[14px] leading-snug text-dim">{card.note[lang]}</p>
        ) : null}
      </div>

      <StackList stack={card.stack} />

      {card.caseSlug ? (
        <p className="mt-auto pt-5">
          <Link
            href={`/projetos/${card.caseSlug}`}
            className="link-u text-[14px]"
            data-perch
            data-say-pt={COPY.caseSay.pt}
            data-say-en={COPY.caseSay.en}
          >
            {COPY.readCase[lang]} <span aria-hidden>→</span>
          </Link>
        </p>
      ) : null}
    </li>
  );
}

function StackList({ stack }: { stack: string[] }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Stack">
      {stack.map((s) => (
        <li key={s} className="chip-pixel read !text-[13px]">
          {s}
        </li>
      ))}
    </ul>
  );
}
