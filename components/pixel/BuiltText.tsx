"use client";

import { useRef, type ElementType } from "react";
import { useBlockBuild } from "./PixelProvider";

/** Prazo (s) para um título de seção ficar pronto depois de entrar na tela. */
const SECTION_BUDGET = 1.6;
/** Prazo (s) para títulos já visíveis ao abrir a página. */
const ABOVE_FOLD_BUDGET = 1.3;
/** Equipe pedida para títulos de seção (o motor ainda limita pelo teto). */
const SECTION_CREW = 8;

/**
 * Título montado pelos agentes a partir dos pixels reais da Silkscreen,
 * com o `settle` por letra no fim. Mesmo mecanismo do nome no hero.
 * O texto existe no DOM o tempo todo (leitor de tela, sem JS).
 */
export function BuiltText({
  text,
  id,
  as: Tag = "h2",
  className = "",
  crew,
  budget,
  aboveFold = false,
}: {
  /** Já visível ao carregar: esconde desde o HTML, com o fallback de 3,5 s do hero. */
  aboveFold?: boolean;
  text: string;
  /** Chave de sessão para não remontar ao voltar. Inclua o idioma. */
  id: string;
  as?: ElementType;
  className?: string;
  crew?: number;
  /** Prazo (s) para terminar; sobrepõe o padrão. */
  budget?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  // Título de seção: equipe cheia e prazo curto, para não ficar pela metade
  // enquanto a pessoa já está lendo. Acima da dobra segue o ritmo do hero.
  const status = useBlockBuild(ref, {
    kind: "text",
    id,
    crew: crew ?? SECTION_CREW,
    budget: budget ?? (aboveFold ? ABOVE_FOLD_BUDGET : SECTION_BUDGET),
    threshold: 0.6,
  });
  const words = text.toUpperCase().split(" ");
  let i = 0;
  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span
        ref={ref}
        aria-hidden
        className={`block ${status === "done" ? "is-built" : aboveFold ? "build-pending" : "build-wait"}`}
      >
        {words.map((word, w) => (
          <span key={w}>
            {w > 0 ? " " : null}
            <span className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch) => {
                const delay = i++ * 24;
                return (
                  <span key={delay} className="glyph" style={{ animationDelay: `${delay}ms` }}>
                    {ch}
                  </span>
                );
              })}
            </span>
          </span>
        ))}
      </span>
    </Tag>
  );
}
