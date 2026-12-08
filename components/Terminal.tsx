"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLang } from "@/components/LanguageProvider";
import { useSecrets } from "@/components/Secrets";
import { usePixel } from "@/components/pixel/PixelProvider";
import { pick, type PhraseKey } from "@/components/pixel/phrases";
import { agentMove, emptyBoard, render, winner, type Board } from "@/components/tictactoe";
import { PROFILE, type Lang } from "@/lib/content";
import { PORTAL_BI, PROJECTS } from "@/lib/projects";

type Tone = "in" | "out" | "dim" | "accent" | "err" | "agent";
interface Line {
  id: number;
  text: string;
  tone: Tone;
}

type Mode =
  | { k: "cmd" }
  | { k: "name" }
  | { k: "email"; name: string }
  | { k: "msg"; name: string; email: string }
  | { k: "confirm"; name: string; email: string; msg: string }
  | { k: "ttt"; board: Board };

const TONE: Record<Tone, string> = {
  in: "text-fg",
  out: "text-muted",
  dim: "text-dim",
  accent: "text-accent",
  err: "text-alert",
  agent: "text-accent",
};

const tr = (lang: Lang, pt: string, en: string) => (lang === "pt" ? pt : en);

export function Terminal() {
  const { lang } = useLang();
  const { engine, reduced } = usePixel();
  const { unlock } = useSecrets();
  const [lines, setLines] = useState<Line[]>([]);
  const [mode, setMode] = useState<Mode>({ k: "cmd" });
  const [value, setValue] = useState("");
  const [matrix, setMatrix] = useState(false);
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [fallback, setFallback] = useState("");
  const nextId = useRef(0);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const history = useRef<string[]>([]);
  const histPos = useRef(-1);

  const T = (pt: string, en: string) => tr(lang, pt, en);

  const print = (items: (string | [string, Tone])[], tone: Tone = "out") => {
    setLines((prev) => {
      const add = items.map((it) => {
        const [text, t] = typeof it === "string" ? [it, tone] : it;
        return { id: nextId.current++, text, tone: t };
      });
      // Mantém o terminal leve
      return [...prev, ...add].slice(-120);
    });
  };

  const agent = (key: PhraseKey) => {
    const text = pick(key, lang);
    engine?.say(text);
    print([[`${T("agente", "agent")}> ${text.toLowerCase()}`, "agent"]]);
  };

  // Boas-vindas (e de novo ao trocar o idioma)
  useEffect(() => {
    setLines([]);
    setMode({ k: "cmd" });
    print(
      [
        T("Olá. Este terminal funciona de verdade.", "Hi. This terminal actually works."),
        [T("Digite help ou use os botões abaixo.", "Type help or use the buttons below."), "dim"],
      ],
      "out",
    );
  }, [lang]); // só o idioma reinicia a sessão

  // Rola só o terminal, nunca a página
  useEffect(() => {
    const b = bodyRef.current;
    if (b) b.scrollTop = b.scrollHeight;
  }, [lines, mode]);

  const focus = () => inputRef.current?.focus({ preventScroll: true });

  const prompt = (() => {
    switch (mode.k) {
      case "cmd":
        return T("visitante@raphael:~$", "guest@raphael:~$");
      case "name":
        return T("nome>", "name>");
      case "email":
        return "email>";
      case "msg":
        return T("recado>", "note>");
      case "confirm":
        return "[Y/n]>";
      case "ttt":
        return T("jogada (1-9)>", "move (1-9)>");
    }
  })();

  // ── comandos ──────────────────────────────────────────────────────

  const help = () =>
    print([
      T("comandos:", "commands:"),
      `  help      ${T("esta lista", "this list")}`,
      `  whoami    ${T("quem é o Raphael", "who Raphael is")}`,
      `  projetos  ${T("o que eu construí", "what I built")}`,
      `  email     ${T("meu e-mail", "my email")}`,
      `  github    ${T("abre meu GitHub", "opens my GitHub")}`,
      `  recado    ${T("escrever um recado", "write a note")}`,
      `  matrix    ${T("experimente", "try it")}`,
      `  clear     ${T("limpa a tela", "clears the screen")}`,
      ["", "dim"],
      [T("tem mais coisa escondida.", "there is more hidden."), "dim"],
    ]);

  const startNote = () => {
    setFallback("");
    setMode({ k: "name" });
    print([[T("Vamos escrever um recado. Seu nome:", "Let's write a note. Your name:"), "accent"]]);
  };

  const startGame = () => {
    unlock("velha");
    const board = emptyBoard();
    setMode({ k: "ttt", board });
    print([
      [T("Jogo da velha. Você é X. Eu sou O.", "Tic-tac-toe. You are X. I am O."), "accent"],
      ...render(board),
      [T("digite 1 a 9. q para sair.", "type 1 to 9. q to quit."), "dim"],
    ]);
    agent("tttMove");
  };

  const runCmd = (raw: string) => {
    const cmd = raw.trim().toLowerCase();
    const [head] = cmd.split(/\s+/);
    switch (head) {
      case "":
        return;
      case "help":
      case "ajuda":
      case "?":
        return help();
      case "whoami":
        return print([
          `${PROFILE.name}. ${T("Engenheiro de IA em", "AI engineer in")} ${PROFILE.location[lang]}.`,
          `${T("Hoje", "Now")}: ${PROFILE.jobTitle[lang]}`,
          T(
            "Construo sistemas com LLMs e agentes sobre dados reais de negócio.",
            "I build systems with LLMs and agents on real business data.",
          ),
        ]);
      case "projetos":
      case "projects":
        return print([
          `* ${PORTAL_BI.title[lang]} · ${PORTAL_BI.metrics[0].value} ${PORTAL_BI.metrics[0].label[lang]}`,
          ...PROJECTS.map((p) => `* ${p.title[lang]} · ${p.metric.value}`),
          [T("detalhes na seção Projetos, logo acima.", "details in the Projects section above."), "dim"],
        ]);
      case "email":
      case "e-mail":
        return print([
          [PROFILE.email, "accent"],
          [T("ou digite recado para escrever daqui.", "or type note to write from here."), "dim"],
        ]);
      case "github":
        print([[`${T("abrindo", "opening")} ${PROFILE.github}`, "accent"]]);
        window.open(PROFILE.github, "_blank", "noopener,noreferrer");
        return;
      case "recado":
      case "note":
        return startNote();
      case "clear":
      case "cls":
        setLines([]);
        return;
      case "matrix":
        unlock("matrix");
        print([[T("a matrix também é feita de blocos.", "the matrix is made of blocks too."), "accent"]]);
        if (!reduced) setMatrix(true);
        return;
      case "sudo":
        unlock("sudo");
        return print([
          [T("permissão negada.", "permission denied."), "err"],
          [T("este incidente será reportado ao agente.", "this incident will be reported to the agent."), "dim"],
        ]);
      case "play":
      case "jogar":
      case "velha":
        return startGame();
      default:
        return print([
          [`${T("comando não encontrado", "command not found")}: ${head}. ${T("digite help", "type help")}`, "err"],
        ]);
    }
  };

  const runGame = (raw: string, board: Board) => {
    const v = raw.trim().toLowerCase();
    if (v === "q" || v === "sair" || v === "quit" || v === "exit") {
      setMode({ k: "cmd" });
      print([[T("desistiu. anotado.", "gave up. noted."), "dim"]]);
      agent("tttWin");
      return;
    }
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 9 || board[n - 1]) {
      print([[T("casa inválida. escolha um número livre de 1 a 9.", "invalid square. pick a free number from 1 to 9."), "err"]]);
      return;
    }
    const b = [...board];
    b[n - 1] = "X";
    let result = winner(b);
    if (!result) {
      b[agentMove(b)] = "O";
      result = winner(b);
    }
    print(render(b));
    if (!result) {
      setMode({ k: "ttt", board: b });
      if (Math.random() < 0.35) agent("tttMove");
      return;
    }
    setMode({ k: "cmd" });
    if (result === "X") {
      unlock("vitoria");
      print([[T("você venceu.", "you won."), "accent"]]);
      agent("tttLose");
    } else if (result === "O") {
      print([[T("eu venci.", "I won."), "accent"]]);
      agent("tttWin");
    } else {
      print([[T("empate.", "draw."), "accent"]]);
      agent("tttDraw");
    }
    print([[T("digite play para jogar de novo.", "type play to go again."), "dim"]]);
  };

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (sending.current) return;
    const raw = value;
    setValue("");
    print([[`${prompt} ${raw}`, "in"]]);
    if (raw.trim() && mode.k === "cmd") {
      history.current = [raw, ...history.current].slice(0, 30);
      histPos.current = -1;
    }

    switch (mode.k) {
      case "cmd":
        return runCmd(raw);
      case "name": {
        const name = raw.trim();
        if (!name) return print([[T("nome vazio. tenta de novo:", "empty name. try again:"), "err"]]);
        setMode({ k: "email", name });
        return print([[T("Seu e-mail para resposta:", "Your reply email:"), "accent"]]);
      }
      case "email": {
        const email = raw.trim();
        if (!/^[^\s@<>,;:]+@[^\s@<>,;:]+\.[^\s@<>,;:]+$/.test(email)) return print([[T("Confira o endereço de e-mail.", "Check your email address."), "err"]]);
        setMode({ k: "msg", name: mode.name, email });
        return print([[T("Mensagem (uma linha):", "Message (one line):"), "accent"]]);
      }
      case "msg": {
        const msg = raw.trim();
        if (!msg) return print([[T("recado vazio. escreve algo:", "empty note. write something:"), "err"]]);
        setMode({ k: "confirm", name: mode.name, email: mode.email, msg });
        return print([
          [`${T("Enviar para", "Send to")} ${PROFILE.email}? [Y/n]`, "accent"],
          [T("enter confirma.", "enter confirms."), "dim"],
        ]);
      }
      case "confirm": {
        const v = raw.trim().toLowerCase();
        if (!["", "y", "yes", "s", "sim"].includes(v)) {
          setMode({ k: "cmd" });
          setFallback("");
          return print([[T("Envio cancelado.", "Send cancelled."), "dim"]]);
        }
        sending.current = true;
        setPending(true);
        setFallback("");
        print([[T("Enviando…", "Sending…"), "dim"]]);
        try {
          const response = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: mode.name, email: mode.email, message: mode.msg }),
          });
          if (response.status !== 204) throw new Error("contact");
          setMode({ k: "cmd" });
          print([[T("O iCloud aceitou seu recado. Obrigado!", "iCloud accepted your note. Thank you!"), "accent"]]);
        } catch {
          const subject = encodeURIComponent(T("Recado pelo portfólio", "Portfolio note"));
          const body = encodeURIComponent(`${mode.msg}\n\n${mode.name} · ${mode.email}`);
          setFallback(`mailto:${PROFILE.email}?subject=${subject}&body=${body}`);
          print([[T("Não consegui confirmar o envio. Enter tenta de novo, ou use o app de e-mail abaixo.", "Could not confirm sending. Press Enter to retry or use your email app below."), "err"]]);
        } finally {
          sending.current = false;
          setPending(false);
        }
        return;
      }
      case "ttt":
        return runGame(raw, mode.board);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape" && mode.k !== "cmd") {
      setMode({ k: "cmd" });
      setValue("");
      print([[T("cancelado.", "cancelled."), "dim"]]);
      return;
    }
    if (mode.k !== "cmd") return;
    if (e.key === "ArrowUp" && history.current.length) {
      e.preventDefault();
      histPos.current = Math.min(history.current.length - 1, histPos.current + 1);
      setValue(history.current[histPos.current]);
    } else if (e.key === "ArrowDown" && histPos.current >= 0) {
      e.preventDefault();
      histPos.current -= 1;
      setValue(histPos.current >= 0 ? history.current[histPos.current] : "");
    }
  };

  const button = (label: string, run: () => void, primary = false) => (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        print([[`${prompt} ${label.toLowerCase()}`, "in"]]);
        run();
        focus();
      }}
      className={`btn-pixel text-[14px] ${primary ? "" : "is-ghost"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="term flex min-w-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-[13px] text-muted">
        <span aria-hidden className="flex gap-1">
          <span className="h-2 w-2 bg-line2" />
          <span className="h-2 w-2 bg-line2" />
          <span className="h-2 w-2 bg-accent" />
        </span>
        <span>{T("terminal", "terminal")}</span>
      </div>

      <div
        ref={bodyRef}
        onClick={focus}
        className="read relative h-[300px] overflow-y-auto p-3 text-[14px] leading-relaxed sm:h-[360px] lg:p-4"
      >
        <div role="log" aria-live="polite" aria-label={T("Saída do terminal", "Terminal output")}>
          {lines.map((l) => (
            <p key={l.id} className={`line-in whitespace-pre-wrap break-words ${TONE[l.tone]}`}>
              {l.text || " "}
            </p>
          ))}
        </div>

        <form onSubmit={submit} className="terminal-prompt relative mt-1 flex flex-wrap items-baseline gap-x-2">
          <label htmlFor="term-input" className="text-accent">
            {prompt}
          </label>
          <span aria-hidden className="whitespace-pre-wrap break-all text-fg">
            {value}
            <span className="cursor-blink text-accent">▋</span>
          </span>
          <input
            id="term-input"
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKey}
            aria-label={T("Comando do terminal", "Terminal command")}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            disabled={pending}
            maxLength={mode.k === "name" ? 100 : mode.k === "email" ? 254 : 500}
            // 16px evita o zoom automático do iOS ao focar
            className="absolute inset-0 h-full w-full cursor-text text-[16px] opacity-0"
          />
        </form>

        {fallback && mode.k === "confirm" && <a href={fallback} className="link-u block py-3 text-sm">{T("Abrir app de e-mail com este recado", "Open this note in your email app")}</a>}
        {matrix ? <MatrixRain onDone={() => setMatrix(false)} /> : null}
      </div>

      <div className="flex flex-wrap gap-3 border-t border-line p-3">
        {button(T("Escrever recado", "Write a note"), startNote, true)}
        {button(T("Ajuda", "Help"), help)}
      </div>
    </div>
  );
}

/** Chuva de caracteres por 4 s, só dentro do terminal. */
function MatrixRain({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const c = ref.current;
    const parent = c?.parentElement;
    const ctx = c?.getContext("2d");
    if (!c || !parent || !ctx) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    c.width = w;
    c.height = h;
    c.style.top = `${parent.scrollTop}px`;
    const size = 12;
    const cols = Math.ceil(w / size);
    const drops = Array.from({ length: cols }, () => Math.random() * -20);
    const glyphs = "01アイウエオカキクケコ<>/{}[]=+*";
    const start = performance.now();
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      if (t - start > 4000) {
        doneRef.current();
        return;
      }
      raf = requestAnimationFrame(tick);
      if (t - last < 50) return;
      last = t;
      ctx.fillStyle = "rgba(15,17,14,0.25)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#39d353";
      ctx.font = `${size}px monospace`;
      drops.forEach((y, i) => {
        ctx.fillText(glyphs[Math.floor(Math.random() * glyphs.length)], i * size, y * size);
        drops[i] = y * size > h && Math.random() > 0.95 ? 0 : y + 1;
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute left-0" />;
}
