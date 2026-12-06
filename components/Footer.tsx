"use client";

import { usePathname } from "next/navigation";
import { useLang } from "@/components/LanguageProvider";
import { SECRETS, useSecrets } from "@/components/Secrets";
import { PROFILE } from "@/lib/content";

/**
 * Rodapé em blocos: assinatura e o contador de segredos (localStorage).
 * Fora da home, onde não há a seção de contato, leva também GitHub e e-mail.
 */
export function Footer() {
  const { lang } = useLang();
  const pathname = usePathname();
  const { found, total } = useSecrets();
  const names = SECRETS.filter((s) => found.includes(s.id)).map((s) => s.name[lang]);

  return (
    <footer className="col mt-10 pb-12">
      <div className="panel-in flex flex-col gap-4 border-t border-line2 pt-6 text-[13px] text-muted sm:flex-row md:text-[14px] sm:items-center sm:justify-between">
        <p>
          {lang === "pt" ? "Construído bloco a bloco." : "Built block by block."} © 2026 {PROFILE.name}
        </p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {pathname !== "/" ? (
            <>
              <a href={PROFILE.github} target="_blank" rel="noreferrer" className="hover:text-fg">
                GitHub <span aria-hidden>↗</span>
              </a>
              <a href={`mailto:${PROFILE.email}`} className="hover:text-fg">
                E-mail <span aria-hidden>↗</span>
              </a>
            </>
          ) : null}
          <p
            className="tnum"
            title={names.length ? names.join(" · ") : undefined}
            aria-label={`${lang === "pt" ? "Segredos encontrados" : "Secrets found"}: ${found.length} / ${total}`}
          >
            {lang === "pt" ? "Segredos" : "Secrets"}{" "}
            <span className={found.length ? "text-accent" : "text-fg"}>
              {found.length}/{total}
            </span>
          </p>
        </div>
      </div>
    </footer>
  );
}
