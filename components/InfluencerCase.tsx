"use client";

import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { AgentStatic } from "@/components/pixel/PixelProvider";
import styles from "./InfluencerCase.module.css";

const partnerships = [
  { name: ["Editorial", "Editorial"], coupon: 8400, link: 5100, overlap: 1500, fee: 4000, media: 1000 },
  { name: ["Lançamento", "Launch"], coupon: 3200, link: 1800, overlap: 800, fee: 5000, media: 1000 },
  { name: ["Coleção cápsula", "Capsule collection"], coupon: 4400, link: 1900, overlap: 300, fee: 4500, media: 1500 },
];

export function InfluencerCase() {
  const { lang } = useLang();
  const pt = lang === "pt";
  const [selection, select] = useState(0);
  const [run, replay] = useState(0);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!scene.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        replay(n => n + 1);
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, []);
  const p = partnerships[selection];
  const sales = p.coupon + p.link - p.overlap;
  const spend = p.fee + p.media;
  const locale = pt ? "pt-BR" : "en-US";
  const money = (n: number) => n.toLocaleString(locale, { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const multiple = (sales / spend).toLocaleString(locale, { maximumFractionDigits: 2 }) + "×";
  const rows = [
    [pt ? "Vendas com cupom" : "Coupon sales", money(p.coupon)],
    [pt ? "Vendas pelo link" : "Referral sales", money(p.link)],
    [pt ? "Pedidos nos dois grupos" : "Orders in both groups", "−" + money(p.overlap)],
    [pt ? "Cachê + mídia" : "Fee + paid media", money(p.fee) + " + " + money(p.media)],
  ];
  return (
    <article id="influenciadoras" className="card-pixel mt-8 scroll-mt-8 p-4 sm:p-8">
      <p className="tag-pixel">{pt ? "Portal BI · Influenciadoras" : "BI Portal · Influencers"}</p>
      <h2 className="mt-3 max-w-3xl text-2xl leading-tight sm:text-4xl">{pt ? "Essa parceria pagou o investimento?" : "Did this partnership cover its cost?"}</h2>
      <p className="read mt-3 text-muted">{pt ? "Explore três parcerias com dados ilustrativos." : "Explore three partnerships using illustrative data."}</p>
      <div className="my-5 flex flex-wrap gap-2">
        {partnerships.map((item, i) => <button key={item.name[0]} type="button" className="chip-pixel min-h-11 aria-pressed:!border-accent aria-pressed:!text-accent"
          aria-pressed={i === selection} onClick={() => select(i)}>{item.name[pt ? 0 : 1]}</button>)}
      </div>
      <div className={styles.ledger}>
        <div className="min-w-0">
          <dl>{rows.map(([label, value]) => <div key={label} className="read flex flex-wrap justify-between gap-x-3 border-b border-line py-2 text-sm"><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}</dl>
        </div>
        <div aria-live="polite" aria-atomic="true" className={styles.result}>
          <span className="metric text-4xl sm:text-5xl">{multiple}</span>
          <p className="read mt-2 text-sm">{pt ? "Receita atribuída / investimento" : "Attributed revenue / investment"}</p>
          <div className={styles.comparison}>
            {[
              { label: pt ? "Receita" : "Revenue", value: sales },
              { label: pt ? "Investimento" : "Spend", value: spend },
            ].map(row => <div key={row.label}>
              <p className="read flex justify-between gap-2 text-xs"><span>{row.label}</span><span>{money(row.value)}</span></p>
              <span className={styles.bar} aria-hidden="true"><i style={{ transform: `scaleX(${row.value / Math.max(sales, spend)})` }} /></span>
            </div>)}
          </div>
          <p className="read mt-3 text-sm">{pt ? (sales >= spend ? "A receita cobre o investimento na parceria." : "A receita fica abaixo do investimento na parceria.") : (sales >= spend ? "Revenue covers partnership spend." : "Revenue falls short of partnership spend.")}</p>
        </div>
      </div>
      <p className="read mt-3 text-xs text-muted">{pt ? "O cálculo compara receita e investimento. Para medir lucro, também seria preciso descontar o custo dos produtos e as demais despesas." : "This compares sales with spend. Measuring profit also requires product costs and other expenses."}</p>
      <div ref={scene} className={styles.stage}>
        <ol key={run} className={run ? styles.play : undefined}>
          {["API", "BigQuery", "Portal BI"].map((name, i) => <li key={name}>
            <div className={styles.workbench} aria-hidden="true">
              <div className={styles.worker}><AgentStatic /><i /></div>
              <div className={styles.artifact}>{Array.from({ length: i === 0 ? 3 : 6 }, (_, j) => <b key={j} />)}</div>
            </div>
            <strong>{name}</strong>
            <p className="read text-xs text-muted">{(pt ? ["Capturar pedido", "Unificar vendas", "Exibir retorno"] : ["Fetch order", "Unify sales", "Show return"])[i]}</p>
          </li>)}
        </ol>
      </div>
      <button type="button" className="link-u my-3 min-h-11 text-xs" onClick={() => replay(n => n + 1)}>{pt ? "↻ Rever construção" : "↻ Replay build"}</button>
      <details className="border-t border-line pt-3">
        <summary className="cursor-pointer py-2">{pt ? "Como funciona a atribuição" : "How attribution works"}</summary>
        <p className="read mt-2 max-w-3xl text-sm leading-relaxed text-muted">{pt ? "No módulo real, cruzo pedidos com cupom e conversões pelo link da influenciadora no GA4. O BigQuery consolida a receita contando cada pedido uma vez. Comparo esse total com o cachê registrado na Grapa e a mídia paga por anúncio. O cachê está ligado à campanha, então o painel calcula o retorno por período. Aqui, os custos de cada parceria são fictícios para você explorar o cálculo." : "In the live module I combine coupon orders with GA4 referral conversions. BigQuery consolidates revenue, counting each order once. I compare that total with Grapa fees and paid spend by ad. Fees belong to campaigns, so the live dashboard reports return by period. Here, each partnership has fictional costs so you can explore the calculation."}</p>
      </details>
    </article>
  );
}
