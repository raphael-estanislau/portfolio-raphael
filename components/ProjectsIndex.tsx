"use client";

import { InfluencerCase } from "@/components/InfluencerCase";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from "react";
import { useLang } from "@/components/LanguageProvider";
import { ProjectPreview } from "@/components/ProjectPreview";
import { cardId } from "@/components/Projects";
import { BuiltText } from "@/components/pixel/BuiltText";
import { CASES, SIDE_PROJECT } from "@/lib/cases";
import { PORTAL_BI, PROJECT_GROUPS, PROJECTS, type PreviewArtName } from "@/lib/projects";

const HOVER_MEDIA = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

type Point = { x: number; y: number };
type Preview = { slug: string; art: PreviewArtName; label: string };
type Row = {
  preview: Preview;
  title: string;
  description: string;
  href?: string;
  status?: string;
  year?: string;
};

export function ProjectsIndex({ videos }: { videos: string[] }) {
  const { t, lang } = useLang();
  const cursor = useRef<Point>({ x: 0, y: 0 });
  const [hovered, setHovered] = useState<Preview | null>(null);

  useEffect(() => {
    const media = window.matchMedia(HOVER_MEDIA);
    const clear = () => setHovered(null);
    media.addEventListener("change", clear);
    return () => media.removeEventListener("change", clear);
  }, []);

  const showPreview = (event: ReactPointerEvent, preview: Preview) => {
    if (event.pointerType === "touch" || !window.matchMedia(HOVER_MEDIA).matches) return;
    cursor.current = { x: event.clientX, y: event.clientY };
    setHovered(preview);
  };

  const caseRows: Row[] = CASES.map((study) => {
    const project = [PORTAL_BI, ...PROJECTS].find((item) => item.caseSlug === study.slug);
    return {
      preview: project
        ? { slug: project.slug, art: project.art, label: project.previewLabel[lang] }
        : { slug: study.slug, art: "portal", label: study.title[lang] },
      title: study.title[lang],
      description: study.oneLine[lang],
      href: `/projetos/${study.slug}`,
      status: study.status[lang],
      year: study.year,
    };
  });
  const otherRows: Row[] = PROJECTS.filter((project) => !project.caseSlug).map((project) => ({
    preview: { slug: project.slug, art: project.art, label: project.previewLabel[lang] },
    title: project.title[lang],
    description: project.problem[lang],
    href: `/#${cardId(project.slug)}`,
  }));
  const sections: { title: string; rows: Row[] }[] = [
    { title: "Business intelligence", rows: caseRows.filter(row => row.preview.slug === PORTAL_BI.slug) },
    ...PROJECT_GROUPS.map(group => ({
      title: group.title[lang],
      rows: [...caseRows, ...otherRows].filter(row => group.slugs.includes(row.preview.slug)),
    })),
    {
      title: t.work.alsoTitle,
      rows: [{
        preview: { slug: "vm-pinheiros", art: "reports", label: SIDE_PROJECT.title[lang] },
        title: SIDE_PROJECT.name,
        description: SIDE_PROJECT.title[lang],
        status: SIDE_PROJECT.status[lang],
        year: SIDE_PROJECT.year,
      }],
    },
  ];

  return (
    <div className="col pb-10 pt-6">
      <BuiltText
        as="h1"
        text={t.nav.work}
        id={`title-index-${lang}`}
        aboveFold
        className="text-[32px] leading-[1.15] text-fg sm:text-[40px]"
      />
      <p className="read mt-4 max-w-[720px] text-[16px] leading-relaxed text-muted md:text-[18px]">
        {t.work.indexLede}
      </p>

      <InfluencerCase />

      {sections.map(({ title, rows }) => (
        <section key={title} className="mt-12">
          <h2 className="tag-pixel">{title}</h2>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {rows.map((row) => {
              const rowClass = "grid min-h-24 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)_auto] lg:gap-x-6";
              const content = (
                <>
                  <div className="min-w-0">
                    <h3 className="font-pixel text-xl leading-tight text-fg group-hover:text-accent group-focus-visible:text-accent sm:text-2xl">
                      {row.title}
                    </h3>
                    <p className="read mt-1 text-sm text-muted lg:truncate" title={row.description}>
                      {row.description}
                    </p>
                  </div>
                  {row.status || row.year ? (
                    <p className="read col-start-1 row-start-2 text-xs text-muted lg:col-start-2 lg:row-start-1 lg:text-right">
                      {row.status}{row.status && row.year ? " · " : null}{row.year}
                    </p>
                  ) : null}
                  {row.href ? (
                    <span aria-hidden className="col-start-2 row-start-1 text-lg text-accent lg:col-start-3">↗</span>
                  ) : null}
                </>
              );
              return (
                <li
                  key={row.preview.slug}
                  onPointerEnter={(event) => showPreview(event, row.preview)}
                  onPointerLeave={() => setHovered(null)}
                >
                  {row.href ? (
                    <Link href={row.href} className={`group ${rowClass}`} onClick={() => setHovered(null)}>
                      {content}
                    </Link>
                  ) : <div className={rowClass}>{content}</div>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {hovered ? <FloatingPreview preview={hovered} video={videos.includes(hovered.slug)} cursor={cursor} /> : null}
    </div>
  );
}

function FloatingPreview({ preview, video, cursor }: {
  preview: Preview;
  video: boolean;
  cursor: MutableRefObject<Point>;
}) {
  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;

    const gap = 20;
    const margin = 12;
    const place = ({ x, y }: Point) => {
      const { offsetWidth: width, offsetHeight: height } = element;
      const maxX = document.documentElement.clientWidth - width - margin;
      const maxY = window.innerHeight - height - margin;
      return {
        x: Math.max(margin, Math.min(maxX, x + gap <= maxX ? x + gap : x - gap - width)),
        y: Math.max(margin, Math.min(maxY, y + gap <= maxY ? y + gap : y - gap - height)),
      };
    };
    const paint = ({ x, y }: Point) => {
      element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    const lerp = (current: number, next: number) => Math.abs(next - current) < 0.25 ? next : current + (next - current) * 0.18;

    let target = place(cursor.current);
    let position = target;
    let frame = 0;
    const follow = () => {
      position = { x: lerp(position.x, target.x), y: lerp(position.y, target.y) };
      paint(position);
      frame = position.x === target.x && position.y === target.y ? 0 : requestAnimationFrame(follow);
    };
    const updateTarget = () => {
      target = place(cursor.current);
      if (!frame) frame = requestAnimationFrame(follow);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cursor.current = { x: event.clientX, y: event.clientY };
      updateTarget();
    };

    paint(position);
    window.addEventListener("pointermove", move);
    window.addEventListener("resize", updateTarget);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", updateTarget);
    };
  }, [cursor]);

  return (
    <div ref={card} className="project-index-preview" aria-hidden>
      <ProjectPreview key={preview.slug} {...preview} video={video} decorative />
    </div>
  );
}
