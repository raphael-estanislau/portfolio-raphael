"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { PROFILE } from "@/lib/content";

/**
 * Nav no estilo "blocos": nome à esquerda, links à direita, sem pílula nem
 * blur. Fica no fluxo da página (não é fixa), como na referência.
 *
 * Âncoras apontam para as seções da home (#projetos, #sobre, #contato).
 * De uma página de caso, o "/#" volta para a home e rola até a seção.
 */
export function Nav() {
  const { t, lang, setLang } = useLang();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Fecha o menu ao trocar de rota e com Esc
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const links = [
    { href: "/#projetos", label: t.nav.work },
    { href: "/#sobre", label: t.nav.about },
    { href: "/#contato", label: t.nav.contact },
  ];

  const langSwitch = (
    <div className="flex items-center gap-1 text-[14px] lg:text-[16px]" role="group" aria-label={t.a11y.langToggle}>
      {(["pt", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={`px-1.5 py-0.5 ${
            lang === l ? "bg-fg text-bg" : "text-muted hover:text-fg"
          }`}
        >
          {l}
        </button>
      ))}
    </div>
  );

  return (
    <header className="relative z-50">
      <nav aria-label={t.a11y.mainNav} className="col flex items-center justify-between gap-4 py-6 md:gap-6 lg:py-8">
        <Link
          href="/"
          className="whitespace-nowrap text-[15px] text-fg hover:text-accent sm:text-[16px] lg:text-[18px]"
          onClick={() => setOpen(false)}
        >
          {PROFILE.name}
        </Link>

        <div className="hidden items-center gap-5 text-[14px] md:flex lg:gap-8 lg:text-[16px]">
          <ul className="flex items-center gap-5 lg:gap-8">
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="text-muted hover:text-fg">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a href={PROFILE.github} target="_blank" rel="noreferrer" className="text-muted hover:text-fg">
                GitHub <span aria-hidden>↗</span>
              </a>
            </li>
          </ul>
          <span aria-hidden className="h-4 w-px bg-line2" />
          {langSwitch}
        </div>

        <button
          type="button"
          className="btn-pixel is-ghost shrink-0 text-[13px] md:hidden"
          aria-expanded={open}
          aria-controls="menu-mobile"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? (lang === "pt" ? "Fechar" : "Close") : "Menu"}
        </button>
      </nav>

      {open ? (
        <div id="menu-mobile" className="col md:hidden">
          <div className="card-pixel flex flex-col gap-1 p-4">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="py-2 text-[16px] text-fg hover:text-accent"
              >
                {link.label}
              </Link>
            ))}
            <a
              href={PROFILE.github}
              target="_blank"
              rel="noreferrer"
              className="py-2 text-[16px] text-fg hover:text-accent"
            >
              GitHub <span aria-hidden>↗</span>
            </a>
            <div className="mt-3 border-t border-line pt-3">{langSwitch}</div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
