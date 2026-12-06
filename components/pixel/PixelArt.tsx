"use client";

import { useEffect, useRef, type RefObject } from "react";
import { artSpecs, drawArt, getArt, type PreviewArt } from "./arts";
import { readPalette } from "./palette";
import { useBlockBuild } from "./PixelProvider";

type ArtName = PreviewArt | "avatar" | "flag";

/** Desenha a arte no canvas e redesenha quando a caixa muda de tamanho. */
function useArtCanvas(ref: RefObject<HTMLCanvasElement>, name: ArtName) {
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const art = getArt(name);
    const paint = () => drawArt(c, art, readPalette());
    paint();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(paint);
    ro.observe(c);
    return () => ro.disconnect();
  }, [ref, name]);
}

/**
 * Arte pixel montada pelos agentes quando entra na tela. O canvas real só
 * aparece quando o último bloco assenta (mesma regra do texto do hero).
 * É decorativa: `aria-hidden`; quem usa põe o rótulo no contêiner.
 */
export function PixelArt({
  name,
  id,
  crew = 3,
  className = "",
}: {
  name: ArtName;
  /** Chave de sessão: voltar à página não remonta. */
  id: string;
  crew?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useArtCanvas(ref, name);
  const status = useBlockBuild(ref, {
    specs: (el) => artSpecs(el, getArt(name), readPalette()),
    crew,
    id,
    threshold: 0.35,
  });
  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`block h-full w-full ${status === "done" ? "" : "build-wait"} ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
}

/** Mesma arte, sem obra (bandeira, ícones). */
export function StaticArt({ name, className = "" }: { name: ArtName; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useArtCanvas(ref, name);
  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`block ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
}
