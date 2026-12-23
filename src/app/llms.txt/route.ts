import { buildLlmsIndex } from "@/lib/llms";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** llms.txt — concise, LLM-friendly store overview with links (https://llmstxt.org). */
export async function GET() {
  const text = await buildLlmsIndex();
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Language": "en-KE",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "index, follow",
      Link: `<${siteUrl()}/llms.txt>; rel="canonical"`,
    },
  });
}
