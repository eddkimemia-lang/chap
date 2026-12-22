import { isRichHtml, sanitizeRichHtml } from "@/lib/rich-text";
import { SimpleMarkdown } from "./SimpleMarkdown";

/**
 * Renders a blog/article/CMS body: sanitised rich HTML for posts saved in the
 * admin editor, or the Markdown renderer for the legacy seeded guides.
 */
export function RichContent({ content, className = "prose-chap" }: { content: string; className?: string }) {
  if (isRichHtml(content)) {
    return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }} />;
  }
  return <SimpleMarkdown content={content} className={className} />;
}
