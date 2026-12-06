import type { DiagramStep, StepKind } from "@/lib/cases";
import type { Lang } from "@/lib/content";

/**
 * Diagrama de fluxo vertical, em blocos.
 *
 * A decisão visual que importa: o passo do modelo é invertido, claro sobre
 * escuro. O argumento dos estudos de caso é que o modelo é UM passo cercado
 * de código determinístico, e o diagrama precisa dizer isso antes de
 * qualquer parágrafo. Controle usa a cor de destaque; dado não aparece aqui.
 */

const KIND_STYLE: Record<StepKind, { box: string; tag: string; title: string; body: string }> = {
  input: { box: "border-line2 bg-bg", tag: "text-dim", title: "text-fg", body: "text-muted" },
  app: { box: "border-line2 border-l-4 border-l-muted bg-card", tag: "text-muted", title: "text-fg", body: "text-muted" },
  guard: { box: "border-line2 border-l-4 border-l-accent bg-card", tag: "text-accent", title: "text-fg", body: "text-muted" },
  model: { box: "border-fg bg-fg", tag: "text-bg/60", title: "text-bg", body: "text-bg/75" },
  output: { box: "border-line2 bg-card2", tag: "text-dim", title: "text-fg", body: "text-muted" },
};

const KIND_TAG: Record<StepKind, Record<Lang, string>> = {
  input: { pt: "entrada", en: "input" },
  app: { pt: "aplicação", en: "application" },
  guard: { pt: "controle", en: "control" },
  model: { pt: "modelo", en: "model" },
  output: { pt: "saída", en: "output" },
};

export function Diagram({
  steps,
  lang,
  label,
  legend,
}: {
  steps: DiagramStep[];
  lang: Lang;
  label: string;
  legend: { title: string; app: string; model: string; guard: string };
}) {
  return (
    <figure>
      <ol aria-label={label}>
        {steps.map((step, i) => {
          const style = KIND_STYLE[step.kind];
          const last = i === steps.length - 1;
          return (
            <li key={i}>
              <div className={`border px-4 py-3.5 sm:px-5 ${style.box}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h4 className={`read text-[14px] font-medium leading-snug ${style.title}`}>
                    {step.label[lang]}
                  </h4>
                  <span className={`text-[13px] ${style.tag}`}>{KIND_TAG[step.kind][lang]}</span>
                </div>
                {step.detail ? (
                  <p className={`read mt-2 text-[13px] leading-relaxed ${style.body}`}>
                    {step.detail[lang]}
                  </p>
                ) : null}
              </div>
              {!last ? (
                <div aria-hidden className="flex h-5 justify-center">
                  <span className="w-[4px] bg-line2" />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <figcaption className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[13px] text-muted">
        <span>{legend.title}</span>
        <span className="read flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-1 bg-muted" />
          {legend.app}
        </span>
        <span className="read flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-1 bg-accent" />
          {legend.guard}
        </span>
        {steps.some((step) => step.kind === "model") ? (
          <span className="read flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-3 bg-fg" />
            {legend.model}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
