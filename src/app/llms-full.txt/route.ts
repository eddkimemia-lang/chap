import { buildLlmsFull } from "@/lib/llms";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** llms-full.txt — full machine-readable catalogue, deals, guides, FAQs and policies for AI assistants. */
export async function GET() {
  const text = await buildLlmsFull();
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Language": "en-KE",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "index, follow",
      Link: `<${siteUrl()}/llms-full.txt>; rel="canonical"`,
    },
  });
}
