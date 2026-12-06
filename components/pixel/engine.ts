import type { Lang } from "@/lib/content";
import { readPalette, type Palette } from "./palette";
import { CARRY_GAP, drawAgent, spriteSize, type CarryBlock, type Pose } from "./sprite";
import { pick } from "./phrases";
import { sampleBox, sampleImage, sampleText, type BlockSpec } from "./sample";

/**
 * Motor dos agentes.
 *
 * Um único canvas fixo do tamanho da viewport desenha tudo: agentes, blocos
 * em voo e blocos já assentados. O mundo é em coordenadas do documento; o
 * desenho subtrai o scroll. Assim um agente pode sair do hero e ir montar a
 * próxima seção sem trocar de canvas.
 *
 * Custo: o laço só roda em rAF enquanto algo se mexe. Parado, cai para um
 * tique lento (sem desenhar). Aba oculta pausa tudo. Só o que está na
 * viewport é desenhado e só a área suja do quadro anterior é limpa.
 */

// held: pendurado no ponteiro; fall: caindo depois de solto; flee: fugiu da tela;
// crew: equipe do OOPS; intro: agente da abertura do hero
type Mode = "enter" | "build" | "free" | "exit" | "floor" | "held" | "fall" | "flee" | "crew" | "intro";

/**
 * O que o agente do chão derruba no OOPS: a área (`root`) e as partes, na
 * ordem em que a equipe remonta. Cada parte é uma lista de peças; peças com a
 * classe `glyph` reaparecem uma a uma, com o `settle`.
 */
export interface OopsTarget {
  root: HTMLElement;
  parts: HTMLElement[][];
  onProgress?: (percent: number | null) => void;
}

/** Bloco do hero. Coordenadas relativas ao canto do `root`. */
interface OBlock {
  hx: number;
  hy: number;
  w: number;
  h: number;
  color: string;
  piece: number;
  group: number;
  // solto (física)
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  rest: boolean;
  /** 0 solto, 1 voltando para casa, 2 no lugar */
  state: 0 | 1 | 2;
  landingDelay: number;
  t: number;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  rot0: number;
}

interface OPiece {
  el: HTMLElement;
  glyph: boolean;
  intro: boolean;
  opacity: string;
  pointerEvents: string;
  total: number;
  placed: number;
  shown: boolean;
}

interface OopsTrip {
  blocks: OBlock[];
  start: number;
  end: number;
  pickup: OBlock;
  dropX: number;
  dropY: number;
}

interface HeroAssembly {
  root: HTMLElement;
  left: number;
  top: number;
  blocks: OBlock[];
  pieces: OPiece[];
  placed: number;
  dots: { x: number; y: number; age: number }[];
  dotT: number;
}

interface IntroRun {
  start: number;
  end: number;
  groups: { x: number; y: number; blocks: OBlock[] }[];
  next: number;
  agent?: Agent;
}

interface HeroIntro extends HeroAssembly {
  startAt: number;
  runs: IntroRun[];
  finish: (completed: boolean) => void;
}

interface Oops extends HeroAssembly {
  floor: Agent;
  t0: number;
  phase: "boom" | "build" | "complete" | "ship" | "exit";
  crew: Agent[];
  lanes: OopsTrip[][];
  heads: number[];
  pct: number;
  onProgress: OopsTarget["onProgress"];
  phaseAt: number;
}

interface Balloon {
  text: string;
  age: number;
  life: number;
  width: number;
  /** Fonte com que `width` foi medido (muda com o dpr). */
  font: string;
}

interface PBlock extends BlockSpec {
  state: 0 | 1 | 2; // 0 esperando, 1 voando, 2 assentado
  t: number;
  dur: number;
  fx: number;
  fy: number;
  /** Letra desmontada: onde o bloco caiu (relativo à obra) e quanto demorou. */
  lx?: number;
  ly?: number;
  drop?: number;
}

/** Superfície onde um agente solto pode cair (coordenadas do documento). */
interface Surface {
  x0: number;
  x1: number;
  y: number;
}

interface Job {
  el: HTMLElement;
  blocks: PBlock[];
  flying: PBlock[];
  placed: number;
  left: number;
  top: number;
  done: boolean;
  lingerUntil: number;
  saidStart: boolean;
  deadline: number;
  crew: Agent[];
  onDone: (completed: boolean) => void;
  /** Remontagem de letra: os blocos começam esparramados no chão. */
  loose?: boolean;
  t0: number;
  /** Obra com prazo: ritmo próprio (ver `BuildOptions.budget`). */
  enterSpeed?: number;
  buildSpeed?: number;
  toss?: number;
  hero?: boolean;
}

interface Agent {
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: 1 | -1;
  leg: 0 | 1;
  legT: number;
  moving: boolean;
  blinkIn: number;
  blinking: number;
  mode: Mode;
  job: Job | null;
  queue: PBlock[];
  cooldown: number;
  balloon: Balloon | null;
  // livre
  slot: number;
  following: boolean;
  nextIdleAt: number;
  arriveSay: string | null;
  offscreenSince: number;
  // chão
  floorEl: HTMLElement | null;
  asleep: boolean;
  zToggle: boolean;
  nextZAt: number;
  pauseUntil: number;
  pokeAt: number;
  // cliques recebidos (segredo dos 5 cliques)
  clicks: number;
  clickAt: number;
  lastSaid: string;
  // pulo e humor
  jumpT: number;
  squashT: number;
  angryUntil: number;
  // arraste e queda
  vx: number;
  vy: number;
  swing: number;
  swingV: number;
  fallStart: number;
  /** Agente de chão voltando a pé para a barra. */
  returning: boolean;
  // fuga
  away: boolean;
  fleeSide: -1 | 1;
  returnAt: number;
  backSay: string | null;
  /** Agente do chão com OOPS: diz o que derrubar quando clicado. */
  oopsTarget: (() => OopsTarget | null) | null;
}

export interface BuildOptions {
  /** Como transformar o elemento em blocos. Padrão: "text". */
  kind?: "text" | "box" | "image";
  /** Blocos já calculados (arte pixel, grafo). Tem precedência sobre `kind`. */
  specs?: (el: HTMLElement) => BlockSpec[];
  /** Tamanho da equipe. Padrão: 6 no desktop, 4 no celular. */
  crew?: number;
  /** Tamanho do bloco para "box" e "image" (px). */
  blockSize?: number;
  /** Cor dos blocos para "box". */
  color?: string;
  /**
   * Prazo da obra em segundos. A equipe anda e trabalha mais rápido para caber
   * nele e, se mesmo assim não der, o que faltar assenta de uma vez no prazo.
   */
  budget?: number;
}

export interface EngineOptions {
  lang: Lang;
  mobile: boolean;
}

// Ajustes de ritmo. A montagem precisa dar para acompanhar com os olhos.
const ENTER_SPEED = 240;
const BUILD_SPEED = 150;
const FOLLOW_SPEED = 85;
const FLOOR_SPEED = 30;
const SLEEP_AFTER = 9;
/** Companheiros livres cochilam depois disso sem ninguém mexer. */
const FREE_SLEEP_AFTER = 30;
const FOLLOW_DWELL = 0.7;
const JOB_TIMEOUT = 30;
/** Obras com prazo: velocidades e intervalo mínimo entre blocos. */
const RUSH_ENTER_SPEED = 720;
const RUSH_BUILD_SPEED = 320;
const RUSH_MIN_TOSS = 0.02;
/** Reserva do prazo para o último bloco voar e assentar (s). */
const RUSH_LAND = 0.45;
const HERO_MOBILE_CREW = 6;
const HERO_DESKTOP_CREW = 8;
const HERO_EXTRA_CREW = 2;
const HERO_ENTER_SPEED = 2480;
const HERO_BUILD_SPEED = 960;
const HERO_TOSS = 0.022;
const HERO_TOSS_BATCH = 6;
/** Teto de agentes vivos na página inteira. */
const CAP_DESKTOP = 14;
const CAP_MOBILE = 8;
/** Cliques seguidos num agente para disparar o segredo. */
const POKE_CLICKS = 5;
/** A partir de quantos cliques seguidos ele fica bravo. */
const ANGRY_CLICKS = 3;
/** Janela para cliques contarem como "seguidos" (s). */
const CLICK_WINDOW = 1.5;
const JUMP_DUR = 0.46;
const JUMP_H = 14;
const FLEE_SPEED = 320;
const GRAVITY = 1500;
/** Toque: segurar este tempo antes de o arraste começar (ms). */
const HOLD_MS = 250;
/** Folga em volta do sprite para o clique pegar (px). */
const HIT_PAD = 6;
/** Pendurado: distância entre a mão e o topo da cabeça esticada. */
const HANG_GAP = 2;
/** Cliques nesses elementos são deles: o motor não se mete. */
const INTERACTIVE =
  "a,button,input,textarea,select,label,summary,[role=button],[role=link],[contenteditable=true]";

// OOPS: linha do tempo (s desde o clique)
const OOPS_CREW_AT = 0.6;
const OOPS_BUILD_AT = 1.08;
const OOPS_BUILD_DUR = 3.12;
const OOPS_BUILD_DUR_MOBILE = 2.9;
const OOPS_PROGRESS_HOLD = 0.24;
const OOPS_SHIP_HOLD = 0.55;
const OOPS_EXIT_DUR = 0.6;
const OOPS_PICKUP_END = 0.27;
const OOPS_DROP_AT = 0.64;
const OOPS_LAND_DUR = 0.2;
const OOPS_GRAVITY = 900;
const OOPS_FLY = 1050;
const DOT_LIFE = 0.35;
const INTRO_ENTER = 0.18;
const INTRO_LAND = 0.12;
/** Grade mínima dos blocos de texto (px) e dos blocos do botão. */
const OOPS_GRID = 4;
const OOPS_GRID_MOBILE = 6;
const OOPS_BOX = 8;
const OOPS_BOX_MOBILE = 12;
/** Teto de blocos: passou, a grade engrossa. */
const OOPS_CAP = 2200;
const OOPS_CAP_MOBILE = 700;

// Onde cada companheiro para em volta do cursor: abaixo dele, nunca em cima
const FOLLOW_SLOTS = [
  { x: -9, y: 18 },
  { x: 10, y: 22 },
  { x: 0, y: 36 },
  { x: -18, y: 34 },
];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const now = () => performance.now() / 1000;

export class PixelEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private pal: Palette;
  private font = "monospace";
  private lang: Lang;
  private mobile: boolean;
  private sprite = spriteSize(Infinity);
  private dpr = 1;
  private vw = 0;
  private vh = 0;
  private sx = 0;
  private sy = 0;

  private agents: Agent[] = [];
  private jobs: Job[] = [];
  private heroLoading: {
    agent: Agent;
    floor: HTMLElement;
    start: number;
    duration: number;
    pct: number;
    onProgress: (percent: number) => void;
  } | null = null;
  private heroIntro: HeroIntro | null = null;

  private pointer = { x: 0, y: 0, cx: 0, cy: 0, has: false, movedAt: 0 };
  /** Agente sendo pressionado (clique, toque ou arraste em andamento). */
  private press: {
    a: Agent;
    id: number;
    touch: boolean;
    x0: number;
    y0: number;
    dragging: boolean;
    timer: number;
  } | null = null;
  /** Soltura do arraste, para reconhecer o clique gerado pelo mesmo gesto. */
  private dragClick: { id: number; x: number; y: number; until: number } | null = null;
  /** Até quando (ms) um clique não conta como clique em letra. */
  private letterBlock = 0;
  private hoverAt = 0;
  private cursor = "";
  private surfaces: Surface[] = [];
  private surfacesAt = 0;
  private inkCache = new Map<string, number>();
  /** Fonte do balão: tamanho em múltiplos do pixel da Silkscreen. */
  private bf = { font: "", size: 8, u: 1, capH: 5 };
  private lastInput = now();
  private lastScroll = 0;

  private raf = 0;
  private timer = 0;
  private last = 0;
  private alive = false;
  private dirtyView = true;
  private wasBusy = false;
  private buildSeq = 0;
  private prevDirty: [number, number, number, number] | null = null;
  private cleanup: (() => void)[] = [];

  /** OOPS em andamento (o hero no chão, a equipe remontando). */
  private oops: Oops | null = null;
  /** Agente do chão que disparou o OOPS (da amostragem até a equipe sair). */
  private oopsFloor: Agent | null = null;
  private oopsRoot: HTMLElement | null = null;
  private oopsSampling: AbortController | null = null;

  /** Chamado quando alguém clica 5 vezes seguidas no mesmo agente. */
  onPoke: (() => void) | null = null;
  /** Chamado quando o agente do chão derruba o hero (OOPS). */
  onOops: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d indisponível");
    this.ctx = ctx;
    this.lang = opts.lang;
    this.mobile = opts.mobile;
    this.pal = readPalette();
  }

  // ── ciclo de vida ────────────────────────────────────────────────

  start() {
    if (this.alive) return;
    this.alive = true;
    this.font = getComputedStyle(document.body).fontFamily || "monospace";
    this.resize();

    const on = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
      target: Window | Document = window,
      capture = false,
    ) => {
      target.addEventListener(type, fn as EventListener, { passive: true, capture });
      this.cleanup.push(() => target.removeEventListener(type, fn as EventListener, capture));
    };

    on("pointermove", (e) => this.onMove(e));
    on("pointerdown", (e) => this.onDown(e), window, true);
    on("pointerup", (e) => this.onUp(e, false));
    on("pointercancel", (e) => this.onUp(e, true));
    on("click", (e) => this.onClick(e));
    on("keydown", () => this.touchInput());
    on("focusin", (e) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      const piece = this.oops?.pieces.find((pc) => !pc.shown && pc.el.contains(target));
      if (piece) this.showPiece(piece, false);
    });

    // Estes precisam cancelar o padrão, então não são passivos
    const active = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
      capture = false,
    ) => {
      const opts = { passive: false, capture };
      window.addEventListener(type, fn as EventListener, opts);
      this.cleanup.push(() => window.removeEventListener(type, fn as EventListener, opts));
    };
    // Arrastando com o dedo: a página não rola
    active("touchmove", (e) => {
      if (!this.press?.dragging) return;
      e.preventDefault();
      const t = e.touches[0];
      if (t) this.setPointer(t.clientX, t.clientY);
    });
    // Segurando um agente: nem seleção de texto nem menu de toque longo
    active("selectstart", (e) => {
      if (this.press) e.preventDefault();
    });
    active("contextmenu", (e) => {
      if (this.press) e.preventDefault();
    });
    // O click que fecha um arraste não pode acionar nada embaixo
    active(
      "click",
      (e) => {
        const drag = this.dragClick;
        if (!drag || e.detail === 0 || performance.now() > drag.until) return;
        const samePointer = "pointerId" in e
          ? e.pointerId === drag.id
          : Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 2;
        if (!samePointer) return;
        this.dragClick = null;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );

    on("scroll", () => {
      this.lastScroll = now();
      this.touchInput();
      this.dirtyView = true;
      this.wake();
    });
    on("resize", () => {
      const prevW = this.vw;
      this.resize();
      // Mudou a largura, as letras refluem: termina o que estava em obra.
      // Só a altura (barra de URL do celular ao rolar) não interrompe nada.
      if (this.vw !== prevW) {
        for (const job of this.jobs) if (!job.done) this.finishJob(job, true);
        this.heroIntro?.finish(false);
        if (this.oopsFloor) this.endOops();
      }
      this.wake();
    });
    const onVis = () => (document.hidden ? this.pause() : this.wake());
    document.addEventListener("visibilitychange", onVis);
    this.cleanup.push(() => document.removeEventListener("visibilitychange", onVis));

    // A fonte do balão só fica certa depois que a webfont carrega
    document.fonts?.ready.then(() => {
      if (!this.alive) return;
      this.font = getComputedStyle(document.body).fontFamily || this.font;
      this.inkCache.clear();
      this.balloonFont();
    });

    this.last = now();
    this.wake();
  }

  destroy() {
    this.alive = false;
    this.pause();
    if (this.press) clearTimeout(this.press.timer);
    this.press = null;
    this.setCursor("");
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    for (const job of this.jobs) this.finishJob(job, true, false);
    this.heroIntro?.finish(false);
    if (this.oopsFloor) this.endOops();
    this.jobs = [];
    this.agents = [];
    this.heroLoading = null;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  setLang(lang: Lang) {
    if (this.lang !== lang) {
      this.heroIntro?.finish(false);
      if (this.oopsFloor) this.endOops();
    }
    this.lang = lang;
  }

  /** Relê as variáveis CSS (ex.: depois de trocar o tema). */
  refreshPalette() {
    this.pal = readPalette();
    this.dirtyView = true;
    this.wake();
  }

  // ── API pública ─────────────────────────────────────────────────

  get isMobile() {
    return this.mobile;
  }

  startHeroLoading(floor: HTMLElement, duration: number, onProgress: (percent: number) => void): () => void {
    this.readScroll();
    const r = floor.getBoundingClientRect();
    const start = now();
    const agent = this.spawn(r.left + this.sx + this.spriteRadius, Math.min(r.top, this.vh - 56) + this.sy);
    agent.mode = "intro";
    const loading = { agent, floor, start, duration, pct: 0, onProgress };
    this.heroLoading = loading;
    this.wake();
    return () => {
      if (this.heroLoading !== loading) return;
      this.heroLoading = null;
      this.agents = this.agents.filter((a) => a !== agent);
      this.dirtyView = true;
      this.wake();
    };
  }

  async buildHeroName(el: HTMLElement, budget: number, signal: AbortSignal): Promise<void> {
    await this.buildElement(el, { kind: "text", budget }, signal, true);
  }

  async buildHeroCopy(
    target: OopsTarget,
    startAt: number,
    stages: readonly (readonly [start: number, end: number])[],
    signal: AbortSignal,
  ): Promise<boolean> {
    // O carregador dá tempo para medir o texto final antes de a equipe entrar.
    await document.fonts?.ready;
    const lang = this.lang;
    const sampled = await this.sampleHero(target, this.mobile, signal, true);
    if (!sampled || !this.alive || signal.aborted || lang !== this.lang) return false;
    const { parts, ...assembly } = sampled;
    const runs = parts.map((blocks, i): IntroRun => {
      const [start, end] = stages[i];
      const groups: IntroRun["groups"] = [];
      for (const block of blocks) {
        const last = groups[groups.length - 1];
        const first = last?.blocks[0];
        if (first?.piece === block.piece && first.group === block.group) {
          last.blocks.push(block);
          last.y = Math.min(last.y, block.hy);
        } else {
          groups.push({ x: block.hx + block.w / 2, y: block.hy, blocks: [block] });
        }
      }
      return { start, end, groups, next: 0 };
    });

    return new Promise((resolve) => {
      const abort = () => finish(false);
      const finish = (completed: boolean) => {
        signal.removeEventListener("abort", abort);
        this.heroIntro = null;
        for (const { agent } of runs) {
          if (!agent) continue;
          if (completed) {
            agent.mode = "exit";
            agent.tx = this.outsideX(agent.x < this.sx + this.vw / 2, 30);
            agent.ty = agent.y;
          } else {
            this.agents = this.agents.filter((a) => a !== agent);
            if (this.press?.a === agent) this.cancelPress();
          }
        }
        this.dirtyView = true;
        this.wake();
        resolve(completed);
      };
      this.heroIntro = { ...assembly, startAt, runs, finish };
      signal.addEventListener("abort", abort, { once: true });
      this.wake();
    });
  }

  sayHeroShipped(floor: HTMLElement) {
    const agent = this.agents.find((a) => a.floorEl === floor);
    if (!agent) return;
    this.sayKey(agent, "shipped", 1.8);
    this.wake();
  }

  /** Repõe os companheiros quando o hero já abre pronto. */
  ensureHeroCompanions(el: HTMLElement) {
    this.readScroll();
    const r = el.getBoundingClientRect();
    const cap = this.mobile ? 1 : 3;
    const free = this.agents.filter((a) => a.mode === "free").length;
    const room = (this.mobile ? CAP_MOBILE : CAP_DESKTOP) - this.agents.length;
    for (let i = 0; i < Math.min(room, cap - free); i++) {
      const x = r.left + this.sx + r.width * (i + 1) / (cap + 1);
      const y = r.bottom + this.sy + this.sprite.height + 6;
      const a = this.spawn(x, y);
      a.slot = this.nextSlot();
      a.tx = this.clampX(x + (i % 2 ? -48 : 48));
      a.nextIdleAt = now() + 1;
    }
    this.wake();
  }

  /**
   * Amostra o elemento e manda uma equipe montá-lo. Resolve quando o último
   * bloco assenta ou o DOM assume ao fim do prazo. Retorna false quando
   * não houve montagem ou ela foi cancelada.
   */
  async buildElement(el: HTMLElement, opts: BuildOptions = {}, signal?: AbortSignal, hero = false): Promise<boolean> {
    if (!this.alive || !el.isConnected || signal?.aborted) return false;
    // Token por obra: uma chamada antiga não apaga a marca de uma nova
    const token = String(++this.buildSeq);
    el.dataset.building = token;
    const release = () => {
      if (el.dataset.building === token) delete el.dataset.building;
    };
    signal?.addEventListener("abort", release, { once: true });
    try {
      let blocks: BlockSpec[];
      const kind = opts.kind ?? "text";
      if (opts.specs) blocks = opts.specs(el);
      else if (kind === "text") blocks = await sampleText(el, signal);
      else if (kind === "image" && isImageLike(el)) blocks = sampleImage(el, opts.blockSize);
      else blocks = sampleBox(el, opts.blockSize, opts.color);
      if (!this.alive || !el.isConnected || signal?.aborted || !blocks.length) return false;
      return await this.build(el, blocks, opts.crew, opts.budget, signal, hero);
    } catch {
      return false;
    } finally {
      signal?.removeEventListener("abort", release);
      release();
    }
  }

  /** Monta uma lista de blocos já pronta sobre `el`. */
  private build(
    el: HTMLElement,
    specs: BlockSpec[],
    crewSize?: number,
    budget?: number,
    signal?: AbortSignal,
    hero = false,
  ): Promise<boolean> {
    if (this.oopsRoot?.contains(el)) return Promise.resolve(false);
    return new Promise((resolve) => {
      const t = now();
      this.readScroll();
      const r = el.getBoundingClientRect();
      const blocks: PBlock[] = specs
        .map((b) => ({ ...b, state: 0 as const, t: 0, dur: 0, fx: 0, fy: 0 }))
        // Por parte, coluna a coluna, de baixo para cima: como se empilha
        .sort((a, b) => a.group - b.group || a.x - b.x || b.y - a.y);

      if (hero) {
        // Cada agente agrupa as entregas de uma letra a partir do centro dela.
        let start = 0;
        while (start < blocks.length) {
          let end = start + 1;
          while (end < blocks.length && blocks[end].group === blocks[start].group) end++;
          const gx = (blocks[start].gx + blocks[end - 1].gx) / 2;
          for (let i = start; i < end; i++) blocks[i].gx = gx;
          start = end;
        }
      }

      const job: Job = {
        el,
        blocks,
        flying: [],
        placed: 0,
        left: r.left + this.sx,
        top: r.top + this.sy,
        done: false,
        lingerUntil: 0,
        saidStart: false,
        deadline: t + (budget ?? JOB_TIMEOUT),
        crew: [],
        onDone: (completed) => {
          signal?.removeEventListener("abort", cancel);
          resolve(completed);
        },
        t0: t,
        hero,
      };
      const cancel = () => {
        this.finishJob(job, true, false);
        this.wake();
      };
      signal?.addEventListener("abort", cancel, { once: true });
      if (hero) {
        job.enterSpeed = HERO_ENTER_SPEED;
        job.buildSpeed = HERO_BUILD_SPEED;
      } else if (budget) {
        job.enterSpeed = RUSH_ENTER_SPEED;
        job.buildSpeed = RUSH_BUILD_SPEED;
      }
      this.jobs.push(job);

      // Reaproveita companheiros que estão à vista; o resto entra pela borda
      const recruits = this.agents.filter((a) => a.mode === "free" && this.inView(a.x, a.y, 0));

      // Teto global: várias obras ao mesmo tempo dividem a mesma equipe
      const max = hero
        ? (this.mobile ? HERO_MOBILE_CREW : HERO_DESKTOP_CREW)
        : (this.mobile ? 4 : 8);
      const cap = this.mobile ? CAP_MOBILE : CAP_DESKTOP;
      const room = cap - this.agents.length + recruits.length + (hero ? HERO_EXTRA_CREW : 0);
      const n = Math.max(
        1,
        Math.min(max, room, crewSize ?? (hero ? max : this.mobile ? 4 : 6), blocks.length),
      );
      const queues = partition(blocks, n);
      const midX = this.sx + this.vw / 2;
      queues.forEach((queue, k) => {
        if (!queue.length) return;
        const first = queue[0];
        const fx = job.left + first.gx;
        const fy = job.top + first.gy + this.sprite.height;
        let a = recruits.shift();
        if (!a) {
          const side = this.outsideX(fx < midX, 14 + k * 16);
          const above = this.sy - 24 - k * 16;
          a = hero && fy >= this.sy && fy - above < Math.abs(fx - side)
            ? this.spawn(fx, above)
            : this.spawn(side, fy);
        }
        a.mode = "enter";
        a.job = job;
        a.queue = queue;
        a.cooldown = k * (hero ? 0.012 : budget ? 0.02 : 0.07);
        a.following = false;
        a.asleep = false;
        a.balloon = null;
        job.crew.push(a);
      });

      // Com prazo: o intervalo entre blocos sai do tempo que sobra depois da
      // caminhada mais longa, dividido pela fila mais longa
      if (!hero && budget && job.crew.length) {
        let walk = 0;
        let longest = 1;
        for (const a of job.crew) {
          const first = a.queue[0];
          if (!first) continue;
          const d = Math.hypot(job.left + first.gx - a.x, job.top + first.gy + this.sprite.height - a.y);
          walk = Math.max(walk, d / RUSH_ENTER_SPEED);
          longest = Math.max(longest, a.queue.length);
        }
        const spare = budget - RUSH_LAND - walk;
        const base = this.mobile ? 0.12 : 0.16;
        job.toss = Math.min(base, Math.max(RUSH_MIN_TOSS, spare / longest));
      }

      this.wake();
    });
  }

  /**
   * Põe um agente andando sobre `el` (a barra de chão). Com `oops`, um clique
   * nele derruba o que `oops()` devolver e a equipe remonta. Retorna o removedor.
   */
  addFloor(el: HTMLElement, oops?: () => OopsTarget | null): () => void {
    this.readScroll();
    const r = el.getBoundingClientRect();
    const a = this.spawn(this.standX(r), r.top + this.sy);
    a.mode = "floor";
    a.floorEl = el;
    a.tx = a.x;
    a.pauseUntil = now() + 1;
    a.oopsTarget = oops ?? null;
    this.wake();
    return () => {
      if (this.oopsFloor === a) this.endOops();
      this.agents = this.agents.filter((x) => x !== a);
      this.dirtyView = true;
      this.wake();
    };
  }

  /** Faz um agente qualquer à vista dizer algo. */
  say(text: string) {
    // Quem está no OOPS já tem o que dizer (OOPS, progresso)
    const a = this.agents.find(
      (x) =>
        !(x.mode === "flee" && x.away) &&
        x.mode !== "intro" &&
        x.mode !== "crew" &&
        x !== this.oopsFloor &&
        this.inView(x.x, x.y, 0),
    );
    if (a) {
      this.speak(a, text);
      this.wake();
    }
  }

  // ── entrada ──────────────────────────────────────────────────────
  //
  // O canvas não recebe eventos (não bloqueia nada embaixo). Tudo é
  // geométrico, a partir dos eventos globais: o pointerdown testa se caiu
  // num agente; o resto (clique, toque, arraste) sai dessa "pressão".

  private onPointer(e: PointerEvent) {
    this.setPointer(e.clientX, e.clientY);
    this.touchInput();
  }

  private setPointer(cx: number, cy: number) {
    this.readScroll();
    const p = this.pointer;
    p.cx = cx;
    p.cy = cy;
    p.x = cx + this.sx;
    p.y = cy + this.sy;
    p.has = true;
    p.movedAt = now();
  }

  private onMove(e: PointerEvent) {
    this.onPointer(e);
    const pr = this.press;
    if (pr && e.pointerId === pr.id && !pr.dragging) {
      const moved = Math.hypot(e.clientX - pr.x0, e.clientY - pr.y0);
      // Dedo andou antes do tempo: é rolagem, não arraste
      if (pr.touch) {
        if (moved > 10) this.cancelPress();
      } else if (moved > 4) {
        if (this.canDrag(pr.a)) this.beginDrag();
        else this.cancelPress();
      }
    }
    // Cursor de mãozinha sobre agentes, com throttle
    if (e.pointerType !== "mouse" || this.press?.dragging) return;
    const ms = performance.now();
    if (ms - this.hoverAt < 80) return;
    this.hoverAt = ms;
    const interactive = e.target instanceof Element && e.target.closest(INTERACTIVE);
    this.setCursor(!interactive && this.agentAt(this.pointer.x, this.pointer.y) ? "pointer" : "");
  }

  private onDown(e: PointerEvent) {
    this.dragClick = null;
    this.letterBlock = 0;
    this.onPointer(e);
    if (this.press) return; // segundo dedo: ignora
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(INTERACTIVE)) return;
    const a = this.agentAt(this.pointer.x, this.pointer.y);
    if (!a) return;
    // O click que vem depois é do agente, não da letra embaixo dele
    this.letterBlock = performance.now() + 1500;
    const touch = e.pointerType !== "mouse";
    this.press = { a, id: e.pointerId, touch, x0: e.clientX, y0: e.clientY, dragging: false, timer: 0 };
    // No toque, só levanta depois de segurar: rolar a página continua livre
    if (touch && this.canDrag(a))
      this.press.timer = window.setTimeout(() => {
        if (this.press && !this.press.dragging) this.beginDrag();
      }, HOLD_MS);
  }

  private onUp(e: PointerEvent, cancelled: boolean) {
    const pr = this.press;
    if (!pr || e.pointerId !== pr.id) return;
    if (pr.dragging) {
      if (!cancelled) {
        this.onPointer(e);
        this.dragClick = { id: e.pointerId, x: e.clientX, y: e.clientY, until: performance.now() + 400 };
      }
      this.drop();
      return;
    }
    clearTimeout(pr.timer);
    this.press = null;
    if (!cancelled) this.clickAgent(pr.a);
  }

  /** Clique numa letra já montada: ela desmonta e alguém vem remontar. */
  private onClick(e: MouseEvent) {
    if (!this.alive || e.detail === 0) return;
    if (performance.now() < this.letterBlock) {
      this.letterBlock = 0;
      return;
    }
    const target = e.target instanceof Element ? e.target : null;
    if (!target || target.closest(INTERACTIVE)) return;
    const glyph = target.closest<HTMLElement>(".is-built .glyph");
    if (glyph && !this.oopsRoot?.contains(glyph)) void this.breakGlyph(glyph);
  }

  private cancelPress() {
    if (!this.press) return;
    clearTimeout(this.press.timer);
    this.press = null;
  }

  private canDrag(a: Agent) {
    return (a.mode === "free" || a.mode === "floor") && a !== this.oopsFloor;
  }

  private beginDrag() {
    const pr = this.press;
    if (!pr) return;
    clearTimeout(pr.timer);
    if (!this.canDrag(pr.a)) {
      this.press = null;
      return;
    }
    pr.dragging = true;
    const a = pr.a;
    a.mode = "held";
    a.asleep = false;
    a.returning = false;
    a.following = false;
    a.arriveSay = null;
    a.jumpT = 0;
    a.swing = 0;
    a.swingV = 0;
    a.vx = 0;
    a.vy = 0;
    a.x = this.pointer.x;
    a.y = this.pointer.y + this.sprite.height + this.hang;
    this.speak(a, "!", 0.9);
    this.setCursor("grabbing");
    this.wake();
  }

  /** Solta o agente pendurado: cai com gravidade a partir da velocidade da mão. */
  private drop() {
    const pr = this.press;
    this.press = null;
    if (!pr) return;
    clearTimeout(pr.timer);
    this.letterBlock = 0;
    this.setCursor("");
    const a = pr.a;
    if (a.mode !== "held") return;
    a.mode = "fall";
    a.vx = Math.max(-520, Math.min(520, a.vx));
    a.vy = Math.max(-480, Math.min(520, a.vy));
    a.fallStart = now();
    this.collectSurfaces();
    this.wake();
  }

  /** Clique ou toque rápido num agente. A reação depende do estado dele. */
  private clickAgent(a: Agent) {
    const t = now();

    if (this.oopsFloor) return;
    // Um clique no agente do chão (com OOPS) derruba o hero
    if (a.mode === "floor" && !a.returning && a.oopsTarget && this.triggerOops(a, t)) return;

    a.pokeAt = t + 8;

    // Dormindo: acorda assustado e volta a andar
    if (a.asleep) {
      a.asleep = false;
      a.clicks = 0;
      this.speak(a, "!", 1.2);
      a.jumpT = JUMP_DUR;
      a.pauseUntil = t + 0.7;
      a.nextIdleAt = t + rand(2, 4);
      this.wake();
      return;
    }

    a.clicks = t - a.clickAt < CLICK_WINDOW ? a.clicks + 1 : 1;
    a.clickAt = t;
    if (a.clicks >= POKE_CLICKS) {
      a.clicks = 0;
      this.sayKey(a, "pokeMax", 2.8);
      this.onPoke?.();
      // Quem está em obra não larga o serviço; os outros saem correndo
      if (a.mode === "free" || a.mode === "floor") this.flee(a, t);
      else a.jumpT = JUMP_DUR;
    } else if (a.clicks >= ANGRY_CLICKS) {
      a.angryUntil = t + 3;
      this.sayKey(a, "bravo", 1.4);
      a.jumpT = JUMP_DUR;
    } else {
      this.sayKey(a, "cutucado", 1.4);
      a.jumpT = JUMP_DUR;
    }
    if (a.mode === "floor") a.pauseUntil = t + 1.2;
    if (a.mode === "free") {
      a.tx = a.x;
      a.ty = a.y;
      a.following = false;
      a.nextIdleAt = t + rand(3, 6);
    }
    this.wake();
  }

  private flee(a: Agent, t: number) {
    const toLeft = a.x - this.sx < this.vw / 2;
    a.mode = "flee";
    a.away = false;
    a.fleeSide = toLeft ? -1 : 1;
    a.tx = this.outsideX(toLeft, 30);
    a.ty = a.y;
    a.angryUntil = t + 2;
    a.asleep = false;
    a.returning = false;
    a.jumpT = JUMP_DUR;
  }

  /** Agente sob o ponto (coordenadas do documento), o de cima primeiro. */
  private agentAt(x: number, y: number): Agent | null {
    if (this.visibleHeroLoader()) return null;
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i];
      if (a.mode === "intro" || a.mode === "held" || (a.mode === "flee" && a.away)) continue;
      if (!this.inView(a.x, a.y, 0)) continue;
      const { dy, pose } = this.agentPose(a);
      const { px, width, height } = this.sprite;
      const carry = this.carryBlock(a);
      const head = a.y + dy - height - (pose === "stretch" ? px : 0);
      const top = head - (carry ? CARRY_GAP + carry.h : 0) - HIT_PAD;
      const bottom = a.y + dy + HIT_PAD;
      const radius = Math.max(width / 2 + (pose === "squash" ? px : 0), (carry?.w ?? 0) / 2);
      if (Math.abs(x - a.x) <= radius + HIT_PAD && y >= top && y <= bottom) return a;
    }
    return null;
  }

  private setCursor(v: string) {
    if (v === this.cursor) return;
    this.cursor = v;
    document.documentElement.style.cursor = v;
  }

  /**
   * Desmonta uma letra já montada: os blocos caem num montinho ao pé dela e
   * o agente mais próximo vem remontar, bloco a bloco.
   */
  private async breakGlyph(el: HTMLElement) {
    if (el.dataset.broken || el.closest("[data-building]")) return;
    el.dataset.broken = "1";
    let specs: BlockSpec[] = [];
    try {
      specs = await sampleText(el);
    } catch {
      specs = [];
    }
    if (!this.alive || !specs.length || !el.isConnected || this.oopsRoot?.contains(el)) {
      delete el.dataset.broken;
      return;
    }
    this.readScroll();
    const r = el.getBoundingClientRect();
    const t = now();
    let inkBottom = 0;
    for (const b of specs) inkBottom = Math.max(inkBottom, b.y + b.h);
    const spread = Math.max(6, r.width * 0.45);
    const blocks: PBlock[] = specs
      .map((b) => ({
        ...b,
        state: 0 as const,
        t: 0,
        dur: 0,
        fx: 0,
        fy: 0,
        lx: b.x + rand(-spread, spread),
        ly: inkBottom - b.h * (1 + Math.floor(Math.random() * 2)),
        drop: rand(0.28, 0.5),
      }))
      .sort((a, b) => a.group - b.group || a.x - b.x || b.y - a.y);

    el.style.visibility = "hidden";
    const job: Job = {
      el,
      blocks,
      flying: [],
      placed: 0,
      left: r.left + this.sx,
      top: r.top + this.sy,
      done: false,
      lingerUntil: 0,
      saidStart: false,
      deadline: t + JOB_TIMEOUT,
      crew: [],
      loose: true,
      t0: t,
      onDone: () => {
        el.style.visibility = "";
        delete el.dataset.broken;
        replaySettle(el);
      },
    };
    this.jobs.push(job);

    const gx = job.left + blocks[0].gx;
    const gy = job.top + blocks[0].gy + this.sprite.height;
    let a: Agent | null = null;
    let best = Infinity;
    for (const c of this.agents) {
      if (c.mode !== "free" && c.mode !== "floor") continue;
      if (c === this.oopsFloor || !this.inView(c.x, c.y, 40)) continue;
      const d = Math.hypot(c.x - gx, c.y - gy);
      if (d < best) {
        best = d;
        a = c;
      }
    }
    if (!a) a = this.spawn(this.outsideX(gx < this.sx + this.vw / 2, 14), gy);
    a.mode = "enter";
    a.job = job;
    a.queue = [...blocks];
    a.cooldown = 0.5;
    a.following = false;
    a.asleep = false;
    a.returning = false;
    job.crew.push(a);
    this.wake();
  }

  // ── OOPS ─────────────────────────────────────────────────────────
  //
  // Um clique no agente do chão: ele diz "OOPS" e o hero explode em blocos
  // (amostrados das peças reais, na cor de cada uma). A equipe entra voando,
  // leva os blocos de volta deixando um rastro verde e o hero se remonta
  // parte por parte. A opacidade preserva o DOM para leitores de tela, e
  // cada letra volta com o `settle`.

  /** Dispara o OOPS quando o piso tem um hero associado. */
  private triggerOops(a: Agent, t: number): boolean {
    if (this.oopsFloor) return true;
    const target = a.oopsTarget?.();
    if (!target || !target.root.isConnected) return false;
    const { root } = target;

    a.asleep = false;
    a.clicks = 0;
    a.pokeAt = t + 8;
    a.facing = this.pointer.x >= a.x ? 1 : -1;
    this.oopsFloor = a;
    this.onOops?.();
    this.sayKey(a, "oops", 1.6);
    a.jumpT = JUMP_DUR;
    this.oopsRoot = root;
    // Se uma letra ainda estiver em obra, o OOPS assume o hero.
    this.jobs = this.jobs.filter((job) => {
      if (!root.contains(job.el)) return true;
      this.finishJob(job, true, false);
      return false;
    });
    const controller = new AbortController();
    this.oopsSampling = controller;
    void this.startOops(a, target, controller.signal).catch(() => {
      if (!controller.signal.aborted) this.endOops();
    });
    this.wake();
    return true;
  }

  private async sampleHero(target: OopsTarget, mobile: boolean, signal: AbortSignal, intro = false) {
    const { root } = target;
    if (signal.aborted || !root.isConnected) return null;

    // Amostra cada peça (texto na cor real; caixa colorida do botão)
    const raws = await Promise.all(target.parts.flatMap((part, index) =>
      part.map(async (el) => {
        const text = intro && el.dataset.heroPart === "box" ? [] : await sampleText(el, signal);
        return { el, part: index, text };
      }),
    ));
    if (signal.aborted || !root.isConnected || raws.some(({ el }) => !root.contains(el))) return null;

    const rr = root.getBoundingClientRect();
    const samples = raws.map(({ el, part, text }) => {
      const er = el.getBoundingClientRect();
      const glyph = el.classList.contains("glyph");
      const bg = getComputedStyle(el).backgroundColor;
      const filled = !glyph && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)";
      const box = (intro ? el.dataset.heroPart === "box" : filled)
        ? sampleBox(el, mobile ? OOPS_BOX_MOBILE : OOPS_BOX)
        : [];
      // Uma junta por célula mantém a grade do botão visível até a troca pelo DOM.
      if (intro) for (const block of box) {
        block.w -= 1;
        block.h -= 1;
      }
      return { el, part, glyph, text, box, dx: er.left - rr.left, dy: er.top - rr.top };
    });

    // Grade: o nome fica na grade da própria fonte (no celular, mais grossa);
    // o resto vai para uma grade fixa que engrossa até caber no teto
    let grid = mobile ? OOPS_GRID_MOBILE : OOPS_GRID;
    const cap = mobile ? OOPS_CAP_MOBILE : OOPS_CAP;
    const make = (g: number) =>
      samples.map(({ glyph, text, box }) => [...box, ...coarsen(text, intro || (glyph && !mobile) ? 0 : g)]);
    let sets = make(grid);
    const count = () => sets.reduce((n, s) => n + s.length, 0);
    while (!intro && count() > cap && grid < 16) sets = make((grid += 2));
    if (!rr.width || !sets.length || sets.some((set) => !set.length)) return null;

    this.readScroll();
    const pieces: OPiece[] = [];
    const blocks: OBlock[] = [];
    const parts: OBlock[][] = target.parts.map(() => []);
    const cx = rr.width / 2;
    const cy = rr.height * 0.45;
    samples.forEach((raw, i) => {
      const specs = sets[i];
      const piece = pieces.length;
      pieces.push({
        el: raw.el,
        glyph: raw.glyph,
        intro,
        opacity: raw.el.style.opacity,
        pointerEvents: raw.el.style.pointerEvents,
        total: specs.length,
        placed: 0,
        shown: false,
      });
      for (const s of specs) {
        const x = raw.dx + s.x;
        const y = raw.dy + s.y;
        // Voa para longe do centro do hero, com um empurrão para cima
        const ang = Math.atan2(y - cy, x - cx) + rand(-0.9, 0.9);
        const sp = rand(220, 760);
        const b: OBlock = {
          hx: x,
          hy: y,
          w: s.w,
          h: s.h,
          color: s.color,
          piece,
          group: s.group,
          x,
          y,
          vx: intro ? 0 : Math.cos(ang) * sp,
          vy: intro ? 0 : Math.sin(ang) * sp - rand(180, 520),
          rot: 0,
          vr: intro ? 0 : rand(-9, 9),
          rest: false,
          state: 0,
          landingDelay: 0,
          t: 0,
          fx: 0,
          fy: 0,
          cx: 0,
          cy: 0,
          rot0: 0,
        };
        blocks.push(b);
        parts[raw.part].push(b);
      }
    });
    return {
      root,
      left: rr.left + this.sx,
      top: rr.top + this.sy,
      parts,
      blocks,
      pieces,
      placed: 0,
      dots: [],
      dotT: 0,
    } satisfies HeroAssembly & { parts: OBlock[][] };
  }

  private async startOops(floor: Agent, target: OopsTarget, signal: AbortSignal) {
    const mobile = this.vw < 640 || window.matchMedia("(pointer: coarse)").matches;
    const sampled = await this.sampleHero(target, mobile, signal);
    if (signal.aborted) return;
    if (!sampled) {
      this.endOops();
      return;
    }
    const { parts, ...assembly } = sampled;

    // Cada agente faz uma viagem por parte do hero. A viagem termina antes
    // de começar a próxima parte, e os blocos chegam em ordem de leitura.
    const crewN = mobile ? 3 + (Math.random() < 0.5 ? 1 : 0) : 4 + Math.floor(Math.random() * 3);
    const lanes: OopsTrip[][] = Array.from({ length: crewN }, () => []);
    const dur = mobile ? OOPS_BUILD_DUR_MOBILE : OOPS_BUILD_DUR;
    const live = parts.filter((p) => p.length);
    const weights = live.map((p) => Math.sqrt(p.length));
    const wsum = weights.reduce((s, w) => s + w, 0);
    let start = OOPS_BUILD_AT;
    live.forEach((list, k) => {
      const span = (dur * weights[k]) / wsum;
      list.sort((a, b) => a.piece - b.piece || a.hx - b.hx || b.hy - a.hy);
      const n = list.length;
      list.forEach((block, i) => {
        block.landingDelay = (0.15 * i) / n;
      });
      for (let j = 0; j < crewN; j++) {
        const i0 = Math.floor((j * n) / crewN);
        const i1 = Math.floor(((j + 1) * n) / crewN);
        if (i0 === i1) continue;
        const midpoint = list[Math.floor((i0 + i1) / 2)];
        lanes[j].push({
          blocks: list.slice(i0, i1),
          start,
          end: start + span,
          pickup: midpoint,
          dropX: midpoint.hx + midpoint.w / 2,
          dropY: midpoint.hy - 3,
        });
      }
      start += span;
    });

    this.oops = {
      ...assembly,
      floor,
      t0: now(),
      phase: "boom",
      crew: [],
      lanes,
      heads: lanes.map(() => 0),
      pct: -1,
      onProgress: target.onProgress,
      phaseAt: 0,
    };
    for (const pc of assembly.pieces) {
      if (pc.el.contains(document.activeElement)) {
        this.showPiece(pc, false);
        continue;
      }
      pc.el.style.opacity = "0";
      pc.el.style.pointerEvents = "none";
      if (pc.glyph) pc.el.dataset.broken = "1";
    }
    this.dirtyView = true;
    this.wake();
  }

  private updateOops(dt: number, t: number) {
    const o = this.oops;
    if (!o) return;
    const r = o.root.getBoundingClientRect();
    if (!o.root.isConnected || r.width === 0) {
      this.endOops();
      return;
    }
    o.left = r.left + this.sx;
    o.top = r.top + this.sy;
    const e = t - o.t0;

    this.ageHeroTrail(o, dt);

    if (o.phase === "complete") {
      if (e - o.phaseAt >= OOPS_PROGRESS_HOLD) this.shipOops(o, e);
      return;
    }
    if (o.phase === "ship") {
      if (e - o.phaseAt >= OOPS_SHIP_HOLD) {
        o.phase = "exit";
        o.phaseAt = e;
        for (const a of o.crew) {
          a.tx = this.outsideX(a.x - this.sx < this.vw / 2, 20);
          a.ty = a.y;
        }
      }
      return;
    }
    if (o.phase === "exit") {
      const left = Math.max(dt, OOPS_EXIT_DUR - (e - o.phaseAt));
      for (const a of o.crew) {
        const speed = Math.max(OOPS_FLY, Math.abs(a.tx - a.x) / left);
        this.moveToward(a, a.tx, a.ty, speed, dt);
      }
      if (e - o.phaseAt >= OOPS_EXIT_DUR) this.endOops();
      return;
    }

    // Física dos blocos soltos (coordenadas do hero; paredes = viewport)
    const fr = o.floor.floorEl?.getBoundingClientRect();
    const floorY = fr && fr.width ? fr.top - r.top : r.height;
    const minX = -r.left + 2;
    const maxX = this.vw - r.left - 2;
    const minY = -24;
    const drag = Math.exp(-1.6 * dt);
    for (const b of o.blocks) {
      if (b.state === 0 && !b.rest) stepLoose(b, dt, drag, minX, maxX, minY, floorY);
    }

    // A equipe entra voando pelas bordas
    if (o.phase === "boom" && e >= OOPS_CREW_AT) {
      o.phase = "build";
      const midX = this.sx + this.vw / 2;
      o.lanes.forEach((lane, k) => {
        const pickup = lane[0]?.pickup;
        const gx = o.left + (pickup?.x ?? r.width / 2);
        const gy = o.top + (pickup?.y ?? r.height / 2);
        const fromLeft = gx < midX;
        const a = this.spawn(
          this.outsideX(fromLeft, 14 + k * 12),
          gy + rand(-40, 40),
        );
        a.mode = "crew";
        a.facing = fromLeft ? 1 : -1;
        o.crew.push(a);
      });
    }
    if (o.phase !== "build") return;

    const emit = this.heroTrailFrame(o, dt);
    o.crew.forEach((a, k) => {
      const lane = o.lanes[k];
      // Se o navegador pulou quadros, conclui as viagens cujo prazo já passou.
      while (o.heads[k] < lane.length && e >= lane[o.heads[k]].end) {
        for (const b of lane[o.heads[k]].blocks) this.landHeroBlock(o, b);
        o.heads[k]++;
      }
      const trip = lane[o.heads[k]];
      if (!trip) {
        a.moving = false;
        return;
      }
      this.updateOopsTrip(o, a, trip, e, dt);
      if (emit && a.moving) this.addHeroTrail(o, a);
    });

    if (e >= OOPS_BUILD_AT) {
      const pct = Math.min(100, Math.floor((o.placed / o.blocks.length) * 100));
      if (pct !== o.pct) {
        o.pct = pct;
        o.onProgress?.(pct);
      }
    }

    if (o.placed === o.blocks.length) {
      o.phase = "complete";
      o.phaseAt = e;
      for (const a of o.crew) a.moving = false;
    }
  }

  private updateOopsTrip(o: Oops, a: Agent, trip: OopsTrip, e: number, dt: number) {
    const progress = (e - trip.start) / (trip.end - trip.start);
    if (progress < OOPS_PICKUP_END) {
      const { x, y, w, h } = trip.pickup;
      this.moveToward(a, o.left + x + w / 2, o.top + y + h + this.sprite.height + CARRY_GAP, OOPS_FLY, dt);
    } else if (progress < OOPS_DROP_AT) {
      const x = o.left + trip.dropX;
      const y = o.top + trip.dropY;
      const left = (OOPS_DROP_AT - progress) * (trip.end - trip.start);
      const speed = Math.hypot(x - a.x, y - a.y) / Math.max(dt, left);
      this.moveToward(a, x, y, speed, dt);
    } else {
      a.moving = false;
    }
    if (progress < 0) return;

    for (const b of trip.blocks) {
      if (b.state === 2) continue;
      if (b.state === 0) {
        b.state = 1;
        b.fx = b.x;
        b.fy = b.y;
        b.rot0 = (((b.rot % TAU) + TAU * 1.5) % TAU) - Math.PI;
      }
      const drop = (progress - OOPS_DROP_AT - b.landingDelay) / OOPS_LAND_DUR;
      if (drop >= 1) {
        this.landHeroBlock(o, b);
      } else {
        // 0–1: recolhe. 1–2: acompanha o agente. 2–3: assenta na origem.
        if (progress < OOPS_PICKUP_END) b.t = progress / OOPS_PICKUP_END;
        else if (progress < OOPS_DROP_AT)
          b.t = 1 + (progress - OOPS_PICKUP_END) / (OOPS_DROP_AT - OOPS_PICKUP_END);
        else b.t = 2 + Math.max(0, drop);
        b.cx = a.x - o.left - b.w / 2;
        b.cy = a.y - o.top - this.sprite.height - CARRY_GAP - b.h;
      }
    }
  }

  private updateHeroIntro(o: HeroIntro, dt: number, t: number) {
    const rect = o.root.getBoundingClientRect();
    if (!o.root.isConnected || !rect.width) {
      o.finish(false);
      return;
    }
    o.left = rect.left + this.sx;
    o.top = rect.top + this.sy;
    const elapsed = t - o.startAt;
    this.ageHeroTrail(o, dt);
    const emit = this.heroTrailFrame(o, dt);

    for (const run of o.runs) {
      if (elapsed < run.start - INTRO_ENTER) continue;
      const { groups, start, end } = run;
      const at = (i: number) => start + (end - start - INTRO_LAND) * i / Math.max(1, groups.length - 1);
      if (!run.agent) {
        run.agent = this.spawn(this.outsideX(true, 20), o.top + groups[0].y - 3);
        run.agent.mode = "crew";
      }

      const agent = run.agent;
      // Texto segue a ordem dos caracteres amostrados, inclusive nas quebras de linha.
      // O botão usa a ordem das colunas da caixa.
      const index = Math.min(groups.length - 1, run.next);
      const group = groups[index];
      const x = o.left + group.x;
      const y = o.top + group.y - 3;
      const speed = Math.max(OOPS_FLY, Math.hypot(x - agent.x, y - agent.y) / Math.max(dt, at(index) - elapsed));
      this.moveToward(agent, x, y, speed, dt);
      if (emit && agent.moving) this.addHeroTrail(o, agent);

      while (run.next < groups.length && elapsed >= at(run.next)) {
        for (const b of groups[run.next].blocks) {
          b.state = 1;
          b.cx = agent.x - o.left - b.w / 2;
          b.cy = agent.y - o.top - this.sprite.height / 3;
          b.landingDelay = at(run.next);
        }
        run.next++;
      }
    }

    for (const b of o.blocks) {
      if (b.state !== 1) continue;
      const progress = (elapsed - b.landingDelay) / INTRO_LAND;
      if (progress >= 1) this.landHeroBlock(o, b);
      else b.t = 2 + progress;
    }
    if (o.placed === o.blocks.length) o.finish(true);
  }

  private ageHeroTrail(o: HeroAssembly, dt: number) {
    for (const dot of o.dots) dot.age += dt;
    if (o.dots[0]?.age >= DOT_LIFE) o.dots = o.dots.filter((dot) => dot.age < DOT_LIFE);
  }

  private heroTrailFrame(o: HeroAssembly, dt: number) {
    o.dotT += dt;
    if (o.dotT < 0.04) return false;
    o.dotT = 0;
    return true;
  }

  private addHeroTrail(o: HeroAssembly, a: Agent) {
    o.dots.push({
      x: a.x - o.left - a.facing * (this.sprite.width / 2),
      y: a.y - o.top - this.sprite.height / 2,
      age: 0,
    });
  }

  private landHeroBlock(o: HeroAssembly, b: OBlock) {
    if (b.state === 2) return;
    b.state = 2;
    o.placed++;
    const piece = o.pieces[b.piece];
    if (++piece.placed === piece.total) this.showPiece(piece, true);
  }

  /** Tudo no lugar: o DOM volta inteiro e alguém anuncia. */
  private shipOops(o: Oops, e: number) {
    o.onProgress?.(null);
    o.onProgress = undefined;
    o.blocks = [];
    o.phase = "ship";
    o.phaseAt = e;
    const lead = o.crew[0];
    if (lead) this.status(lead, pick("shipped", this.lang));
    this.dirtyView = true;
  }

  /** Encerra o OOPS: DOM de volta, equipe sai, o do chão volta a andar. */
  private endOops() {
    const o = this.oops;
    const floor = this.oopsFloor;
    this.oops = null;
    this.oopsFloor = null;
    this.oopsRoot = null;
    this.oopsSampling?.abort();
    this.oopsSampling = null;
    if (o) {
      o.onProgress?.(null);
      for (const pc of o.pieces) this.showPiece(pc, false);
      this.agents = this.agents.filter((a) => !o.crew.includes(a));
    }
    if (floor) {
      const r = floor.floorEl?.getBoundingClientRect();
      if (r?.width) floor.tx = this.standX(r);
      floor.pauseUntil = now();
    }
    this.dirtyView = true;
    this.wake();
  }

  private showPiece(pc: OPiece, settle: boolean) {
    if (pc.shown) return;
    pc.shown = true;
    if (pc.intro) {
      pc.el.dataset.heroBuilt = "";
      return;
    }
    pc.el.style.opacity = pc.opacity;
    pc.el.style.pointerEvents = pc.pointerEvents;
    if (pc.glyph) {
      delete pc.el.dataset.broken;
      if (settle) replaySettle(pc.el);
    }
  }

  private carryBlock(a: Agent): CarryBlock | undefined {
    if (a.mode === "build" || a.mode === "enter") {
      if (!a.moving && !a.job?.loose) return a.queue[0];
    }
    if (a.mode !== "crew") return;
    const o = this.oops;
    if (!o || o.phase !== "build") return undefined;
    const k = o.crew.indexOf(a);
    if (k < 0) return undefined;
    const blocks = o.lanes[k][o.heads[k]]?.blocks;
    return blocks?.find((b) => b.state === 1 && b.t >= 1 && b.t <= 2);
  }

  /** Balão que muda de texto sem redatilografar (progresso). */
  private status(a: Agent, text: string) {
    const b = a.balloon;
    if (!b) {
      this.speak(a, text, 99);
      return;
    }
    if (!this.bf.font) this.balloonFont();
    this.ctx.font = this.bf.font;
    b.width = Math.ceil(this.ctx.measureText(text).width);
    b.font = this.bf.font;
    b.age = Math.max(b.age, text.length / 40);
    b.life = 99;
    b.text = text;
  }

  private drawHeroAssembly(
    o: HeroAssembly,
    d: number,
    snap: (v: number) => number,
    mark: (x: number, y: number, w: number, h: number) => void,
  ) {
    const ctx = this.ctx;
    const ox = o.left - this.sx;
    const oy = o.top - this.sy;

    // Rastro verde: do mais aceso ao mais apagado conforme envelhece
    const ramp = this.pal.block;
    for (const p of o.dots) {
      const k = p.age / DOT_LIFE;
      ctx.fillStyle = k < 0.34 ? ramp[4] : k < 0.67 ? ramp[3] : ramp[2];
      const s = k < 0.5 ? 3 : 2;
      const x = ox + p.x - s / 2;
      const y = oy + p.y - s / 2;
      if (x > this.vw || y > this.vh || x + s < 0 || y + s < 0) continue;
      ctx.fillRect(snap(x), snap(y), s, s);
      mark(x, y, s, s);
    }

    let turned = false;
    for (const b of o.blocks) {
      const piece = o.pieces[b.piece];
      if (piece.shown || (piece.intro && b.state === 0)) continue;
      let x: number;
      let y: number;
      let rot: number;
      if (b.state === 2) {
        x = b.hx;
        y = b.hy;
        rot = 0;
      } else if (b.state === 1) {
        const p = oopsPos(b);
        x = p.x;
        y = p.y;
        rot = b.rot0 * (1 - p.k);
      } else {
        x = b.x;
        y = b.y;
        rot = b.rot;
      }
      x += ox;
      y += oy;
      if (x > this.vw + b.w || y > this.vh + b.h || x + 2 * b.w < 0 || y + 2 * b.h < 0) continue;
      ctx.fillStyle = b.color;
      if (Math.abs(rot) < 0.04) {
        if (turned) {
          ctx.setTransform(d, 0, 0, d, 0, 0);
          turned = false;
        }
        const X = snap(x);
        const Y = snap(y);
        ctx.fillRect(X, Y, snap(x + b.w) - X, snap(y + b.h) - Y);
      } else {
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        ctx.setTransform(d * c, d * s, -d * s, d * c, d * (x + b.w / 2), d * (y + b.h / 2));
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        turned = true;
      }
      mark(x - b.w * 0.3, y - b.h * 0.3, b.w * 1.6, b.h * 1.6);
    }
    if (turned) ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  /** Bordas de chão e topo da tinta das letras montadas à vista. */
  private collectSurfaces() {
    this.readScroll();
    this.surfacesAt = now();
    const out: Surface[] = [];
    const { sx, sy } = this;
    const seen = new Set<HTMLElement>();
    for (const a of this.agents) {
      const el = a.floorEl;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width) out.push({ x0: r.left + sx, x1: r.right + sx, y: r.top + sy });
    }
    document.querySelectorAll<HTMLElement>(".is-built .glyph").forEach((el) => {
      if (el.dataset.broken) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > this.vh) return;
      out.push({ x0: r.left + sx, x1: r.right + sx, y: this.inkTop(el, r) + sy });
    });
    this.surfaces = out;
  }

  /** Topo da tinta do glifo (não da caixa de linha), em px da viewport. */
  private inkTop(el: HTMLElement, r: DOMRect): number {
    const ch = el.textContent ?? "";
    const cs = getComputedStyle(el);
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const key = `${font}|${ch}`;
    let off = this.inkCache.get(key);
    if (off === undefined) {
      this.ctx.font = font;
      const m = this.ctx.measureText(ch);
      const asc = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
      const desc = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
      // A área de conteúdo fica centrada na caixa; a linha de base sai daí
      off = (asc - desc) / 2 - m.actualBoundingBoxAscent;
      this.inkCache.set(key, off);
    }
    return r.top + r.height / 2 + off;
  }

  /** Primeira superfície cruzada ao descer de y0 a y1 em x (ou o fundo da tela). */
  private surfaceBelow(x: number, y0: number, y1: number): number | null {
    let best: number | null = null;
    for (const s of this.surfaces) {
      if (x < s.x0 || x > s.x1 || s.y < y0 - 0.5 || s.y > y1) continue;
      if (best === null || s.y < best) best = s.y;
    }
    const bottom = this.sy + this.vh - 4;
    if (y1 >= bottom) {
      const b = Math.max(bottom, y0);
      best = best === null ? b : Math.min(best, b);
    }
    return best;
  }

  /** Deslocamento vertical e pose do pulo (quadros inteiros, sem escala). */
  private jumpPose(a: Agent): { dy: number; pose: Pose } {
    if (a.jumpT <= 0) return { dy: 0, pose: "normal" };
    const e = JUMP_DUR - a.jumpT;
    if (e < 0.07 || a.jumpT < 0.08) return { dy: 0, pose: "squash" };
    const s = (e - 0.07) / (JUMP_DUR - 0.15);
    const { px } = this.sprite;
    const dy = -Math.round((JUMP_H * 4 * s * (1 - s)) / px) * px;
    return { dy, pose: s < 0.45 ? "stretch" : "normal" };
  }

  private agentPose(a: Agent): { dy: number; pose: Pose } {
    const jump = this.jumpPose(a);
    if (a.squashT > 0) return { dy: jump.dy, pose: "squash" };
    if (a.mode === "fall" && a.vy < -60) return { dy: jump.dy, pose: "stretch" };
    return jump;
  }

  private touchInput() {
    this.lastInput = now();
    this.wake();
  }

  // ── laço ─────────────────────────────────────────────────────────

  private wake() {
    if (!this.alive || document.hidden || this.raf) return;
    if (!this.agents.length && !this.jobs.length && !this.prevDirty) return;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = 0;
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  private pause() {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) clearTimeout(this.timer);
    this.raf = 0;
    this.timer = 0;
  }

  private frame = () => {
    this.raf = 0;
    if (!this.alive || document.hidden) return;
    const t = now();
    // Aplica o limite móvel antes da simulação e das leituras de layout.
    if (this.mobile && t - this.last < 1 / 32) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    // Passo curto: depois de um tique lento ninguém "teleporta" na tela
    const dt = Math.min(0.05, t - this.last);
    this.last = t;
    this.readScroll();
    const busy = this.update(dt, t);

    // O quadro em que algo para (balão some, olho reabre) também precisa
    // ser desenhado, senão o canvas fica com o estado anterior.
    if (busy || this.wasBusy || this.dirtyView) {
      this.draw();
      this.dirtyView = false;
    }
    this.wasBusy = busy;

    if (!this.agents.length && !this.jobs.length) return;
    if (busy) this.raf = requestAnimationFrame(this.frame);
    else this.timer = window.setTimeout(() => {
      this.timer = 0;
      this.wake();
    }, 200);
  };

  private readScroll() {
    this.sx = window.scrollX;
    this.sy = window.scrollY;
  }

  private resize() {
    const max = this.mobile ? 1.5 : 2;
    const previousWidth = this.vw;
    this.dpr = Math.min(max, window.devicePixelRatio || 1);
    this.vw = window.innerWidth;
    this.vh = window.innerHeight;
    const previousDrop = this.sprite.height + this.hang;
    this.sprite = spriteSize(this.vw);
    const held = this.press?.a;
    if (held?.mode === "held") held.y += this.sprite.height + this.hang - previousDrop;
    if (this.vw !== previousWidth) {
      for (const a of this.agents) {
        if (a.mode === "flee" && !a.away) a.tx = this.outsideX(a.fleeSide < 0, 30);
        else if (a.mode === "exit") a.tx = this.outsideX(a.tx < this.sx + previousWidth / 2, 30);
      }
    }
    this.canvas.width = Math.round(this.vw * this.dpr);
    this.canvas.height = Math.round(this.vh * this.dpr);
    this.canvas.style.width = `${this.vw}px`;
    this.canvas.style.height = `${this.vh}px`;
    // Trocar o tamanho do canvas reseta o contexto
    this.ctx.imageSmoothingEnabled = false;
    this.balloonFont();
    this.prevDirty = null;
    this.dirtyView = true;
  }

  // ── simulação ────────────────────────────────────────────────────

  /** Retorna true se algo visível está em movimento. */
  private update(dt: number, t: number): boolean {
    let busy = false;

    const loading = this.heroLoading;
    if (loading) {
      const { agent, floor, start, duration } = loading;
      const r = floor.getBoundingClientRect();
      const progress = Math.min(1, (t - start) / duration);
      const inset = Math.min(this.spriteRadius, r.width / 2);
      agent.x = r.left + this.sx + inset + Math.min(120, r.width * 0.45, r.width - 2 * inset) * progress;
      agent.y = Math.min(r.top, this.vh - 56) + this.sy;
      agent.moving = progress < 1;
      agent.leg = Math.floor((t - start) / 0.12) % 2 === 0 ? 0 : 1;
      const pct = Math.floor(progress * 100);
      if (pct !== loading.pct) {
        loading.pct = pct;
        loading.onProgress(pct);
      }
      busy = true;
    }

    for (const job of this.jobs) {
      if (job.done) continue;
      if (!job.el.isConnected) {
        this.finishJob(job, true, false);
        continue;
      }
      const r = job.el.getBoundingClientRect();
      if (r.width === 0) {
        this.finishJob(job, true, false);
        continue;
      }
      job.left = r.left + this.sx;
      job.top = r.top + this.sy;
    }

    for (const a of [...this.agents]) {
      a.blinkIn -= dt;
      if (a.blinking > 0) a.blinking -= dt;
      if (a.blinkIn <= 0) {
        a.blinking = 0.12;
        a.blinkIn = rand(2, 6);
      }
      if (a.balloon) {
        a.balloon.age += dt;
        if (a.balloon.age > a.balloon.life) a.balloon = null;
      }
      const anim = a.jumpT > 0 || a.squashT > 0;
      if (a.jumpT > 0) a.jumpT = Math.max(0, a.jumpT - dt);
      if (a.squashT > 0) a.squashT = Math.max(0, a.squashT - dt);
      // A cara brava some num quadro em que talvez nada mais se mexa
      if (a.angryUntil && t >= a.angryUntil) {
        a.angryUntil = 0;
        this.dirtyView = true;
      }

      if (a.mode === "enter" || a.mode === "build") {
        this.updateBuilder(a, dt);
        busy = true; // obra em andamento nunca cai para o tique lento
      }
      else if (a.mode === "free") this.updateFree(a, dt, t);
      else if (a.mode === "exit") {
        if (this.moveToward(a, a.tx, a.ty, ENTER_SPEED, dt)) {
          this.agents = this.agents.filter((x) => x !== a);
          this.dirtyView = true;
        }
      } else if (a.mode === "floor") this.updateFloor(a, dt, t);
      else if (a.mode === "held") {
        this.updateHeld(a, dt);
        busy = true;
      } else if (a.mode === "fall") {
        this.updateFall(a, dt, t);
        busy = true;
      } else if (a.mode === "flee") {
        if (this.updateFlee(a, dt, t)) busy = true;
      } // A equipe do hero se move pela linha do tempo da montagem.

      if (
        this.inView(a.x, a.y, 40) &&
        (anim || a.moving || a.blinking > 0 || (a.balloon && a.balloon.age < a.balloon.life))
      )
        busy = true;
    }

    if (this.oops) {
      this.updateOops(dt, t);
      busy = true;
    }
    if (this.heroIntro) {
      this.updateHeroIntro(this.heroIntro, dt, t);
      busy = true;
    }

    for (const job of this.jobs) {
      if (job.flying.length) busy = true;
      // Letra desmontada: os blocos ainda estão caindo no montinho
      if (job.loose && !job.done && t - job.t0 < 0.6) busy = true;
      for (let i = job.flying.length - 1; i >= 0; i--) {
        const b = job.flying[i];
        b.t += dt / b.dur;
        if (b.t >= 1) {
          b.t = 1;
          b.state = 2;
          job.placed++;
          job.flying.splice(i, 1);
        }
      }
      if (!job.done && job.placed >= job.blocks.length) this.finishJob(job, false);
      else if (!job.done && t > job.deadline) this.finishJob(job, true);
    }

    // Os blocos ficam mais um instante para o DOM assumir sem piscar
    const before = this.jobs.length;
    this.jobs = this.jobs.filter((j) => !j.done || t < j.lingerUntil);
    if (this.jobs.length !== before) this.dirtyView = true;
    if (this.jobs.some((j) => j.done)) busy = true;

    return busy;
  }

  private updateBuilder(a: Agent, dt: number) {
    const job = a.job;
    const next = a.queue[0];
    if (!job || job.done) return;
    if (!next) {
      a.moving = false;
      return;
    }
    const gx = job.left + next.gx;
    const gy = job.top + next.gy + this.sprite.height;
    const speed =
      a.mode === "enter" ? (job.enterSpeed ?? ENTER_SPEED) : (job.buildSpeed ?? BUILD_SPEED);
    if (!this.moveToward(a, gx, gy, speed, dt)) return;

    if (a.mode === "enter") {
      a.mode = "build";
      if (!job.saidStart) {
        job.saidStart = true;
        this.speak(a, pick("start", this.lang));
      }
    }
    a.cooldown -= dt;
    if (a.cooldown > 0) return;

    let tossed = 0;
    do {
      this.tossBlock(a, job, a.queue.shift()!);
      tossed++;
      // O agente entrega mais de um bloco da mesma letra sem sair do lugar.
    } while (job.hero && tossed < HERO_TOSS_BATCH && a.queue[0]?.gx === next.gx && a.queue[0]?.gy === next.gy);

    // Celular tem menos agentes, então cada um trabalha um pouco mais rápido
    a.cooldown = job.hero ? HERO_TOSS : (job.toss ?? (this.mobile ? 0.12 : 0.16)) * rand(0.85, 1.15);
  }

  private tossBlock(a: Agent, job: Job, next: PBlock) {
    next.state = 1;
    next.t = 0;
    if (job.loose && next.lx !== undefined && next.ly !== undefined) {
      // Remontagem: o bloco sai do montinho no chão
      next.fx = job.left + next.lx;
      next.fy = job.top + next.ly;
    } else {
      const { dy, pose } = this.agentPose(a);
      next.fx = a.x - next.w / 2;
      next.fy = a.y + dy - this.sprite.height - (pose === "stretch" ? this.sprite.px : 0) - CARRY_GAP - next.h;
    }
    const dist = Math.hypot(job.left + next.x - next.fx, job.top + next.y - next.fy);
    next.dur = job.hero ? 0.12 + dist / 1650 : 0.22 + dist / 900;
    job.flying.push(next);
  }

  private finishJob(job: Job, force: boolean, completed = true) {
    if (job.done) return;
    job.done = true;
    job.lingerUntil = completed ? now() + 0.06 : 0;
    if (force) {
      for (const b of job.blocks) b.state = 2;
      job.flying = [];
      job.placed = job.blocks.length;
    }

    const freeCap = this.mobile ? 1 : 3;
    let free = this.agents.filter((a) => a.mode === "free").length;
    const spoke = job.crew.find((a) => this.inView(a.x, a.y, 0));
    if (spoke && !force) this.speak(spoke, pick("done", this.lang));

    job.crew.forEach((a, i) => {
      a.job = null;
      a.queue = [];
      if (job.hero && force) {
        a.balloon = null;
        if (!this.inView(a.x, a.y, 0)) {
          this.agents = this.agents.filter((x) => x !== a);
          if (this.press?.a === a) this.cancelPress();
          return;
        }
      }
      // O do chão (veio remontar uma letra) volta a pé para a barra
      if (a.floorEl) {
        a.mode = "floor";
        a.returning = true;
        a.pauseUntil = 0;
        return;
      }
      if (free < freeCap) {
        free++;
        a.mode = "free";
        a.slot = this.nextSlot();
        a.tx = a.x;
        a.ty = a.y;
        a.nextIdleAt = now() + rand(1.5, 4) + i * 0.4;
      } else {
        a.mode = "exit";
        const toLeft = a.x - this.sx < this.vw / 2;
        a.tx = this.outsideX(toLeft, 30);
        a.ty = a.y;
      }
    });
    job.crew = [];
    this.dirtyView = true;
    job.onDone(completed);
  }

  private updateFree(a: Agent, dt: number, t: number) {
    const p = this.pointer;
    const slot = FOLLOW_SLOTS[a.slot % FOLLOW_SLOTS.length];

    // Ninguém mexe há um tempo: cochila onde estiver
    const idle = t - this.lastInput > FREE_SLEEP_AFTER;
    if (idle && !a.asleep && !a.moving) {
      a.asleep = true;
      a.nextZAt = t + 0.4 + a.slot * 0.7;
    } else if (!idle && a.asleep) {
      a.asleep = false;
      if (this.inView(a.x, a.y, 0)) this.speak(a, pick("wake", this.lang), 1.2);
    }
    if (a.asleep) {
      a.moving = false;
      if (t >= a.nextZAt) {
        a.zToggle = !a.zToggle;
        this.speak(a, a.zToggle ? "z" : "zzz", 1.5);
        a.nextZAt = t + 2.6;
      }
      return;
    }

    // Segue com atraso: só vai quando o cursor fica parado um tempo.
    // Enquanto o mouse se mexe, ninguém muda de rumo.
    if (p.has && t - p.movedAt > FOLLOW_DWELL + a.slot * 0.35) {
      const tx = this.clampX(p.x + slot.x * this.sprite.px);
      const ty = p.y + this.sprite.height + slot.y;
      if (Math.hypot(tx - a.tx, ty - a.ty) > 24) {
        a.tx = tx;
        a.ty = ty;
        a.following = true;
        a.arriveSay = null;
        a.nextIdleAt = t + rand(6, 10);
      }
    }

    const arrived = this.moveToward(a, a.tx, a.ty, FOLLOW_SPEED, dt);
    if (arrived) {
      if (a.following) {
        a.following = false;
        if (Math.random() < 0.3) this.speak(a, pick("follow", this.lang));
      }
      if (a.arriveSay) {
        this.speak(a, a.arriveSay);
        a.arriveSay = null;
      }
      if (t > a.nextIdleAt) this.wander(a, t);
    }

    // Ficou para trás no scroll: reaparece pela lateral da tela
    if (!this.inView(a.x, a.y, 80)) {
      if (!a.offscreenSince) a.offscreenSince = t;
      if (t - a.offscreenSince > 2 && t - this.lastScroll > 0.6) {
        const fromLeft = Math.random() < 0.5;
        a.x = this.outsideX(fromLeft, 10);
        a.y = this.sy + this.vh * rand(0.55, 0.9);
        a.tx = fromLeft ? this.sx + rand(50, 140) : this.sx + this.vw - rand(50, 140);
        a.ty = a.y;
        a.offscreenSince = 0;
        a.following = false;
      }
    } else a.offscreenSince = 0;
  }

  /** Parado há um tempo: vai até um elemento marcado ou dá uns passos. */
  private wander(a: Agent, t: number) {
    a.nextIdleAt = t + rand(5, 11);
    const perches = Array.from(document.querySelectorAll<HTMLElement>("[data-perch]"))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.top < this.vh && r.right > 0 && r.left < this.vw);

    if (perches.length && Math.random() < 0.45) {
      const { el, r } = perches[Math.floor(Math.random() * perches.length)];
      a.tx = this.clampX(this.standX(r));
      a.ty = r.top + this.sy - 1;
      const said = el.dataset[this.lang === "pt" ? "sayPt" : "sayEn"];
      a.arriveSay = said ?? null;
      return;
    }
    a.tx = this.clampX(a.x + rand(-80, 80));
    a.ty = Math.max(this.sy + 40, Math.min(this.sy + this.vh - 10, a.y + rand(-20, 20)));
    if (Math.random() < 0.12) this.speak(a, pick("idle", this.lang));
  }

  private updateFloor(a: Agent, dt: number, t: number) {
    const el = a.floorEl;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0) return;
    const inset = Math.min(this.spriteRadius, r.width / 2);
    const left = r.left + this.sx + inset;
    const right = r.right + this.sx - inset;
    const top = r.top + this.sy;

    if (a === this.oopsFloor) {
      a.y = top;
      a.moving = false;
      return;
    }

    // Voltando para a barra (depois de cair, fugir ou remontar uma letra)
    if (a.returning) {
      if (t < a.pauseUntil) {
        a.moving = false;
        return;
      }
      const gx = Math.max(left, Math.min(right, a.x));
      // Ninguém vê o caminho: chega direto
      if (!this.inView(a.x, a.y, 60) && !this.inView(gx, top, 60)) {
        a.x = gx;
        a.y = top;
      }
      if (this.moveToward(a, gx, top, 110, dt)) {
        a.returning = false;
        a.tx = a.x;
        a.pauseUntil = t + 0.6;
        if (a.backSay) {
          this.speak(a, a.backSay);
          a.backSay = null;
        }
      }
      return;
    }

    a.y = top;
    a.ty = a.y;
    if (a.x < left || a.x > right) a.x = Math.max(left, Math.min(right, a.x));

    const idle = t - this.lastInput > SLEEP_AFTER;
    if (idle && !a.asleep) {
      a.asleep = true;
      a.moving = false;
      a.nextZAt = t + 0.4;
    } else if (!idle && a.asleep) {
      a.asleep = false;
      this.speak(a, pick("wake", this.lang), 1.2);
      a.pauseUntil = t + 0.9;
    }
    if (a.asleep) {
      a.moving = false;
      if (t >= a.nextZAt) {
        a.zToggle = !a.zToggle;
        this.speak(a, a.zToggle ? "z" : "zzz", 1.5);
        a.nextZAt = t + 2.6;
      }
      return;
    }

    // Cursor encostou nele
    const p = this.pointer;
    const halfHeight = this.sprite.height / 2;
    if (
      p.has && t > a.pokeAt &&
      Math.abs(p.x - a.x) < this.sprite.width / 2 + 13 &&
      Math.abs(p.y - (a.y - halfHeight)) < halfHeight + 12
    ) {
      this.speak(a, pick("poke", this.lang));
      a.pokeAt = t + 8;
      a.pauseUntil = t + 1.4;
      a.facing = p.x >= a.x ? 1 : -1;
    }
    if (t < a.pauseUntil) {
      a.moving = false;
      return;
    }
    if (a.tx < left || a.tx > right) a.tx = rand(left, right);
    if (this.moveToward(a, a.tx, a.y, FLOOR_SPEED, dt)) {
      a.pauseUntil = t + rand(0.6, 2.8);
      a.tx = rand(left, right);
    }
  }

  /** Pendurado pela cabeça na mão: segue o ponteiro e balança como pêndulo. */
  private updateHeld(a: Agent, dt: number) {
    const px = this.pointer.cx + this.sx;
    const py = this.pointer.cy + this.sy + this.sprite.height + this.hang;
    const k = dt > 0 ? 1 / dt : 0;
    a.vx = a.vx * 0.6 + (px - a.x) * k * 0.4;
    a.vy = a.vy * 0.6 + (py - a.y) * k * 0.4;
    a.x = px;
    a.y = py;
    // Mola amortecida: o corpo fica para trás quando a mão anda
    const target = Math.max(-0.9, Math.min(0.9, a.vx * 0.003));
    a.swingV += (55 * (target - a.swing) - 4 * a.swingV) * dt;
    a.swing += a.swingV * dt;
    if (Math.abs(a.vx) > 20) a.facing = a.vx > 0 ? 1 : -1;
    a.moving = false;
    // Perninhas balançando no ar
    a.legT += dt;
    if (a.legT > 0.22) {
      a.legT = 0;
      a.leg = a.leg ? 0 : 1;
    }
  }

  /** Solto: gravidade, quique no chão ou numa letra, e volta ao que fazia. */
  private updateFall(a: Agent, dt: number, t: number) {
    if (t - this.surfacesAt > 0.5) this.collectSurfaces();
    a.vy += GRAVITY * dt;
    const prevY = a.y;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.vx *= 1 - Math.min(1, 0.6 * dt);
    const x = this.clampX(a.x);
    if (a.x !== x) {
      a.x = x;
      a.vx = -a.vx * 0.5;
    }
    a.legT += dt;
    if (a.legT > 0.1) {
      a.legT = 0;
      a.leg = a.leg ? 0 : 1;
    }
    if (a.vy <= 0) return;
    const ground = this.surfaceBelow(a.x, prevY, a.y);
    if (ground === null) {
      if (t - a.fallStart > 5) this.land(a, t); // rede de segurança
      return;
    }
    a.y = ground;
    if (a.vy > 170) {
      // Quica, cada vez mais baixo
      a.vy = -a.vy * 0.38;
      a.vx *= 0.6;
      a.squashT = 0.1;
      return;
    }
    this.land(a, t);
  }

  private land(a: Agent, t: number) {
    a.vx = 0;
    a.vy = 0;
    a.squashT = 0.12;
    a.moving = false;
    if (a.floorEl) {
      a.mode = "floor";
      a.returning = true;
      a.pauseUntil = t + 0.5;
    } else {
      a.mode = "free";
      a.tx = a.x;
      a.ty = a.y;
      a.following = false;
      a.nextIdleAt = t + rand(2, 4);
    }
  }

  /** Fugiu: corre para fora da tela, some uns segundos e volta pela mesma borda. */
  private updateFlee(a: Agent, dt: number, t: number): boolean {
    if (!a.away) {
      if (this.moveToward(a, a.tx, a.ty, FLEE_SPEED, dt)) {
        a.away = true;
        a.returnAt = t + rand(3, 5);
        a.balloon = null;
        this.dirtyView = true;
      }
      return true;
    }
    if (t < a.returnAt) return false;
    a.away = false;
    a.clicks = 0;
    const fromLeft = a.fleeSide < 0;
    a.x = this.outsideX(fromLeft, 10);
    const back = pick("volta", this.lang);
    if (a.floorEl) {
      a.y = a.floorEl.getBoundingClientRect().top + this.sy;
      a.mode = "floor";
      a.returning = true;
      a.pauseUntil = 0;
      a.backSay = back;
    } else {
      a.y = this.sy + this.vh * rand(0.55, 0.85);
      a.mode = "free";
      a.tx = fromLeft ? this.sx + rand(50, 140) : this.sx + this.vw - rand(50, 140);
      a.ty = a.y;
      a.following = false;
      a.arriveSay = back;
      a.nextIdleAt = t + 4;
    }
    return true;
  }

  private moveToward(a: Agent, tx: number, ty: number, speed: number, dt: number): boolean {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) {
      a.x = tx;
      a.y = ty;
      a.moving = false;
      return true;
    }
    const step = Math.min(dist, speed * dt);
    a.x += (dx / dist) * step;
    a.y += (dy / dist) * step;
    if (Math.abs(dx) > 0.5) a.facing = dx > 0 ? 1 : -1;
    a.moving = true;
    a.legT += dt;
    if (a.legT > 0.12) {
      a.legT = 0;
      a.leg = a.leg ? 0 : 1;
    }
    return false;
  }

  private spawn(x: number, y: number): Agent {
    const a: Agent = {
      x,
      y,
      tx: x,
      ty: y,
      facing: 1,
      leg: 0,
      legT: 0,
      moving: false,
      blinkIn: rand(1, 5),
      blinking: 0,
      mode: "free",
      job: null,
      queue: [],
      cooldown: 0,
      balloon: null,
      slot: 0,
      following: false,
      nextIdleAt: 0,
      arriveSay: null,
      offscreenSince: 0,
      floorEl: null,
      asleep: false,
      zToggle: false,
      nextZAt: 0,
      pauseUntil: 0,
      pokeAt: 0,
      clicks: 0,
      clickAt: 0,
      lastSaid: "",
      jumpT: 0,
      squashT: 0,
      angryUntil: 0,
      vx: 0,
      vy: 0,
      swing: 0,
      swingV: 0,
      fallStart: 0,
      returning: false,
      away: false,
      fleeSide: 1,
      returnAt: 0,
      backSay: null,
      oopsTarget: null,
    };
    this.agents.push(a);
    return a;
  }

  private nextSlot(): number {
    const used = new Set(this.agents.filter((a) => a.mode === "free").map((a) => a.slot));
    let s = 0;
    while (used.has(s)) s++;
    return s;
  }

  private speak(a: Agent, text: string, life = 2.4) {
    if (!this.bf.font) this.balloonFont();
    const font = this.bf.font;
    this.ctx.font = font;
    const width = Math.ceil(this.ctx.measureText(text).width);
    const balloon = { text, age: 0, life, width, font };
    a.balloon = balloon;
    a.lastSaid = text;
    return balloon;
  }

  /** Fala de um grupo, sem repetir a última que esse agente disse. */
  private sayKey(a: Agent, key: Parameters<typeof pick>[0], life?: number) {
    this.speak(a, pick(key, this.lang, a.lastSaid), life);
  }

  /**
   * Tamanho do texto do balão. A Silkscreen desenha numa grade de 1/8 do
   * corpo; o tamanho é escolhido para cada pixel da fonte cair num número
   * inteiro de pixels do aparelho (senão borra). Alvo: ~14 px no desktop,
   * ~12 px no celular. Entre os tamanhos nítidos (k·8/dpr), fica com o mais
   * perto do alvo que não seja menor que o mínimo; no empate, o maior.
   * dpr 1 → 16 px · dpr 1,25 → 12,8 · dpr 1,5 → 16 · dpr 2 → 16 (desktop).
   */
  private balloonFont() {
    const d = this.dpr;
    const target = this.mobile ? 12 : 14;
    const min = this.mobile ? 11 : 12.5;
    let k = Math.max(1, Math.ceil((min * d) / 8));
    const next = (k + 1) * 8 / d;
    if (Math.abs(next - target) <= Math.abs((k * 8) / d - target)) k++;
    const size = (k * 8) / d;
    const font = `${size}px ${this.font}`;
    this.ctx.font = font;
    const cap = this.ctx.measureText("H").actualBoundingBoxAscent;
    this.bf = { font, size, u: k / d, capH: cap > 0 ? cap : size * 0.625 };
  }

  private inView(x: number, y: number, margin: number) {
    return (
      x > this.sx - margin - this.spriteRadius &&
      x < this.sx + this.vw + margin + this.spriteRadius &&
      y > this.sy - margin &&
      y < this.sy + this.vh + margin + this.sprite.height + this.sprite.px
    );
  }

  private get spriteRadius() {
    return this.sprite.width / 2 + this.sprite.px;
  }

  private get hang() {
    return HANG_GAP + this.sprite.px;
  }

  private standX(r: DOMRect) {
    const inset = Math.min(this.spriteRadius, r.width / 2);
    return this.sx + rand(r.left + inset, r.right - inset);
  }

  private outsideX(left: boolean, gap: number) {
    const inset = this.spriteRadius + gap;
    return this.sx + (left ? -inset : this.vw + inset);
  }

  private clampX(x: number) {
    const inset = Math.min(this.spriteRadius, this.vw / 2);
    return Math.max(this.sx + inset, Math.min(this.sx + this.vw - inset, x));
  }

  // ── desenho ──────────────────────────────────────────────────────

  private visibleHeroLoader(): Agent | null {
    const a = this.heroLoading?.agent;
    return a && this.inView(a.x, a.y, 0) ? a : null;
  }

  /** Mantém os links legíveis quando um agente cruza a área de ações do hero. */
  private clipHeroActions() {
    const controls = document.querySelectorAll<HTMLElement>(
      "[data-hero-intro='done'] [data-perch], [data-hero-intro='building'] [data-hero-built][data-perch]",
    );
    if (!controls.length) return;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.rect(0, 0, this.vw, this.vh);
    controls.forEach((el) => {
      if (el.style.pointerEvents === "none") return;
      const r = el.getBoundingClientRect();
      if (r.width && r.height && r.bottom > 0 && r.top < this.vh) {
        ctx.rect(r.left - 2, r.top - 2, r.width + 4, r.height + 4);
      }
    });
    ctx.clip("evenodd");
  }

  private draw() {
    const ctx = this.ctx;
    const d = this.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (this.prevDirty) {
      const [x0, y0, x1, y1] = this.prevDirty;
      ctx.clearRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const mark = (x: number, y: number, w: number, h: number) => {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x + w > x1) x1 = x + w;
      if (y + h > y1) y1 = y + h;
    };
    const snap = (v: number) => Math.round(v * d) / d;
    const sx = this.sx;
    const sy = this.sy;
    const t = now();
    const loader = this.visibleHeroLoader();
    const { px, width, height } = this.sprite;
    ctx.imageSmoothingEnabled = false;

    if (this.heroLoading) {
      const { agent, floor, start, duration } = this.heroLoading;
      const r = floor.getBoundingClientRect();
      const from = r.left + Math.min(this.spriteRadius, r.width / 2);
      const fade = Math.min(1, Math.max(0, 1 - (t - start - duration) / 0.2));
      const trail = Math.min(54, agent.x - sx - from) * fade;
      for (let gap = 0; gap < trail; gap += 6) {
        const x = agent.x - sx - this.spriteRadius - gap;
        const y = agent.y - sy - height / 2 - (gap % 5);
        const size = gap < 28 ? 3 : 2;
        ctx.fillStyle = this.pal.block[4 - Math.floor(gap / 20)];
        ctx.fillRect(snap(x), snap(y), size, size);
        mark(x, y, size, size);
      }
    }

    // Durante a abertura, as outras obras seguem no motor enquanto o canvas mostra o carregador.
    for (const job of loader ? [] : this.jobs) {
      const left = job.left - sx;
      const top = job.top - sy;
      for (const b of job.blocks) {
        if (b.state === 0 && job.loose && b.lx !== undefined && b.ly !== undefined) {
          // Letra desmontada: o bloco cai (com aceleração) até o montinho
          const k = Math.min(1, (t - job.t0) / (b.drop ?? 0.4));
          const x = left + b.x + (b.lx - b.x) * k;
          const y = top + b.y + (b.ly - b.y) * k * k;
          if (x > this.vw || y > this.vh || x + b.w < 0 || y + b.h < 0) continue;
          ctx.fillStyle = b.color;
          const X = snap(x);
          const Y = snap(y);
          ctx.fillRect(X, Y, snap(x + b.w) - X, snap(y + b.h) - Y);
          mark(x, y, b.w, b.h);
          continue;
        }
        if (b.state !== 2) continue;
        const x = left + b.x;
        const y = top + b.y;
        if (x > this.vw || y > this.vh || x + b.w < 0 || y + b.h < 0) continue;
        ctx.fillStyle = b.color;
        const X = snap(x);
        const Y = snap(y);
        ctx.fillRect(X, Y, snap(x + b.w) - X, snap(y + b.h) - Y);
        mark(x, y, b.w, b.h);
      }
      for (const b of job.flying) {
        // O bloco voa com a cor com que vai assentar
        ctx.fillStyle = b.color;
        const p = 1 - (1 - b.t) * (1 - b.t);
        const tx = left + b.x;
        const ty = top + b.y;
        const fx = b.fx - sx;
        const fy = b.fy - sy;
        const arc = 14 + Math.abs(ty - fy) * 0.15;
        const x = fx + (tx - fx) * p;
        const y = fy + (ty - fy) * p - arc * Math.sin(Math.PI * b.t);
        ctx.fillRect(snap(x), snap(y), b.w, b.h);
        mark(x, y, b.w, b.h);
      }
    }

    if (this.oops) this.drawHeroAssembly(this.oops, d, snap, mark);
    if (this.heroIntro && !loader) this.drawHeroAssembly(this.heroIntro, d, snap, mark);

    ctx.save();
    if (!loader) this.clipHeroActions();
    // Agentes. `heads` guarda o topo de cada um para o balão.
    const heads = new Map<Agent, number>();
    for (const a of loader ? [loader] : this.agents) {
      if (a.mode === "flee" && a.away) continue;
      if (!this.inView(a.x, a.y, 20)) continue;
      const angry = t < a.angryUntil;

      if (a.mode === "held") {
        // Pendurado: gira em volta da mão, em degraus de ~5° (cara de pixel)
        const hx = snap(a.x - sx);
        const hy = snap(a.y - sy - height - this.hang);
        const ang = Math.round(a.swing / 0.09) * 0.09;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(ang);
        drawAgent(
          ctx,
          -width / 2,
          this.hang,
          { facing: a.facing, leg: a.leg, eyesClosed: false, pose: "stretch", angry },
          this.pal,
          px,
        );
        ctx.restore();
        const reach = Math.hypot(width / 2, height + this.hang);
        mark(hx - reach, hy - reach, 2 * reach, 2 * reach);
        const cos = Math.cos(ang);
        const top = Math.min(HANG_GAP * cos, (height + this.hang) * cos) - Math.abs(Math.sin(ang)) * width / 2;
        heads.set(a, hy + Math.min(0, top));
        continue;
      }

      const { dy, pose } = this.agentPose(a);
      const x = snap(a.x - sx - width / 2);
      const y = snap(a.y - sy - height + dy);
      const carry = this.carryBlock(a);
      drawAgent(
        ctx,
        x,
        y,
        {
          facing: a.facing,
          leg: a.moving || a.mode === "fall" ? a.leg : 0,
          eyesClosed: !angry && (a.asleep || a.blinking > 0),
          carry: a.mode === "crew" ? undefined : carry,
          pose,
          angry,
        },
        this.pal,
        px,
      );
      const top = y - (pose === "stretch" ? px : 0) - (carry ? CARRY_GAP + carry.h : 0);
      const inset = Math.max(pose === "squash" ? px : 0, ((carry?.w ?? 0) - width) / 2);
      mark(x - inset, top, width + 2 * inset, y + height - top);
      heads.set(a, top);
    }

    // Balões por cima de tudo. Tudo em múltiplos de `u` (um pixel da fonte),
    // com origem alinhada ao pixel do aparelho: borda, cauda e texto nítidos.
    if (!this.bf.font) this.balloonFont();
    const { font, u, capH } = this.bf;
    ctx.font = font;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    const textH = Math.max(u, Math.round(capH / u) * u);
    for (const a of this.agents) {
      const b = a.balloon;
      const head = heads.get(a);
      if (!b || head === undefined) continue;
      if (b.font !== font) {
        b.width = Math.ceil(ctx.measureText(b.text).width);
        b.font = font;
      }
      const w = Math.ceil(b.width / u) * u + 8 * u;
      const h = textH + 6 * u;
      const ax = a.x - sx;
      const by = snap(Math.min(this.vh - h - 4, head - 4 * u - h));
      if (by < 4) continue;
      const bx = snap(Math.max(4, Math.min(this.vw - w - 4, ax - w / 2)));
      ctx.fillStyle = this.pal.line;
      ctx.fillRect(bx, by, w, h);
      ctx.fillStyle = this.pal.card;
      ctx.fillRect(bx + u, by + u, w - 2 * u, h - 2 * u);
      // Cauda em degraus apontando para o agente
      const tx = snap(Math.max(bx + 2 * u, Math.min(bx + w - 5 * u, ax - 1.5 * u)));
      ctx.fillStyle = this.pal.line;
      ctx.fillRect(tx, by + h - u, 3 * u, 2 * u);
      ctx.fillRect(tx + u, by + h + u, u, u);
      ctx.fillStyle = this.pal.card;
      ctx.fillRect(tx + u, by + h - u, u, u);
      // Datilografa o texto
      const shown = b.text.slice(0, Math.ceil(b.age * 40));
      ctx.fillStyle = this.pal.fg;
      ctx.fillText(shown, bx + 4 * u, by + 3 * u + textH);
      mark(bx, by, w, h + 2 * u);
    }

    ctx.restore();
    this.prevDirty = x1 > x0 ? [x0, y0, x1, y1] : null;
  }
}

/** Divide os blocos em `n` filas contíguas, cortando só entre partes. */
function partition(blocks: PBlock[], n: number): PBlock[][] {
  const queues: PBlock[][] = Array.from({ length: n }, () => []);
  const target = blocks.length / n;
  let k = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const prev = blocks[i - 1];
    const newGroup = !prev || prev.group !== b.group;
    if (newGroup && k < n - 1 && queues[k].length >= target) k++;
    queues[k].push(b);
  }
  // Se as partes forem poucas e grandes, divide as filas mais longas ao meio
  for (let i = 0; i < n; i++) {
    if (queues[i].length) continue;
    let longest = 0;
    for (let j = 1; j < n; j++) if (queues[j].length > queues[longest].length) longest = j;
    const q = queues[longest];
    if (q.length < 2) break;
    queues[i] = q.splice(Math.floor(q.length / 2));
  }
  return queues;
}

const TAU = Math.PI * 2;

/** Repete o `settle` da letra, sem o atraso em cascata da montagem. */
function replaySettle(el: HTMLElement) {
  el.style.animationDelay = "0ms";
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
}

/**
 * Junta blocos numa grade de `size` px (um bloco por célula ocupada, com a
 * cor do primeiro). `size` menor ou igual ao bloco original: devolve igual.
 */
function coarsen(specs: BlockSpec[], size: number): BlockSpec[] {
  if (!specs.length || size <= specs[0].w * 1.05) return specs;
  const cells = new Map<string, BlockSpec>();
  for (const b of specs) {
    const cx = Math.floor((b.x + b.w / 2) / size);
    const cy = Math.floor((b.y + b.h / 2) / size);
    const key = `${cx},${cy}`;
    if (!cells.has(key)) cells.set(key, { ...b, x: cx * size, y: cy * size, w: size, h: size });
  }
  return Array.from(cells.values());
}

/** Bloco solto do OOPS: gravidade, arrasto, quique nas paredes e no chão. */
function stepLoose(
  b: OBlock,
  dt: number,
  drag: number,
  minX: number,
  maxX: number,
  minY: number,
  floorY: number,
) {
  b.vy += OOPS_GRAVITY * dt;
  b.vx *= drag;
  b.vy *= drag;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.rot += b.vr * dt;
  if (b.x < minX) {
    b.x = minX;
    b.vx = Math.abs(b.vx) * 0.5;
  } else if (b.x + b.w > maxX) {
    b.x = maxX - b.w;
    b.vx = -Math.abs(b.vx) * 0.5;
  }
  if (b.y < minY) {
    b.y = minY;
    b.vy = Math.abs(b.vy) * 0.4;
  }
  if (b.y + b.h >= floorY) {
    b.y = floorY - b.h;
    if (b.vy > 140) {
      b.vy = -b.vy * 0.32;
      b.vx *= 0.7;
      b.vr *= 0.5;
    } else {
      b.vy = 0;
      b.vx *= 0.85;
      b.vr *= 0.7;
      if (Math.abs(b.vx) < 12) {
        // Deitou no chão
        b.rest = true;
        b.vr = 0;
        b.rot = Math.round(b.rot / (Math.PI / 2)) * (Math.PI / 2);
      }
    }
  }
}

/** Os blocos convergem para a mão, acompanham o agente e se abrem na entrega. */
function oopsPos(b: OBlock): { x: number; y: number; k: number } {
  if (b.t < 1) {
    const k = 1 - (1 - b.t) ** 2;
    return { x: b.fx + (b.cx - b.fx) * k, y: b.fy + (b.cy - b.fy) * k, k };
  }
  const k = Math.max(0, b.t - 2);
  return {
    x: b.cx + (b.hx - b.cx) * k,
    y: b.cy + (b.hy - b.cy) * k - 12 * Math.sin(Math.PI * k),
    k: 1,
  };
}

function isImageLike(el: Element): el is HTMLImageElement | HTMLCanvasElement | HTMLVideoElement {
  return (
    el instanceof HTMLImageElement ||
    el instanceof HTMLCanvasElement ||
    el instanceof HTMLVideoElement
  );
}
