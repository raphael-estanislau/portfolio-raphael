import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Paleta "blocos". Os tokens antigos foram remapeados para ela, para
        // as rotas de caso (app/projetos/*) seguirem coerentes até a onda 2.
        // Valores fixos (não var()) para os modificadores de opacidade
        // continuarem funcionando; a fonte da verdade é app/globals.css.
        bg: "#0C0D0B",
        fg: "#ECEEE6",
        muted: "#9A9F92",
        dim: "#62665C",
        accent: "var(--accent)",
        void: "#0C0D0B",
        ink: "#10120F",
        card: "#1A1C18",
        card2: "#20231E",
        line: "#2A2D27",
        line2: "#3E4238",
        text: "#ECEEE6",
        text2: "#C2C6B9",
        text3: "#9A9F92",
        text4: "#62665C",
        // Estados de dado. Existem porque os sistemas distinguem
        // ausente de zero, e a interface precisa dizer isso.
        ok: "#5FBF8C",
        warn: "#D6A448",
        alert: "#DD6A5C",
        // Verde de dado (grafo, gráficos, métricas). Nunca para destaque.
        hint: "#39D353",
        data: "#39D353",
      },
      fontFamily: {
        // Silkscreen para títulos e rótulos (pixel/display). Texto longo e
        // mockups usam a monospace de leitura (read/mono/sans).
        pixel: ["var(--font-pixel)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ["var(--font-pixel)", "ui-monospace", "monospace"],
        read: ["var(--font-read)", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        sans: ["var(--font-read)", "ui-monospace", "monospace"],
        mono: ["var(--font-read)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      maxWidth: {
        col: "880px",
        content: "78rem",
        prose2: "38rem",
      },
      letterSpacing: {
        widest2: "0.22em",
        tightest: "-0.035em",
      },
      keyframes: {
        rise: {
          "0%": { opacity: "0", transform: "translateY(14px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        rise: "rise 0.7s cubic-bezier(0.22,1,0.36,1) both",
        marquee: "marquee 38s linear infinite",
        blink: "blink 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
