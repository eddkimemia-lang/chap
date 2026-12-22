import Link from "next/link";
import type { ReactNode } from "react";

/** Render inline **bold**, *italic* and [label](url) markup. */
function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;
    if (token.startsWith("**")) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("[")) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (m) {
        const label = m[1];
        const href = m[2];
        if (href.startsWith("/")) {
          nodes.push(
            <Link key={key} href={href}>
              {label}
            </Link>,
          );
        } else {
          nodes.push(
            <a key={key} href={href} target="_blank" rel="noopener noreferrer">
              {label}
            </a>,
          );
        }
      } else {
        nodes.push(token);
      }
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; text: string };

function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;

  const flushPara = () => {
    if (para.length) {
      blocks.push({ type: "p", text: para.join(" ") });
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({ type: list.type, items: list.items });
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h2", text: line.slice(2).trim() });
    } else if (line.startsWith("> ")) {
      flushPara();
      flushList();
      blocks.push({ type: "quote", text: line.slice(2).trim() });
    } else if (/^[-*]\s+/.test(line)) {
      flushPara();
      if (!list || list.type !== "ul") {
        flushList();
        list = { type: "ul", items: [] };
      }
      list.items.push(line.replace(/^[-*]\s+/, ""));
    } else if (/^\d+\.\s+/.test(line)) {
      flushPara();
      if (!list || list.type !== "ol") {
        flushList();
        list = { type: "ol", items: [] };
      }
      list.items.push(line.replace(/^\d+\.\s+/, ""));
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

/** Lightweight, dependency-free renderer for the simple markdown used in blog posts and content pages. */
export function SimpleMarkdown({ content, className = "prose-chap" }: { content: string; className?: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const key = `b-${i}`;
        if (b.type === "h2") return <h2 key={key}>{inline(b.text, key)}</h2>;
        if (b.type === "h3") return <h3 key={key}>{inline(b.text, key)}</h3>;
        if (b.type === "p") return <p key={key}>{inline(b.text, key)}</p>;
        if (b.type === "quote")
          return (
            <blockquote key={key} className="rounded-r-xl border-l-4 border-brand-500 bg-brand-50/60 px-4 py-3 text-sm font-medium text-ink-700">
              {inline(b.text, key)}
            </blockquote>
          );
        if (b.type === "ul")
          return (
            <ul key={key}>
              {b.items.map((it, j) => (
                <li key={j}>{inline(it, `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        return (
          <ol key={key}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it, `${key}-${j}`)}</li>
            ))}
          </ol>
        );
      })}
    </div>
  );
}
