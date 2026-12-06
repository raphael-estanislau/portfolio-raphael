/**
 * Cores do canvas lidas das variáveis CSS de `app/globals.css`.
 * Agentes e destaque usam o laranja (`--agent`, `--accent`); a rampa
 * `block` é verde e serve só para dado (grafo, gráficos, métricas).
 */
export interface Palette {
  fg: string;
  muted: string;
  card: string;
  line: string;
  accent: string;
  agent: string;
  agentLeg: string;
  agentEye: string;
  /** Rampa de blocos, do mais apagado (0) ao mais aceso (4). */
  block: [string, string, string, string, string];
}

const FALLBACK: Palette = {
  fg: "#ECEEE6",
  muted: "#9A9F92",
  card: "#1A1C18",
  line: "#3E4238",
  accent: "#D97757",
  agent: "#D97757",
  agentLeg: "#F2C2AE",
  agentEye: "#0C0D0B",
  block: ["#161A15", "#0E4429", "#006D32", "#26A641", "#39D353"],
};

/** Cor de uma chave de arte pixel (ver `arts.ts`). */
export function artColor(pal: Palette, key: string): string {
  switch (key) {
    case "f": return pal.fg;
    case "m": return pal.muted;
    case "l": return pal.line;
    case "c": return pal.card;
    case "a": return pal.accent;
    case "k": return pal.agentLeg;
    case "1": return pal.block[1];
    case "2": return pal.block[2];
    case "3": return pal.block[3];
    case "4": return pal.block[4];
    default: return key.startsWith("#") ? key : pal.muted;
  }
}

export function readPalette(): Palette {
  if (typeof window === "undefined") return FALLBACK;
  const s = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) =>
    s.getPropertyValue(name).trim() || fallback;
  return {
    fg: v("--fg", FALLBACK.fg),
    muted: v("--muted", FALLBACK.muted),
    card: v("--card", FALLBACK.card),
    line: v("--line-strong", FALLBACK.line),
    accent: v("--accent", FALLBACK.accent),
    agent: v("--agent", FALLBACK.agent),
    agentLeg: v("--agent-leg", FALLBACK.agentLeg),
    agentEye: v("--agent-eye", FALLBACK.agentEye),
    block: [
      v("--block-0", FALLBACK.block[0]),
      v("--block-1", FALLBACK.block[1]),
      v("--block-2", FALLBACK.block[2]),
      v("--block-3", FALLBACK.block[3]),
      v("--block-4", FALLBACK.block[4]),
    ],
  };
}
