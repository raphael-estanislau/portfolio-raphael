"use client";

import { useLang } from "@/components/LanguageProvider";
import { Terminal } from "@/components/Terminal";
import { BuiltText } from "@/components/pixel/BuiltText";
import { PROFILE, type Bi } from "@/lib/content";

const COPY = {
  title: { pt: "Contato", en: "Contact" } as Bi,
  lead: {
    pt: "E-mail é o caminho mais direto. O terminal ao lado também monta um recado para você.",
    en: "Email is the most direct route. The terminal next to it can also write a note for you.",
  } as Bi,
  githubSay: { pt: "CÓDIGO AQUI", en: "CODE HERE" } as Bi,
  mailSay: { pt: "ESCREVE AÍ", en: "WRITE IN" } as Bi,
};

/**
 * Contato: lista grande de links à esquerda e terminal à direita.
 * LinkedIn não entra porque não existe em lib/content.ts.
 */
export function Contact() {
  const { lang } = useLang();
  const handle = PROFILE.github.replace(/^https?:\/\/(www\.)?github\.com\//, "");

  const links = [
    {
      label: "GitHub",
      href: PROFILE.github,
      detail: handle,
      external: true,
      say: COPY.githubSay,
    },
    {
      label: "E-mail",
      href: `mailto:${PROFILE.email}`,
      detail: PROFILE.email,
      external: false,
      say: COPY.mailSay,
    },
  ];

  return (
    <section id="contato" aria-labelledby="contato-title" className="col scroll-mt-8 py-20">
      <div id="contato-title">
        <BuiltText
          text={COPY.title[lang]}
          id={`title-contato-${lang}`}
          className="text-[32px] leading-[1.15] text-fg sm:text-[40px]"
        />
      </div>
      <p className="read mt-4 max-w-[640px] text-[16px] leading-relaxed text-muted md:text-[18px]">{COPY.lead[lang]}</p>

      <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-14">
        <ul className="border-t border-line2">
          {links.map((l) => (
            <li key={l.label} className="border-b border-line2">
              <a
                href={l.href}
                {...(l.external ? { target: "_blank", rel: "noreferrer" } : {})}
                className="group flex flex-col gap-1 py-5"
                data-perch
                data-say-pt={l.say.pt}
                data-say-en={l.say.en}
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-[28px] leading-none text-fg group-hover:text-accent sm:text-[36px] lg:text-[44px]">
                    {l.label}
                  </span>
                  <span aria-hidden className="text-[20px] text-muted group-hover:text-accent">
                    ↗
                  </span>
                </span>
                <span className="read break-all text-[14px] text-muted md:text-[15px]">{l.detail}</span>
              </a>
            </li>
          ))}
        </ul>

        <Terminal />
      </div>
    </section>
  );
}
