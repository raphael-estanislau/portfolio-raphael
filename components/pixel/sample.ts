/**
 * Transforma elementos do DOM em listas de blocos para a equipe montar.
 *
 * Todas as coordenadas são em px CSS, relativas ao canto superior esquerdo do
 * `getBoundingClientRect()` do elemento alvo no momento da amostragem.
 */
export interface BlockSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Cor final do bloco depois de assentado. */
  color: string;
  /** Posição de montagem (centro da cabeça), relativa ao alvo. */
  gx: number;
  gy: number;
  /** Parte a que o bloco pertence (letra, coluna). A equipe é dividida por partes. */
  group: number;
}

/** Distância entre a base da parte e o topo do agente que a monta. */
export const STAND_OFFSET = 2;
/** Superamostragem do canvas offscreen, para achar a grade da fonte com folga. */
const OVERSAMPLE = 3;

interface CharBox {
  ch: string;
  rect: DOMRect;
  font: { style: string; weight: string; size: number; family: string };
  color: string;
}

function collectChars(el: HTMLElement): CharBox[] {
  const out: CharBox[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.textContent ?? "";
    const parent = node.parentElement;
    if (!parent || !text.trim()) continue;
    const cs = getComputedStyle(parent);
    const upper = cs.textTransform === "uppercase";
    const font = {
      style: cs.fontStyle,
      weight: cs.fontWeight,
      size: parseFloat(cs.fontSize) || 16,
      family: cs.fontFamily,
    };
    for (let i = 0; i < text.length; i++) {
      const raw = text[i];
      if (/\s/.test(raw)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0] ?? range.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) continue;
      out.push({ ch: upper ? raw.toUpperCase() : raw, rect, font, color: cs.color });
    }
  }
  return out;
}

interface Rendered {
  box: CharBox;
  data: Uint8ClampedArray;
  w: number;
  h: number;
  pad: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Renderiza cada caractere com a fonte real num canvas offscreen e amostra a
 * tinta numa grade do tamanho do "pixel" da fonte. Para uma fonte pixel como a
 * Silkscreen, cada pixel do glifo vira exatamente um bloco.
 */
export async function sampleText(el: HTMLElement, signal?: AbortSignal): Promise<BlockSpec[]> {
  if (typeof document === "undefined" || signal?.aborted || !el.isConnected) return [];
  const chars = collectChars(el);
  if (!chars.length) return [];

  if (document.fonts) {
    const f = chars[0].font;
    try {
      await document.fonts.load(`${f.style} ${f.weight} ${f.size}px ${f.family}`, "A");
    } catch {
      /* segue com o que estiver carregado */
    }
    if (signal?.aborted || !el.isConnected) return [];
    await document.fonts.ready;
  }
  if (signal?.aborted || !el.isConnected) return [];

  const base = el.getBoundingClientRect();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  // 1ª passada: renderiza e mede as sequências horizontais de tinta
  const rendered: Rendered[] = [];
  const runs = new Map<string, Map<number, number>>();
  for (const box of chars) {
    const R = OVERSAMPLE;
    const { style, weight, size, family } = box.font;
    const pad = Math.ceil(size * 0.25);
    const w = Math.ceil((box.rect.width + pad * 2) * R);
    const h = Math.ceil((box.rect.height + pad * 2) * R);
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    ctx.font = `${style} ${weight} ${size * R}px ${family}`;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#000";
    const m = ctx.measureText(box.ch);
    const asc = (m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent) / R;
    const desc = (m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent) / R;
    // Mesma conta que o navegador faz para centralizar a área de conteúdo
    const baseline = (box.rect.height - (asc + desc)) / 2 + asc;
    ctx.fillText(box.ch, pad * R, (baseline + pad) * R);
    const data = ctx.getImageData(0, 0, w, h).data;

    let minX = w, minY = h, maxX = -1, maxY = -1;
    const key = String(size);
    const hist = runs.get(key) ?? new Map<number, number>();
    runs.set(key, hist);
    for (let y = 0; y < h; y++) {
      let run = 0;
      for (let x = 0; x <= w; x++) {
        const ink = x < w && data[(y * w + x) * 4 + 3] > 127;
        if (ink) {
          run++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        } else if (run) {
          if (run >= 2) hist.set(run, (hist.get(run) ?? 0) + 1);
          run = 0;
        }
      }
    }
    if (maxX < 0) continue;
    rendered.push({ box, data, w, h, pad, minX, minY, maxX, maxY });
  }

  // O tamanho do pixel da fonte é a sequência mais frequente (as hastes de 1 px)
  const cellBySize = new Map<string, number>();
  runs.forEach((hist, key) => {
    const size = Number(key);
    let best = 0, bestCount = 0;
    hist.forEach((count, len) => {
      if (count > bestCount) {
        best = len;
        bestCount = count;
      }
    });
    let cell = best / OVERSAMPLE;
    if (!(cell >= size / 12 && cell <= size / 3)) cell = size / 8;
    cellBySize.set(key, cell);
  });

  // 2ª passada: amostra o centro de cada célula da grade
  const blocks: BlockSpec[] = [];
  rendered.forEach((r, group) => {
    const R = OVERSAMPLE;
    const cell = cellBySize.get(String(r.box.font.size)) ?? r.box.font.size / 8;
    const step = cell * R;
    const ox = r.box.rect.left - base.left - r.pad;
    const oy = r.box.rect.top - base.top - r.pad;
    const ground = r.box.rect.bottom - base.top + STAND_OFFSET;
    for (let gy = r.minY; gy <= r.maxY; gy += step) {
      for (let gx = r.minX; gx <= r.maxX; gx += step) {
        const cx = Math.min(r.w - 1, Math.round(gx + step / 2));
        const cy = Math.min(r.h - 1, Math.round(gy + step / 2));
        if (r.data[(cy * r.w + cx) * 4 + 3] <= 127) continue;
        const x = ox + gx / R;
        blocks.push({
          x,
          y: oy + gy / R,
          w: cell,
          h: cell,
          color: r.box.color,
          gx: x + cell / 2,
          gy: ground,
          group,
        });
      }
    }
  });
  return blocks;
}

/** Preenche a caixa do elemento com blocos de `size` px (cartões, botões). */
export function sampleBox(el: HTMLElement, size = 8, color?: string): BlockSpec[] {
  const r = el.getBoundingClientRect();
  const bg = getComputedStyle(el).backgroundColor;
  const transparent = !bg || bg === "transparent" || bg === "rgba(0, 0, 0, 0)";
  const fill = color ?? (transparent ? "#1A1C18" : bg);
  const cols = Math.max(1, Math.round(r.width / size));
  const rows = Math.max(1, Math.round(r.height / size));
  const cw = r.width / cols;
  const ch = r.height / rows;
  const blocks: BlockSpec[] = [];
  for (let c = 0; c < cols; c++) {
    for (let row = 0; row < rows; row++) {
      blocks.push({
        x: c * cw,
        y: row * ch,
        w: cw,
        h: ch,
        color: fill,
        gx: c * cw + cw / 2,
        gy: r.height + STAND_OFFSET,
        group: c,
      });
    }
  }
  return blocks;
}

/**
 * Reduz uma imagem (ou canvas/vídeo) a blocos de `size` px com a cor média.
 * Imagens de outra origem sem CORS sujam o canvas: aí cai para caixa lisa.
 */
export function sampleImage(
  el: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement,
  size = 8,
): BlockSpec[] {
  const r = el.getBoundingClientRect();
  const cols = Math.max(1, Math.round(r.width / size));
  const rows = Math.max(1, Math.round(r.height / size));
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return sampleBox(el, size);
  try {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(el, 0, 0, cols, rows);
    const data = ctx.getImageData(0, 0, cols, rows).data;
    const cw = r.width / cols;
    const chh = r.height / rows;
    const blocks: BlockSpec[] = [];
    for (let c = 0; c < cols; c++) {
      for (let row = 0; row < rows; row++) {
        const i = (row * cols + c) * 4;
        if (data[i + 3] < 16) continue;
        blocks.push({
          x: c * cw,
          y: row * chh,
          w: cw,
          h: chh,
          color: `rgb(${data[i]},${data[i + 1]},${data[i + 2]})`,
          gx: c * cw + cw / 2,
          gy: r.height + STAND_OFFSET,
          group: c,
        });
      }
    }
    return blocks;
  } catch {
    return sampleBox(el, size);
  }
}
