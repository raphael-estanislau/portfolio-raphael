import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import type { ContributionDay, ContributionsPayload } from "@/lib/contributions";

/**
 * Contribuições do GitHub do último ano, buscadas no servidor.
 *
 * A rota é dinâmica. O Data Cache guarda o calendário validado por um dia.
 */
export const dynamic = "force-dynamic";

const SOURCE = "https://github-contributions-api.jogruber.de/v4/raphael-estanislau?y=last";
const CACHE_SECONDS = 86400;
const DAY_MS = 86_400_000;
const SOURCE_TIMEOUT_MS = 5_000;

function parse(json: unknown): ContributionsPayload {
  const list = json && typeof json === "object"
    ? (json as { contributions?: unknown }).contributions
    : null;
  if (!Array.isArray(list) || list.length < 7 || list.length > 366) {
    throw new Error("invalid calendar length");
  }
  const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
  // Tolera a virada do dia entre o servidor e o calendário de origem.
  const earliest = today - 366 * DAY_MS;
  const latest = today + DAY_MS;
  const seen = new Set<string>();
  const days: ContributionDay[] = [];
  let total = 0;
  for (const d of list) {
    if (!d || typeof d !== "object") throw new Error("invalid contribution");
    const { date, count, level } = d as Record<string, unknown>;
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("invalid contribution date");
    }
    const timestamp = Date.parse(`${date}T00:00:00Z`);
    if (
      !Number.isFinite(timestamp) ||
      timestamp < earliest ||
      timestamp > latest ||
      new Date(timestamp).toISOString().slice(0, 10) !== date ||
      seen.has(date)
    ) {
      throw new Error("invalid or duplicate contribution date");
    }
    if (
      typeof count !== "number" || !Number.isSafeInteger(count) || count < 0 ||
      typeof level !== "number" || !Number.isInteger(level) || level < 0 || level > 4
    ) {
      throw new Error("invalid contribution count or level");
    }
    seen.add(date);
    total += count;
    days.push({ date, count, level: level as ContributionDay["level"] });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const span = Date.parse(days[days.length - 1].date) - Date.parse(days[0].date);
  if (!Number.isSafeInteger(total) || span !== (days.length - 1) * DAY_MS) {
    throw new Error("invalid total or calendar span");
  }
  return { total, days };
}

const getContributions = unstable_cache(
  async () => {
    const res = await fetch(SOURCE, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return parse(await res.json());
  },
  [SOURCE],
  { revalidate: CACHE_SECONDS },
);

export async function GET() {
  try {
    const body = await getContributions();
    return NextResponse.json(body, {
      headers: { "Cache-Control": `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=3600` },
    });
  } catch {
    return NextResponse.json(
      { error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
