import type { Metadata } from "next";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ProjectsIndex } from "@/components/ProjectsIndex";

export const metadata: Metadata = {
  title: "Projetos · Raphael Estanislau",
  description:
    "Estudos de caso de três módulos do Portal de BI do Grupo Shoulder, com um copiloto de IA para CRM, análise operacional omnichannel e inteligência de mercado.",
  alternates: { canonical: "/projetos" },
};

export default function Page() {
  const dir = join(process.cwd(), "public", "videos");
  const videos = existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((file) => file.isFile() && file.name.endsWith(".mp4"))
        .map((file) => file.name.slice(0, -4))
    : [];

  return <ProjectsIndex videos={videos} />;
}
