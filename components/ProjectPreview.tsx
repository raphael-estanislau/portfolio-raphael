"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { PixelArt, StaticArt } from "@/components/pixel/PixelArt";
import type { PreviewArtName } from "@/lib/projects";

/**
 * Prévia de projeto. Com vídeo em public/videos/<slug>.mp4: mudo, em loop,
 * inline, e só toca enquanto está visível. Sem vídeo: uma arte pixel que os
 * agentes montam. Quem decide se o vídeo existe é o servidor (app/page.tsx),
 * então não há requisição de vídeo que dá 404.
 */
export function ProjectPreview({
  slug,
  art,
  label,
  video,
  crew,
  decorative = false,
}: {
  slug: string;
  art: PreviewArtName;
  label: string;
  video: boolean;
  crew?: number;
  decorative?: boolean;
}) {
  const [failedVideo, setFailedVideo] = useState<string | null>(null);
  if (video && failedVideo !== slug)
    return (
      <div className="preview-frame">
        <PreviewVideo
          src={`/videos/${slug}.mp4`}
          label={label}
          decorative={decorative}
          onError={decorative ? () => setFailedVideo(slug) : undefined}
        />
      </div>
    );
  return (
    <div className="preview-frame" role="img" aria-label={label}>
      <div className="absolute inset-[6%]">
        {decorative ? (
          <StaticArt name={art} className="h-full w-full" />
        ) : (
          <PixelArt name={art} id={`art-${slug}`} crew={crew} />
        )}
      </div>
    </div>
  );
}

function PreviewVideo({ src, label, decorative, onError }: {
  src: string;
  label: string;
  decorative: boolean;
  onError?: () => void;
}) {
  const { lang } = useLang();
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  // Pausa pedida pela pessoa: o vídeo não volta a tocar sozinho
  const userPaused = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const syncPlayback = () => {
      if (visible && !motion.matches && !userPaused.current && (!decorative || !document.hidden)) {
        v.play().catch(() => setPaused(true));
      } else {
        v.pause();
      }
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    motion.addEventListener("change", syncPlayback);
    if (decorative) document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      io.disconnect();
      motion.removeEventListener("change", syncPlayback);
      if (decorative) document.removeEventListener("visibilitychange", syncPlayback);
      v.pause();
    };
  }, [decorative]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      userPaused.current = false;
      v.play().catch(() => setPaused(true));
    } else {
      userPaused.current = true;
      v.pause();
    }
  };

  return (
    <>
      <video
        ref={ref}
        className="absolute inset-0 h-full w-full object-cover"
        src={src}
        aria-label={label}
        muted
        loop
        playsInline
        preload="metadata"
        onError={onError}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
      />
      {decorative ? null : <button
        type="button"
        onClick={toggle}
        aria-label={
          paused
            ? lang === "pt" ? "Tocar vídeo" : "Play video"
            : lang === "pt" ? "Pausar vídeo" : "Pause video"
        }
        className="btn-pixel is-ghost absolute bottom-3 right-3 h-9 w-9 justify-center !p-0"
      >
        <PauseGlyph paused={paused} />
      </button>}
    </>
  );
}

/** Ícone em pixel: duas barras (pausar) ou triângulo em degraus (tocar). */
function PauseGlyph({ paused }: { paused: boolean }) {
  return paused ? (
    <svg aria-hidden width="12" height="12" viewBox="0 0 6 6" shapeRendering="crispEdges">
      <path d="M1 0h1v6H1zM2 1h1v4H2zM3 2h1v2H3z" fill="currentColor" />
    </svg>
  ) : (
    <svg aria-hidden width="12" height="12" viewBox="0 0 6 6" shapeRendering="crispEdges">
      <path d="M1 0h1v6H1zM4 0h1v6H4z" fill="currentColor" />
    </svg>
  );
}
