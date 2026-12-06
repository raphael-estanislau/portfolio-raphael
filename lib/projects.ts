import type { Bi } from "@/lib/content";

/**
 * Cards de projeto da home (seção Projetos) e do índice /projetos.
 *
 * Fonte de verdade: docs/projetos-fonte.md. Todo número aqui está lá, e o
 * que é estimativa está dito como estimativa. Nada de nome de marca cliente
 * além do que lib/cases.ts já publica.
 */

export type PreviewArtName =
  | "portal"
  | "chat"
  | "sentiment"
  | "reports"
  | "agents"
  | "pipeline"
  | "market";

export interface ProjectMetric {
  value: string;
  label: Bi;
}

export interface ProjectCard {
  /** Também é o nome do vídeo: public/videos/<slug>.mp4 */
  slug: string;
  title: Bi;
  /** Uma linha: o problema de negócio. */
  problem: Bi;
  metric: ProjectMetric;
  /** Observação curta abaixo da métrica (ex.: estimativa). */
  note?: Bi;
  stack: string[];
  /** Página de caso, quando existe. */
  caseSlug?: string;
  art: PreviewArtName;
  /** Rótulo da prévia para leitor de tela. */
  previewLabel: Bi;
}

export interface FeaturedProject extends Omit<ProjectCard, "metric" | "note"> {
  kicker: Bi;
  metrics: ProjectMetric[];
  /** Módulos do produto; `anchor` aponta para o card na mesma seção. */
  modules: { label: Bi; anchor?: string }[];
}

export const PORTAL_BI: FeaturedProject = {
  slug: "portal-bi",
  kicker: { pt: "Produto guarda-chuva", en: "Umbrella product" },
  title: { pt: "Portal de BI", en: "BI Portal" },
  problem: {
    pt: "Um portal no estilo Qlik Sense com login único, catálogo de painéis e acesso por setor e marca. Os outros projetos desta seção são módulos dele ou rodam sobre a mesma base.",
    en: "A Qlik Sense style portal with single sign-on, a dashboard catalog and access by department and brand. The other projects in this section are modules inside it or run on the same data.",
  },
  metrics: [
    { value: "17", label: { pt: "painéis no catálogo", en: "dashboards in the catalog" } },
    { value: "38", label: { pt: "arquivos de teste (Vitest)", en: "test files (Vitest)" } },
  ],
  modules: [
    { label: { pt: "Copiloto de CRM", en: "CRM Copilot" }, anchor: "copiloto-crm" },
    { label: { pt: "Voz do Cliente", en: "Voice of the Customer" }, anchor: "voz-do-cliente" },
    { label: { pt: "Operação omnichannel", en: "Omnichannel operations" }, anchor: "operacao-omnichannel" },
    { label: { pt: "Oriba Intelligence", en: "Oriba Intelligence" }, anchor: "oriba-intelligence" },
    { label: { pt: "Paleta de comandos", en: "Command palette" } },
    { label: { pt: "Login único", en: "Single sign-on" } },
  ],
  stack: ["Next.js", "TypeScript", "PostgreSQL", "Vitest", "Railway"],
  art: "portal",
  previewLabel: {
    pt: "Prévia em pixel art do portal: trilho lateral, busca e catálogo de painéis",
    en: "Pixel art preview of the portal: side rail, search and dashboard catalog",
  },
};

export const PROJECTS: ProjectCard[] = [
  {
    slug: "copiloto-crm",
    title: { pt: "Copiloto de CRM", en: "CRM Copilot" },
    problem: {
      pt: "Analistas perguntam sobre CRM em linguagem natural e recebem resposta com evidências e, se pedirem, um plano de audiência validado.",
      en: "Analysts ask CRM questions in plain language and get an answer with evidence and, on request, a validated audience plan.",
    },
    metric: {
      value: "2.000",
      label: {
        pt: "contatos no máximo por plano de audiência, limite do contrato em Zod",
        en: "contacts at most per audience plan, a limit in the Zod contract",
      },
    },
    stack: ["TypeScript", "Next.js", "Express", "Prisma", "BigQuery", "Zod", "OpenAI"],
    caseSlug: "copiloto-crm",
    art: "chat",
    previewLabel: {
      pt: "Prévia em pixel art de um chat com fontes e gráfico",
      en: "Pixel art preview of a chat with sources and a chart",
    },
  },
  {
    slug: "voz-do-cliente",
    title: { pt: "Voz do Cliente", en: "Voice of the Customer" },
    problem: {
      pt: "Comentários de pesquisa viram sentimento e motivo recorrente, classificados por LLM, que o CX analisa por loja, canal e período.",
      en: "Survey comments become sentiment and recurring reasons, classified by an LLM, that CX can slice by store, channel and period.",
    },
    metric: {
      value: "18.758",
      label: {
        pt: "linhas de NPS classificadas com gpt-4.1-nano desde 07/07/2026",
        en: "NPS rows classified with gpt-4.1-nano since 07/07/2026",
      },
    },
    note: {
      pt: "Comentário sem rótulo fica como não classificado, nunca como neutro.",
      en: "An unlabeled comment stays unclassified, never neutral.",
    },
    stack: ["TypeScript", "Express", "Next.js", "BigQuery"],
    art: "sentiment",
    previewLabel: {
      pt: "Prévia em pixel art de barras de sentimento com faixa de não classificado",
      en: "Pixel art preview of sentiment bars with an unclassified band",
    },
  },
  {
    slug: "cx-reports",
    title: { pt: "CX Reports", en: "CX Reports" },
    problem: {
      pt: "A integração que gera relatórios visuais de atendimento e os envia ao Chat está homologada. A ativação dos envios recorrentes em produção está pendente.",
      en: "The integration that generates visual support reports and sends them to Chat has been validated. Recurring delivery in production is pending activation.",
    },
    metric: {
      value: "0",
      label: {
        pt: "mensagens duplicadas no teste de repetição (3 PNGs em uma mensagem)",
        en: "duplicate messages in the repeat test (3 PNGs in one message)",
      },
    },
    note: {
      pt: "Economia estimada de 6h40 a 20h por mês. É estimativa, não medida.",
      en: "Estimated savings of 6h40 to 20h a month. An estimate, not a measurement.",
    },
    stack: ["Python", "FastAPI", "Pillow", "PostgreSQL", "BigQuery", "Apps Script"],
    art: "reports",
    previewLabel: {
      pt: "Prévia em pixel art de três relatórios lado a lado",
      en: "Pixel art preview of three reports side by side",
    },
  },
  {
    slug: "orquestracao-agentes",
    title: { pt: "Orquestração de agentes", en: "Agent orchestration" },
    problem: {
      pt: "Coordenar implementação, investigação e revisão em várias frentes sem perder o registro das decisões.",
      en: "Coordinate implementation, investigation and review across several fronts without losing track of decisions.",
    },
    metric: {
      value: "8 min 55 s",
      label: {
        pt: "para uma auditoria completa numa execução registrada. Tempo daquela execução, sem medida de ganho",
        en: "for a full audit in one logged run. That run's time, not a productivity gain",
      },
    },
    stack: ["PowerShell", "Claude CLI", "Codex", "Kiro CLI"],
    art: "agents",
    previewLabel: {
      pt: "Prévia em pixel art de um coordenador e dois agentes executores",
      en: "Pixel art preview of one coordinator and two worker agents",
    },
  },
  {
    slug: "operacao-omnichannel",
    title: { pt: "Operação omnichannel", en: "Omnichannel operations" },
    problem: {
      pt: "Uma visão consistente de pedidos e recusas por marca, loja e horário, com carga validada antes de substituir dados.",
      en: "A consistent view of orders and rejections by brand, store and hour, with the load validated before any data is replaced.",
    },
    metric: {
      value: "6",
      label: {
        pt: "tabelas de pedidos e recusas, 3 marcas, mês corrente e anterior",
        en: "order and rejection tables, 3 brands, current and previous month",
      },
    },
    stack: ["Node.js", "TypeScript", "BigQuery", "Express", "Next.js", "Vitest"],
    caseSlug: "operacao-omnichannel",
    art: "pipeline",
    previewLabel: {
      pt: "Prévia em pixel art de um pipeline com validação e seis tabelas",
      en: "Pixel art preview of a pipeline with validation and six tables",
    },
  },
  {
    slug: "oriba-intelligence",
    title: { pt: "Oriba Intelligence", en: "Oriba Intelligence" },
    problem: {
      pt: "Dados de redes sociais, concorrência e precificação numa plataforma só, migrando de Flask para Next.js sem quebrar o contrato no BigQuery.",
      en: "Social, competitor and pricing data in one platform, migrating from Flask to Next.js without breaking the BigQuery contract.",
    },
    metric: {
      value: "332",
      label: { pt: "testes na suíte do Flask legado", en: "tests in the legacy Flask suite" },
    },
    stack: ["Next.js", "Express", "TypeScript", "BigQuery", "Python", "Flask"],
    caseSlug: "oriba-intelligence",
    art: "market",
    previewLabel: {
      pt: "Prévia em pixel art de duas séries num gráfico de linha",
      en: "Pixel art preview of two series on a line chart",
    },
  },
];

/** Inventário da ficha: projeto e um número verificável de cada um. */
export const INVENTORY: { item: Bi; value: string; unit: Bi }[] = [
  { item: { pt: "Portal de BI", en: "BI Portal" }, value: "17", unit: { pt: "painéis", en: "dashboards" } },
  { item: { pt: "Voz do Cliente", en: "Voice of the Customer" }, value: "18.758", unit: { pt: "linhas classificadas", en: "classified rows" } },
  { item: { pt: "Oriba Intelligence", en: "Oriba Intelligence" }, value: "332", unit: { pt: "testes no legado", en: "legacy tests" } },
  { item: { pt: "CX Reports", en: "CX Reports" }, value: "33/33", unit: { pt: "testes do Apps Script", en: "Apps Script tests" } },
  { item: { pt: "Operação omnichannel", en: "Omnichannel operations" }, value: "6", unit: { pt: "tabelas validadas", en: "validated tables" } },
  { item: { pt: "Copiloto de CRM", en: "CRM Copilot" }, value: "30 min", unit: { pt: "de cache padrão", en: "default cache" } },
];
