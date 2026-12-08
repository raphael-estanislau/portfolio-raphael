"use client";

import { useEffect, useRef } from "react";

/** Espaçamento da grade (px CSS). Precisa bater com `.dot-field` no CSS. */
const GAP = 24;
/** Raio do brilho em volta do mouse (px CSS). */
const RADIUS = 110;
/** Lado do ponto base (px CSS). O ponto aceso cresce 1px no centro. */
const DOT = 2;
/** Constante de tempo do lerp de posição (ms): segue sem atraso perceptível. */
const FOLLOW_MS = 35;
/** Entrada e saída do brilho (ms). */
const FADE_IN_MS = 120;
const FADE_OUT_MS = 400;

/** Rampa: cor base da grade até o verde de dado (--block-*). */
const STOPS: [number, number, number][] = [
  [0x1e, 0x21, 0x1b],
  [0x0e, 0x44, 0x29],
  [0x00, 0x6d, 0x32],
  [0x26, 0xa6, 0x41],
  [0x39, 0xd3, 0x53],
];
const STEPS = 48;
const RAMP: string[] = Array.from({ length: STEPS }, (_, i) => {
  const t = (i / (STEPS - 1)) * (STOPS.length - 1);
  const k = Math.min(STOPS.length - 2, Math.floor(t));
  const f = t - k;
  const a = STOPS[k];
  const b = STOPS[k + 1];
  const c = a.map((v, j) => Math.round(v + (b[j] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
});

/**
 * Fundo de pontos que acende em verde perto do mouse.
 *
 * A grade base é CSS puro (`.dot-field`, um SVG repetido): custa zero e
 * aparece sem JS, no toque e com movimento reduzido. O canvas só pinta os
 * pontos dentro do raio, e só quando o mouse se move ou durante o fade
 * (rAF sob demanda, nada roda com o mouse parado).
 */
export function DotField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let dpr = 1;
    let w = 0;
    let h = 0;
    // Posição desenhada (x, y) e alvo (tx, ty), em px CSS
    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let level = 0; // intensidade 0..1
    let want = 0; // intensidade alvo
    let placed = false;
    let raf = 0;
    let last = 0;
    // Retângulo sujo do último quadro (px de dispositivo)
    let dirty: [number, number, number, number] | null = null;
    let touchTimer: number | undefined;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      dirty = null; // redimensionar já limpa o canvas
      draw();
    };

    const draw = () => {
      if (dirty) {
        ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]);
        dirty = null;
      }
      if (level <= 0.002) return;
      const r = RADIUS;
      const i0 = Math.max(0, Math.floor((x - r) / GAP));
      const i1 = Math.min(Math.floor(w / GAP), Math.ceil((x + r) / GAP));
      const j0 = Math.max(0, Math.floor((y - r) / GAP));
      const j1 = Math.min(Math.floor(h / GAP), Math.ceil((y + r) / GAP));
      const r2 = r * r;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let j = j0; j <= j1; j++) {
        const cy = j * GAP + GAP / 2;
        const dy = cy - y;
        for (let i = i0; i <= i1; i++) {
          const cx = i * GAP + GAP / 2;
          const dx = cx - x;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r2) continue;
          // Queda suave (smoothstep) até sumir na borda do raio
          const u = 1 - Math.sqrt(d2) / r;
          const t = u * u * (3 - 2 * u) * level;
          if (t < 0.02) continue;
          const s = DOT + (t > 0.7 ? 1 : 0);
          const px = Math.round((cx - s / 2) * dpr);
          const py = Math.round((cy - s / 2) * dpr);
          const ps = Math.max(1, Math.round(s * dpr));
          ctx.fillStyle = RAMP[Math.min(STEPS - 1, Math.round(t * (STEPS - 1)))];
          ctx.fillRect(px, py, ps, ps);
          if (px < minX) minX = px;
          if (py < minY) minY = py;
          if (px + ps > maxX) maxX = px + ps;
          if (py + ps > maxY) maxY = py + ps;
        }
      }
      if (minX !== Infinity) dirty = [minX - 1, minY - 1, maxX - minX + 2, maxY - minY + 2];
    };

    const tick = (now: number) => {
      const dt = Math.min(64, now - (last || now));
      last = now;
      const k = 1 - Math.exp(-dt / FOLLOW_MS);
      x += (tx - x) * k;
      y += (ty - y) * k;
      if (want > level) level = Math.min(want, level + dt / FADE_IN_MS);
      else if (want < level) level = Math.max(want, level - dt / FADE_OUT_MS);
      const settled =
        Math.abs(tx - x) < 0.25 && Math.abs(ty - y) < 0.25 && level === want;
      if (settled) {
        x = tx;
        y = ty;
      }
      draw();
      raf = settled ? 0 : requestAnimationFrame(tick);
    };

    const wake = () => {
      if (raf || motion.matches) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || motion.matches) return;
      tx = e.clientX;
      ty = e.clientY;
      if (!placed || level === 0) {
        // Entrando: nasce no ponto do mouse, sem deslizar de longe
        x = tx;
        y = ty;
        placed = true;
      }
      want = 1;
      wake();
    };

    // Toque: um brilho breve no ponto tocado, que logo apaga
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || motion.matches) return;
      x = tx = e.clientX;
      y = ty = e.clientY;
      placed = true;
      level = 0.85;
      want = 0.85;
      wake();
      window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => {
        want = 0;
        wake();
      }, 180);
    };

    const onLeave = () => {
      want = 0;
      wake();
    };
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) onLeave();
    };
    const onMotionChange = () => {
      if (!motion.matches) return;
      cancelAnimationFrame(raf);
      raf = 0;
      window.clearTimeout(touchTimer);
      level = want = 0;
      placed = false;
      draw();
    };

    resize();
    motion.addEventListener("change", onMotionChange);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("mouseout", onOut);
    window.addEventListener("blur", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(touchTimer);
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("blur", onLeave);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="dot-field" />;
}
