"use client";

import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { Projects } from "@/components/Projects";
import { YearInBlocks } from "@/components/YearInBlocks";

/**
 * Home em blocos: hero, projetos, sobre (ficha), um ano em blocos e
 * contato. O rodapé com os segredos vem do layout.
 *
 * `videos` lista os slugs com public/videos/<slug>.mp4, decidido no servidor.
 */
export function Home({ videos }: { videos: string[] }) {
  return (
    <>
      <Hero />
      <Projects videos={videos} />
      <About />
      <YearInBlocks />
      <Contact />
    </>
  );
}
