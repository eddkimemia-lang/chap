import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getStaticPage } from "@/lib/static-pages";
import { RichContent } from "./RichContent";
import { ContentSidebar } from "./ContentSidebar";
import { formatDate } from "@/lib/utils";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

const PAGE_PATHS: Record<string, string> = {
  about: "/about",
  shipping: "/shipping",
  returns: "/returns",
  privacy: "/privacy",
  terms: "/terms",
};

/** Renders a CMS ContentPage by slug, falling back to built-in policy content when the page is not in the database. */
export async function ContentPageShell({ slug, allowFallback = true }: { slug: string; allowFallback?: boolean }) {
  const fallback = getStaticPage(slug);
  let page: { title: string; body: string; updatedAt: Date } | null = null;
  try {
    page = await db.contentPage.findUnique({ where: { slug }, select: { title: true, body: true, updatedAt: true } });
  } catch {
    page = null;
  }

  if (!page && !(allowFallback && fallback)) notFound();

  const settings = await getSettings();
  const rawBody = page?.body ?? fallback!.body;
  const body = rawBody
    .replaceAll("{{returnWindowDays}}", String(settings.returnWindowDays))
    .replaceAll("{{supportEmail}}", settings.supportEmail)
    .replaceAll("{{supportPhone}}", settings.supportPhone);
  const title = page?.title ?? fallback!.title;
  const currentPath = PAGE_PATHS[slug] ?? `/l/${slug}`;

  return (
    <div className="pb-12">
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-content.jpg" variant="hero" />
        <div className="container-chap relative py-10 sm:py-12">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-sun-400">CHAP Help &amp; Information</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">{title}</h1>
          {fallback?.description && <p className="mt-2 max-w-2xl text-sm text-ink-200">{fallback.description}</p>}
        </div>
      </section>

      <div className="container-chap relative -mt-4">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
          <article className="min-w-0 rounded-3xl border border-ink-100 bg-white p-6 shadow-pop sm:p-10">
            <RichContent content={body} />
            {page && (
              <p className="mt-8 border-t border-ink-100 pt-4 text-xs text-ink-400">Last updated {formatDate(page.updatedAt)}</p>
            )}
          </article>
          <ContentSidebar currentPath={currentPath} />
        </div>
      </div>
    </div>
  );
}
