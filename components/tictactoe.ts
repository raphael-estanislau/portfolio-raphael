/**
 * Jogo da velha do terminal. Você é X, o agente é O.
 *
 * O agente não é perfeito de propósito: ganha quando pode, bloqueia quando
 * precisa e, fora isso, joga centro, canto ou o que sobrar. Dá para vencer
 * com um garfo, o que é o segredo "Venceu o agente".
 */
export type Mark = "X" | "O";
export type Board = (Mark | null)[];

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function emptyBoard(): Board {
  return Array(9).fill(null);
}

export function winner(b: Board): Mark | "draw" | null {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(Boolean) ? "draw" : null;
}

function finishing(b: Board, m: Mark): number | null {
  for (const line of LINES) {
    const marks = line.map((i) => b[i]);
    if (marks.filter((x) => x === m).length === 2 && marks.includes(null))
      return line[marks.indexOf(null)];
  }
  return null;
}

export function agentMove(b: Board): number {
  const win = finishing(b, "O");
  if (win !== null) return win;
  const block = finishing(b, "X");
  if (block !== null) return block;
  if (!b[4]) return 4;
  const free = (list: number[]) => list.filter((i) => !b[i]);
  const corners = free([0, 2, 6, 8]);
  const pool = corners.length ? corners : free([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  return pool[Math.floor(Math.random() * pool.length)];
}

export function render(b: Board): string[] {
  const c = (i: number) => b[i] ?? String(i + 1);
  const row = (r: number) => ` ${c(r * 3)} │ ${c(r * 3 + 1)} │ ${c(r * 3 + 2)}`;
  return [row(0), "───┼───┼───", row(1), "───┼───┼───", row(2)];
}
