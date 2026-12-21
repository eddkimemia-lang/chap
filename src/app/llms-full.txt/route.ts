import { buildLlmsFull } from "@/lib/llms";

export const dynamic = "force-dynamic";

/** llms-full.txt — full machine-readable catalogue, FAQs and policy summary for AI assistants. */
export async function GET() {
  const text = await buildLlmsFull();
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
