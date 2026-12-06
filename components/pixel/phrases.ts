import type { Lang } from "@/lib/content";

/** Falas curtas dos agentes. Caixa alta porque a fonte é toda em caixa alta. */
export const PHRASES = {
  start: {
    pt: ["BORA", "UM BLOCO POR VEZ", "MÃOS À OBRA"],
    en: ["LET'S GO", "ONE BLOCK AT A TIME", "TO WORK"],
  },
  done: {
    pt: ["PRONTO", "FICOU BOM", "ENTREGUE"],
    en: ["DONE", "LOOKS GOOD", "SHIPPED"],
  },
  follow: {
    pt: ["OI", "TÔ AQUI", "ACHEI VOCÊ", "PRECISA DE ALGO?", "O QUE TEM AÍ?"],
    en: ["HI", "HERE", "FOUND YOU", "NEED SOMETHING?", "WHAT'S THERE?"],
  },
  idle: {
    pt: ["...", "CADÊ OS DADOS?", "RODANDO EVAL", "CONFERINDO A FONTE"],
    en: ["...", "WHERE'S THE DATA?", "RUNNING EVALS", "CHECKING THE SOURCE"],
  },
  poke: {
    pt: ["OI!", "TÔ DE OLHO", "CUIDADO AÍ"],
    en: ["HEY!", "WATCHING", "CAREFUL"],
  },
  wake: {
    pt: ["!", "HÃ?", "TÔ ACORDADO"],
    en: ["!", "HUH?", "I'M UP"],
  },
  // Clique num agente
  cutucado: {
    pt: [
      "EI!",
      "TÔ TRABALHANDO",
      "ISSO FAZ CÓCEGAS",
      "OPA",
      "QUE FOI?",
      "AI",
      "DEIXA EU TRABALHAR",
      "OI, HUMANO",
      "CALMA AÍ",
      "NÃO APERTA",
    ],
    en: [
      "HEY!",
      "I'M WORKING",
      "THAT TICKLES",
      "WHOA",
      "WHAT?",
      "OUCH",
      "LET ME WORK",
      "HI, HUMAN",
      "EASY THERE",
      "DON'T PRESS ME",
    ],
  },
  bravo: {
    pt: ["PARA", "DE NOVO?", "SÉRIO MESMO?", "CHEGA", "VOU EMBORA, HEIN"],
    en: ["STOP", "AGAIN?", "REALLY?", "ENOUGH", "I'LL LEAVE, OK?"],
  },
  volta: {
    pt: ["VOLTEI", "JÁ PASSOU", "SENTIU SAUDADE?"],
    en: ["I'M BACK", "OK, I'M OVER IT", "MISSED ME?"],
  },
  pokeMax: {
    pt: ["TÁ BOM, TÁ BOM", "ACHOU UM SEGREDO", "PAROU DE CUTUCAR?"],
    en: ["OK, OK", "YOU FOUND A SECRET", "DONE POKING?"],
  },
  // Jogo da velha
  tttMove: {
    pt: ["HMM", "SÉRIO?", "TÔ VENDO", "INTERESSANTE"],
    en: ["HMM", "REALLY?", "I SEE IT", "INTERESTING"],
  },
  tttWin: {
    pt: ["GG", "FÁCIL", "EU AVISEI", "TREINA E VOLTA"],
    en: ["GG", "EASY", "TOLD YOU", "PRACTICE AND COME BACK"],
  },
  tttDraw: {
    pt: ["EMPATE. POR ENQUANTO", "NINGUÉM GANHA HOJE"],
    en: ["DRAW. FOR NOW", "NOBODY WINS TODAY"],
  },
  tttLose: {
    pt: ["SORTE", "QUERO REVANCHE", "FOI BUG"],
    en: ["LUCKY", "REMATCH", "THAT WAS A BUG"],
  },
  // Easter egg do agente do chão: derruba o hero e a equipe remonta
  oops: { pt: ["OPS"], en: ["OOPS"] },
  building: { pt: ["MONTANDO"], en: ["BUILDING"] },
  shipped: { pt: ["NO AR ✓"], en: ["SHIPPED ✓"] },
  secret: {
    pt: ["ACHOU UM", "SEGREDO!", "OPA"],
    en: ["FOUND ONE", "SECRET!", "OH"],
  },
} satisfies Record<string, Record<Lang, string[]>>;

export type PhraseKey = keyof typeof PHRASES;

/** Sorteia uma fala do grupo. `avoid` evita repetir a última dita. */
export function pick(key: PhraseKey, lang: Lang, avoid?: string): string {
  const list = PHRASES[key][lang];
  let s = list[Math.floor(Math.random() * list.length)];
  for (let i = 0; i < 4 && s === avoid && list.length > 1; i++)
    s = list[Math.floor(Math.random() * list.length)];
  return s;
}
