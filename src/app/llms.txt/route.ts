import { buildLlmsIndex } from "@/lib/llms";

export const dynamic = "force-dynamic";

/** llms.txt — concise, LLM-friendly store overview with links (https://llmstxt.org). */
export async function GET() {
  const text = await buildLlmsIndex();
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
