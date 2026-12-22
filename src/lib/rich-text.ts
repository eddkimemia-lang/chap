/**
 * Shared helpers for the rich-text blog/content editor.
 *
 * Articles may be stored either as legacy Markdown (seeded guides) or as
 * sanitised HTML produced by the admin rich-text editor. These helpers keep
 * editing, word counts, rendering and sanitisation consistent on both server
 * and client.
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "h2",
  "h3",
  "h4",
  "strong",
  "em",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "code",
  "pre",
  "hr",
]);

const VOID_TAGS = new Set(["br", "hr"]);

const TAG_ALIASES: Record<string, string> = {
  b: "strong",
  i: "em",
  strike: "s",
  del: "s",
  div: "p",
  h1: "h2",
  h5: "h3",
  h6: "h3",
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return "";
      }
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      try {
        return String.fromCodePoint(Number(dec));
      } catch {
        return "";
      }
    });
}

function safeHref(raw: string): string | null {
  const href = decodeEntities(raw).trim();
  if (!href) return null;
  if (/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(href)) return href;
  return null;
}

function externalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/** True when a stored body contains rich HTML markup rather than plain Markdown. */
export function isRichHtml(value: string): boolean {
  return /<\/?(?:p|div|h[1-6]|ul|ol|li|blockquote|strong|b|em|i|u|s|strike|a|br|code|pre|hr)\b[^>]*>/i.test(value);
}

function inlineMarkdown(text: string): string {
  const nodes: string[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(escapeHtml(text.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith("**")) {
      nodes.push(`<strong>${escapeHtml(token.slice(2, -2))}</strong>`);
    } else if (token.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = link ? safeHref(link[2]) : null;
      if (link && href) {
        nodes.push(
          `<a href="${escapeHtml(href)}"${externalHref(href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>${escapeHtml(link[1])}</a>`,
        );
      } else {
        nodes.push(escapeHtml(token));
      }
    } else {
      nodes.push(`<em>${escapeHtml(token.slice(1, -1))}</em>`);
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(escapeHtml(text.slice(last)));
  return nodes.join("");
}

/** Convert the legacy lightweight Markdown into editor-ready HTML. */
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  if (isRichHtml(markdown)) return sanitizeRichHtml(markdown);

  const blocks: string[] = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(`<p>${inlineMarkdown(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(`<${list.type}>${list.items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join("")}</${list.type}>`);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      blocks.push(`<h3>${inlineMarkdown(line.slice(4).trim())}</h3>`);
    } else if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push(`<h2>${inlineMarkdown(line.slice(3).trim())}</h2>`);
    } else if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      blocks.push(`<h2>${inlineMarkdown(line.slice(2).trim())}</h2>`);
    } else if (line.startsWith("> ")) {
      flushParagraph();
      flushList();
      blocks.push(`<blockquote>${inlineMarkdown(line.slice(2).trim())}</blockquote>`);
    } else if (/^[-*]\s+/.test(line)) {
      flushParagraph();
      if (!list || list.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(line.replace(/^[-*]\s+/, ""));
    } else if (/^\d+\.\s+/.test(line)) {
      flushParagraph();
      if (!list || list.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(line.replace(/^\d+\.\s+/, ""));
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  return blocks.join("");
}

/**
 * Allow-list HTML sanitiser for content authored in the rich-text editor.
 * Keeps semantic formatting and safe links, normalises editor quirks
 * (`div`, `b`, `i`) and escapes everything else.
 */
export function sanitizeRichHtml(input: string): string {
  if (!input) return "";
  const tokens = input.match(/<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+|</g) ?? [];
  const output: string[] = [];
  const stack: string[] = [];

  const closeUntil = (index: number) => {
    while (stack.length > index) output.push(`</${stack.pop()}>`);
  };

  for (const token of tokens) {
    if (token.startsWith("<!--")) continue;

    if (token.startsWith("</")) {
      const m = /^<\/\s*([a-zA-Z0-9]+)\s*>$/.exec(token);
      if (!m) continue;
      const raw = m[1].toLowerCase();
      const tag = TAG_ALIASES[raw] ?? raw;
      if (!ALLOWED_TAGS.has(tag) || VOID_TAGS.has(tag)) continue;
      const index = stack.lastIndexOf(tag);
      if (index === -1) continue;
      closeUntil(index);
      continue;
    }

    if (token.startsWith("<")) {
      const m = /^<([a-zA-Z][a-zA-Z0-9]*)([\s\S]*?)\/?>$/.exec(token);
      if (!m) {
        // Lone/malformed angle brackets are rendered as text.
        output.push(escapeHtml(token));
        continue;
      }
      const raw = m[1].toLowerCase();
      const attrs = m[2] ?? "";
      const tag = TAG_ALIASES[raw] ?? raw;
      if (!ALLOWED_TAGS.has(tag)) continue;

      if (tag === "a") {
        const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(attrs);
        const href = hrefMatch ? safeHref(hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "") : null;
        if (!href) continue;
        output.push(
          `<a href="${escapeHtml(href)}"${externalHref(href) ? ' target="_blank" rel="noopener noreferrer"' : ""}>`,
        );
        stack.push("a");
        continue;
      }

      output.push(`<${tag}>`);
      if (!VOID_TAGS.has(tag)) stack.push(tag);
      continue;
    }

    output.push(escapeHtml(decodeEntities(token)));
  }

  closeUntil(0);
  return output.join("").trim();
}

/** Plain text for word counts, reading time and excerpts. */
export function contentToPlainText(content: string): string {
  if (!content) return "";
  if (isRichHtml(content)) {
    const blockSpaced = content.replace(/<\/?(?:p|div|h[1-6]|li|ul|ol|blockquote|br|hr|pre)[^>]*>/gi, " ");
    return decodeEntities(blockSpaced.replace(/<[^>]+>/g, ""))
      .replace(/\s+/g, " ")
      .trim();
  }
  return decodeEntities(content)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>#]/g, "")
    .replace(/^\s*(?:[-+]\s+|\d+\.\s+)/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(content: string): number {
  const text = contentToPlainText(content);
  return text ? text.split(/\s+/).length : 0;
}

export function readingMinutes(content: string): number {
  return Math.max(1, Math.round(countWords(content) / 200));
}

/** Title-case/sentence helper for meta fields is intentionally left to authors. */
export function sanitizeKeywordList(raw: string): string | null {
  const keywords = [...new Set(raw.split(",").map((k) => k.trim()).filter(Boolean))].slice(0, 12);
  return keywords.length ? keywords.join(", ") : null;
}
