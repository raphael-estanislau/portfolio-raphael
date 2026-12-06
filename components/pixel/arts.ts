import { artColor, type Palette } from "./palette";
import { STAND_OFFSET, type BlockSpec } from "./sample";

/**
 * Artes pixel desenhadas em código: as prévias dos projetos que ainda não
 * têm vídeo, o avatar da ficha e a bandeira.
 *
 * Cada arte é uma grade de células com uma chave de cor (ver `artColor`):
 *   f texto · m apagado · l linha · c cartão · a destaque (laranja)
 *   k perna do agente · 1..4 rampa de dado (verde)
 * Célula vazia não vira bloco: só o desenho é montado pelos agentes, o fundo
 * é a moldura em CSS. Por isso as artes são esparsas (cerca de 100 a 160
 * blocos), o que mantém a obra em poucos segundos.
 */
export interface Art {
  cols: number;
  rows: number;
  cells: (string | null)[];
}

class Grid implements Art {
  cells: (string | null)[];
  constructor(
    public cols: number,
    public rows: number,
  ) {
    this.cells = Array(cols * rows).fill(null);
  }
  set(x: number, y: number, k: string) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return this;
    this.cells[y * this.cols + x] = k;
    return this;
  }
  rect(x: number, y: number, w: number, h: number, k: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, k);
    return this;
  }
  h(x: number, y: number, w: number, k: string) {
    return this.rect(x, y, w, 1, k);
  }
  v(x: number, y: number, h: number, k: string) {
    return this.rect(x, y, 1, h, k);
  }
  frame(x: number, y: number, w: number, h: number, k: string) {
    this.h(x, y, w, k).h(x, y + h - 1, w, k);
    return this.v(x, y + 1, h - 2, k).v(x + w - 1, y + 1, h - 2, k);
  }
  /** Barras verticais apoiadas em `base` (linha de baixo). */
  bars(x: number, base: number, heights: number[], keys: string[], gap = 0) {
    heights.forEach((hh, i) => this.v(x + i * (1 + gap), base - hh + 1, hh, keys[i % keys.length]));
    return this;
  }
}

function fromRows(rows: string[], map: Record<string, string>): Art {
  const g = new Grid(rows[0].length, rows.length);
  rows.forEach((row, y) =>
    Array.from(row).forEach((ch, x) => {
      if (map[ch]) g.set(x, y, map[ch]);
    }),
  );
  return g;
}

// ── Prévias 32x18 (16:9) ──────────────────────────────────────────────

/** Portal de BI: trilho lateral, busca e catálogo de painéis. */
function portal(): Art {
  const g = new Grid(32, 18);
  g.set(1, 2, "a").set(1, 5, "m").set(1, 8, "m").set(1, 11, "m").set(1, 14, "m");
  g.h(4, 1, 12, "l").set(29, 1, "m").set(30, 1, "m");
  const tiles: [number, number, number][] = [
    [4, 4, 0],
    [13, 4, 1],
    [22, 4, 2],
    [4, 11, 1],
    [13, 11, 2],
    [22, 11, 0],
  ];
  for (const [x, y, kind] of tiles) {
    g.h(x, y, 8, "l");
    if (kind === 0) g.bars(x + 1, y + 5, [2, 3, 1, 4, 3, 2], ["3", "4"]);
    else if (kind === 1) {
      [4, 3, 3, 2, 2, 1].forEach((yy, i) => g.set(x + 1 + i, y + yy + 1, "4"));
    } else g.rect(x + 1, y + 2, 3, 2, "f").h(x + 1, y + 5, 5, "2");
  }
  return g;
}

/** Copiloto: pergunta, resposta com fontes e um gráfico pequeno. */
function chat(): Art {
  const g = new Grid(32, 18);
  g.h(17, 2, 12, "l").h(20, 3, 9, "l");
  g.h(3, 6, 18, "m").h(3, 8, 13, "m");
  g.set(3, 10, "4").h(4, 10, 3, "l").set(9, 10, "4").h(10, 10, 4, "l").set(16, 10, "2").h(17, 10, 2, "l");
  g.bars(21, 14, [2, 3, 5, 4, 6, 3, 4, 2], ["3", "4"]);
  g.h(3, 16, 26, "l").set(4, 15, "a");
  return g;
}

/** Voz do Cliente: sentimento por linha, com "não classificado" à parte. */
function sentiment(): Art {
  const g = new Grid(32, 18);
  const rows: [number, number, number, number][] = [
    // positivo, neutro, negativo, não classificado
    [10, 4, 3, 3],
    [8, 5, 4, 3],
    [12, 3, 2, 3],
    [7, 4, 6, 3],
    [9, 6, 2, 3],
    [11, 2, 4, 3],
  ];
  rows.forEach(([p, n, ng, u], i) => {
    const y = 3 + i * 2;
    g.h(2, y, 3, "m");
    let x = 7;
    g.h(x, y, p, "4");
    x += p;
    g.h(x, y, n, "2");
    x += n;
    g.h(x, y, ng, "1");
    x += ng;
    g.h(x, y, u, "l");
  });
  return g;
}

/** CX Reports: os três PNGs (Abertos, Evolução, Produtividade). */
function reports(): Art {
  const g = new Grid(32, 18);
  [2, 12, 22].forEach((x, i) => {
    g.h(x, 2, 8, "m").h(x, 15, 8, "l");
    if (i === 0) g.rect(x + 1, 5, 3, 3, "4").h(x + 1, 10, 6, "m").h(x + 1, 12, 4, "l");
    else if (i === 1) [12, 11, 11, 9, 8, 7, 7, 5].forEach((y, k) => g.set(x + k, y, "4"));
    else g.bars(x + 1, 13, [3, 5, 2, 6, 4, 5], ["3", "4"]);
  });
  return g;
}

/** Orquestração: um coordena, dois executam e revisam, relatórios embaixo. */
function agents(): Art {
  const g = new Grid(32, 18);
  g.frame(12, 1, 8, 4, "l").rect(14, 2, 4, 2, "a");
  g.v(16, 5, 2, "l").h(6, 7, 21, "l").v(6, 8, 2, "l").v(26, 8, 2, "l");
  g.frame(2, 10, 9, 4, "m").rect(5, 11, 3, 2, "a");
  g.frame(21, 10, 10, 4, "m").rect(24, 11, 3, 2, "a");
  g.h(3, 16, 6, "l").h(22, 16, 8, "l");
  return g;
}

/** Operação omnichannel: origem, validação, tabelas e a janela de meses. */
function pipeline(): Art {
  const g = new Grid(32, 18);
  g.frame(1, 6, 5, 5, "m");
  g.h(6, 8, 3, "l");
  g.frame(9, 5, 6, 7, "a");
  g.set(10, 8, "f").set(11, 9, "f").set(12, 8, "f").set(13, 7, "f");
  g.h(15, 8, 3, "l");
  [
    [18, 5],
    [21, 5],
    [24, 5],
    [18, 9],
    [21, 9],
    [24, 9],
  ].forEach(([x, y], i) => g.rect(x, y, 2, 2, i % 2 ? "3" : "4"));
  g.h(27, 8, 2, "l").rect(29, 6, 2, 5, "m");
  g.h(1, 15, 14, "2").h(16, 15, 14, "4");
  return g;
}

/** Inteligência de mercado: série própria, série de referência, social. */
function market(): Art {
  const g = new Grid(32, 18);
  g.h(2, 15, 28, "l");
  const a = [12, 11, 12, 10, 9, 10, 8, 7, 8, 6, 6, 5, 4, 4];
  const b = [13, 13, 12, 12, 12, 11, 11, 11, 10, 10, 10, 9, 9, 9];
  a.forEach((y, i) => g.set(3 + i * 2, y, "4").set(4 + i * 2, y, "3"));
  b.forEach((y, i) => g.set(3 + i * 2, y, "m"));
  g.rect(22, 1, 3, 2, "l").set(23, 3, "l").rect(26, 2, 3, 2, "2").set(26, 4, "2");
  return g;
}

export const PREVIEW_ARTS = {
  portal,
  chat,
  sentiment,
  reports,
  agents,
  pipeline,
  market,
} as const;

export type PreviewArt = keyof typeof PREVIEW_ARTS;

const cache = new Map<string, Art>();
export function getArt(name: PreviewArt | "avatar" | "flag"): Art {
  const hit = cache.get(name);
  if (hit) return hit;
  const art = name === "avatar" ? avatar() : name === "flag" ? flag() : PREVIEW_ARTS[name]();
  cache.set(name, art);
  return art;
}

// ── Ficha ─────────────────────────────────────────────────────────────

/** Avatar: as iniciais RE em pixel, com um traço de destaque. */
function avatar(): Art {
  return fromRows(
    [
      "..............",
      "..............",
      ".RRRR..EEEEE..",
      ".R...R.E......",
      ".R...R.E......",
      ".RRRR..EEEE...",
      ".R.R...E......",
      ".R..R..E......",
      ".R...R.EEEEE..",
      "..............",
      ".aaaaaaaaaaaa.",
      "..............",
    ],
    { R: "f", E: "f", a: "a" },
  );
}

/** Bandeira do Brasil, 13x9. Cores literais da bandeira. */
function flag(): Art {
  return fromRows(
    [
      "GGGGGGGGGGGGG",
      "GGGGGGYGGGGGG",
      "GGGGYYYYYGGGG",
      "GGYYYBBBYYYGG",
      "GYYYBBBBBYYYG",
      "GGYYYBBBYYYGG",
      "GGGGYYYYYGGGG",
      "GGGGGGYGGGGGG",
      "GGGGGGGGGGGGG",
    ],
    { G: "#009C3B", Y: "#FFDF00", B: "#002776" },
  );
}

// ── Desenho e blocos ──────────────────────────────────────────────────

/** Desenha a arte cobrindo o canvas inteiro, em px CSS. */
export function drawArt(canvas: HTMLCanvasElement, art: Art, pal: Palette) {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const d = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cw = (r.width / art.cols) * d;
  const ch = (r.height / art.rows) * d;
  for (let y = 0; y < art.rows; y++) {
    for (let x = 0; x < art.cols; x++) {
      const k = art.cells[y * art.cols + x];
      if (!k) continue;
      ctx.fillStyle = artColor(pal, k);
      const x0 = Math.round(x * cw);
      const y0 = Math.round(y * ch);
      ctx.fillRect(x0, y0, Math.round((x + 1) * cw) - x0, Math.round((y + 1) * ch) - y0);
    }
  }
}

/** Um bloco por célula pintada, na mesma geometria de `drawArt`. */
export function artSpecs(el: HTMLElement, art: Art, pal: Palette): BlockSpec[] {
  const r = el.getBoundingClientRect();
  const cw = r.width / art.cols;
  const ch = r.height / art.rows;
  const out: BlockSpec[] = [];
  for (let y = 0; y < art.rows; y++) {
    for (let x = 0; x < art.cols; x++) {
      const k = art.cells[y * art.cols + x];
      if (!k) continue;
      out.push({
        x: x * cw,
        y: y * ch,
        w: cw,
        h: ch,
        color: artColor(pal, k),
        gx: x * cw + cw / 2,
        gy: r.height + STAND_OFFSET,
        group: x,
      });
    }
  }
  return out;
}
