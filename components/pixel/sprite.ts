import type { Palette } from "./palette";
import type { BlockSpec } from "./sample";

/**
 * Sprite do agente desenhado em código: grade de 9x6 "pixels de sprite",
 * cada um com 3 px CSS no celular ou 4 px CSS no desktop.
 *
 *   . # # # # # # # .
 *   # # o # # # o # #   olhos (2 linhas) olham para onde ele anda
 *   # # o # # # o # #
 *   # # # # # # # # #
 *   . # # # # # # # .
 *   . l . l . l . l .   perninhas alternam a cada passo
 */
export const SPRITE_PX = 4;
const MOBILE_SPRITE_PX = 3;
const MOBILE_WIDTH = 640;
export const CARRY_GAP = 4;

export function spriteSize(viewportWidth: number) {
  const px = viewportWidth < MOBILE_WIDTH ? MOBILE_SPRITE_PX : SPRITE_PX;
  return { px, width: 9 * px, height: 6 * px };
}

// Corpo em linhas contínuas: [linha, coluna inicial, largura]
const BODY: [number, number, number][] = [
  [0, 1, 7],
  [1, 0, 9],
  [2, 0, 9],
  [3, 0, 9],
  [4, 1, 7],
];

const LEGS: [number[], number[]] = [
  [1, 3, 5, 7],
  [2, 4, 6],
];

/**
 * Poses do pulo (squash and stretch em quadros inteiros, sem escala, para
 * o pixel não borrar). Os pés ficam sempre na linha 5: o chão não mexe.
 *   squash: achatado e mais largo (agachado ou aterrissando)
 *   stretch: esticado e mais fino (subindo ou pendurado)
 */
export type Pose = "normal" | "squash" | "stretch";
export type CarryBlock = Pick<BlockSpec, "w" | "h" | "color">;

interface Shape {
  body: [number, number, number][];
  eyeRow: number;
  eyeH: number;
  legs: [number[], number[]];
}

const SHAPES: Record<Pose, Shape> = {
  normal: { body: BODY, eyeRow: 1, eyeH: 2, legs: LEGS },
  squash: {
    body: [
      [1, 0, 9],
      [2, -1, 11],
      [3, -1, 11],
      [4, 0, 9],
    ],
    eyeRow: 2,
    eyeH: 1,
    legs: [
      [0, 2, 6, 8],
      [0, 2, 6, 8],
    ],
  },
  stretch: {
    body: [
      [-1, 2, 5],
      [0, 1, 7],
      [1, 1, 7],
      [2, 1, 7],
      [3, 1, 7],
      [4, 2, 5],
    ],
    eyeRow: 0,
    eyeH: 2,
    legs: [
      [3, 5],
      [2, 6],
    ],
  },
};

export interface AgentLook {
  facing: 1 | -1;
  leg: 0 | 1;
  eyesClosed: boolean;
  carry?: CarryBlock;
  pose?: Pose;
  /** Sobrancelhas franzidas (cutucado demais). */
  angry?: boolean;
}

/** Desenha o agente com o canto superior esquerdo em (x, y), em px CSS. */
export function drawAgent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  look: AgentLook,
  pal: Palette,
  p: number,
) {
  const h = p / 2;
  const s = SHAPES[look.pose ?? "normal"];

  if (look.carry) {
    const { w, h, color } = look.carry;
    const top = y - (look.pose === "stretch" ? p : 0);
    ctx.fillStyle = color;
    ctx.fillRect(x + (9 * p - w) / 2, top - CARRY_GAP - h, w, h);
  }

  ctx.fillStyle = pal.agent;
  for (const [row, col, w] of s.body) ctx.fillRect(x + col * p, y + row * p, w * p, p);

  ctx.fillStyle = pal.agentEye;
  const eyes = look.facing > 0 ? [3, 6] : [2, 5];
  const bottom = y + (s.eyeRow + s.eyeH - 1) * p;
  eyes.forEach((c, i) => {
    const ex = x + c * p;
    if (look.angry && !look.eyesClosed) {
      // Olho baixo de um pixel e sobrancelha em degrau, caindo para o centro
      ctx.fillRect(ex, bottom, p, p);
      const by = bottom - p;
      const outer = i === 0 ? ex - h : ex + h;
      const inner = i === 0 ? ex + h : ex - h;
      ctx.fillRect(outer, by, p, h);
      ctx.fillRect(inner, by + h, p, h);
    } else if (look.eyesClosed) ctx.fillRect(ex, bottom + h, p, h);
    else ctx.fillRect(ex, y + s.eyeRow * p, p, s.eyeH * p);
  });

  ctx.fillStyle = pal.agentLeg;
  for (const c of s.legs[look.leg]) ctx.fillRect(x + c * p, y + 5 * p, p, p);
}
