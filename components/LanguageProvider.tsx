"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { UI, type Lang } from "@/lib/content";

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  t: (typeof UI)["pt"];
}

const Ctx = createContext<LangCtx | null>(null);

function readSavedLang(): Lang {
  const fromDom = document.documentElement.dataset.lang;
  if (fromDom === "en" || fromDom === "pt") return fromDom;
  try {
    const saved = window.localStorage.getItem("lang");
    if (saved === "en" || saved === "pt") return saved;
  } catch {
    /* ignore */
  }
  return "pt";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [preference, setLangState] = useState<Lang | null>(null);
  const lang = preference ?? "pt";

  useEffect(() => {
    setLangState(readSavedLang());
  }, []);

  useEffect(() => {
    if (!preference) return;
    document.documentElement.lang = preference === "pt" ? "pt-BR" : "en";
    document.documentElement.dataset.lang = preference;
    try {
      window.localStorage.setItem("lang", preference);
    } catch {
      // A troca de idioma também funciona quando o storage está indisponível.
    }
  }, [preference]);

  const setLang = (l: Lang) => setLangState(l);
  const toggle = () => setLangState((p) => (p === "pt" ? "en" : "pt"));

  return (
    <Ctx.Provider value={{ lang, setLang, toggle, t: UI[lang] }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLang() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}
