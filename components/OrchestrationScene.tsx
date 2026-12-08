"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { AgentStatic } from "@/components/pixel/PixelProvider";
import styles from "./OrchestrationScene.module.css";

export function OrchestrationScene() {
  const { lang } = useLang();
  const pt = lang === "pt";
  const ref = useRef<HTMLElement>(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setRun(n => n + 1);
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return (
    <figure ref={ref} className={styles.scene}>
      <div key={run} className={run ? styles.play : undefined}>
        <div className={styles.lead}><AgentStatic /><strong>{pt ? "Coordenador" : "Coordinator"}</strong></div>
        <div className={styles.wires} aria-hidden="true"><i /><i /></div>
        <div className={styles.team}>
          {[pt ? "Investigar" : "Investigate", pt ? "Implementar" : "Implement"].map(task => (
            <div key={task}><AgentStatic /><span>{task}</span></div>
          ))}
        </div>
      </div>
      <figcaption className="read mt-4 text-sm text-muted">{pt ? "O coordenador distribui as tarefas. Os agentes devolvem evidências e alterações para revisão." : "The coordinator assigns tasks. The agents return findings and changes for review."}</figcaption>
      <button type="button" className="link-u min-h-11 text-xs" onClick={() => setRun(n => n + 1)}>{pt ? "↻ Rever execução" : "↻ Replay run"}</button>
    </figure>
  );
}
