import { describe, expect, it } from "vitest";
import {
  contentToPlainText,
  countWords,
  isRichHtml,
  markdownToHtml,
  readingMinutes,
  sanitizeKeywordList,
  sanitizeRichHtml,
} from "@/lib/rich-text";

describe("rich text conversion", () => {
  it("converts legacy markdown to structured editor HTML", () => {
    const html = markdownToHtml(`## Heading

A paragraph with **bold**, *italic* and a [link](/deals).

- One
- Two

1. First
2. Second

> A helpful quote`);
    expect(html).toContain("<h2>Heading</h2>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain('<a href="/deals">link</a>');
    expect(html).toContain("<ul><li>One</li><li>Two</li></ul>");
    expect(html).toContain("<ol><li>First</li><li>Second</li></ol>");
    expect(html).toContain("<blockquote>A helpful quote</blockquote>");
  });

  it("does not turn unsafe markdown links into anchors", () => {
    const html = markdownToHtml("[click](javascript:alert(1))");
    expect(html).not.toContain("<a ");
    expect(html).toContain("javascript:alert(1)");
  });

  it("sanitises admin HTML while keeping allowed formatting", () => {
    const dirty = [
      '<h2 onclick="evil()">Title</h2>',
      "<p>Hello <strong>world</strong> <b>bold</b> <i>italic</i></p>",
      "<div><br></div>",
      '<a href="https://example.com/?a=1&b=2" onmouseover="x()">External</a>',
      '<a href="/category/tvs">Internal</a>',
      '<a href="javascript:alert(1)">Bad</a>',
      "<script>alert(1)</script>",
      "<img src=x onerror=alert(1)>",
      "<span style=\"color:red\">Kept text</span>",
    ].join("");
    const clean = sanitizeRichHtml(dirty);
    expect(clean).toContain("<h2>Title</h2>");
    expect(clean).toContain("<strong>world</strong>");
    expect(clean).toContain("<strong>bold</strong>");
    expect(clean).toContain("<em>italic</em>");
    expect(clean).toContain("<p><br></p>");
    expect(clean).toContain('<a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">External</a>');
    expect(clean).toContain('<a href="/category/tvs">Internal</a>');
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("<img");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("onmouseover");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain("Bad");
    expect(clean).toContain("Kept text");
  });

  it("balances unclosed tags and escapes stray characters", () => {
    const clean = sanitizeRichHtml("<p>Hello <strong>bold");
    expect(clean).toBe("<p>Hello <strong>bold</strong></p>");
    expect(sanitizeRichHtml("1 < 2 &amp; 3 > 2")).toBe("1 &lt; 2 &amp; 3 &gt; 2");
  });

  it("counts words from rich HTML and markdown consistently", () => {
    const html = "<h2>Best phones</h2><p>One two <strong>three</strong>.</p><ul><li>Four five</li></ul>";
    const md = "## Best phones\n\nOne two **three**.\n\n- Four five";
    expect(isRichHtml(html)).toBe(true);
    expect(isRichHtml(md)).toBe(false);
    expect(countWords(html)).toBe(7);
    expect(countWords(md)).toBe(7);
    expect(contentToPlainText(html)).toBe("Best phones One two three. Four five");
    expect(readingMinutes(html)).toBe(1);
  });

  it("normalises keyword lists", () => {
    expect(sanitizeKeywordList(" best laptops , laptops Kenya, best laptops ,,")).toBe("best laptops, laptops Kenya");
    expect(sanitizeKeywordList("   ")).toBeNull();
  });
});
