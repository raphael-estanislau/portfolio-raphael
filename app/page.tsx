import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Home } from "@/components/Home";

/** Slugs com vídeo de prévia em public/videos/<slug>.mp4 (lido no build). */
function videoSlugs(): string[] {
  const dir = join(process.cwd(), "public", "videos");
  if (!existsSync(dir)) return [];
  try {
    return readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith(".mp4"))
      .map((f) => f.slice(0, -4));
  } catch {
    return [];
  }
}

export default function Page() {
  return <Home videos={videoSlugs()} />;
}
