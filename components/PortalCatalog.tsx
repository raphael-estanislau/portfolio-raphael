"use client";

import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { catalog } from "@/lib/portal-catalog";

export function PortalCatalog() {
  const { lang } = useLang();
  const [selected, select] = useState(0);
  const reduced = useReducedMotion();
  const group = catalog[selected];
  return (
    <section className="mt-7 border-y border-line py-6" aria-label={lang === "pt" ? "Catálogo do portal" : "Portal catalog"}>
      <div className="flex flex-wrap gap-2">
        {catalog.map((item, index) => (
          <button type="button" key={item.title.en} aria-pressed={selected === index}
            className="chip-pixel min-h-11 aria-pressed:!border-accent aria-pressed:!text-accent"
            onClick={() => select(index)}>{item.title[lang]}</button>
        ))}
      </div>
      <LazyMotion features={domAnimation}>
        <m.dl key={group.title.en} initial={false}
          animate={reduced ? {} : { opacity: [0.75, 1], y: [4, 0] }} transition={{ duration: 0.18 }}
          className="mt-5 grid gap-x-8 sm:grid-cols-2">
          {group.modules.map(item => (
            <div key={item.title.en} className="border-t border-line py-4">
              <dt className="text-base text-fg">{item.title[lang]}</dt>
              <dd className="read mt-2 text-sm leading-relaxed text-muted">{item.detail[lang]}</dd>
            </div>
          ))}
        </m.dl>
      </LazyMotion>
    </section>
  );
}
