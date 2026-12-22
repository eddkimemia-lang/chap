"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Bold,
  Eraser,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { countWords, escapeHtml, markdownToHtml, readingMinutes } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

function toEditorHtml(value: string): string {
  return markdownToHtml(value || "");
}

function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  if (/^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:[/?#].*)?$/i.test(value)) return `https://${value}`;
  return null;
}

export function RichTextEditor({
  name,
  label,
  hint,
  defaultValue,
  required,
  placeholder = "Write your article here…",
}: {
  name: string;
  label?: string;
  hint?: string;
  defaultValue?: string | null;
  required?: boolean;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const initialHtml = useMemo(() => toEditorHtml(String(defaultValue ?? "")), [defaultValue]);
  const [html, setHtml] = useState(initialHtml);
  const stats = useMemo(() => {
    const words = countWords(html);
    return { words, minutes: readingMinutes(html) };
  }, [html]);

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = initialHtml;
    setHtml(initialHtml);
  }, [initialHtml]);

  const sync = () => {
    const next = editorRef.current?.innerHTML ?? "";
    setHtml(next);
  };

  const exec = (command: string, value?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    try {
      document.execCommand(command, false, value);
    } catch {
      /* browser refused command */
    }
    sync();
  };

  const formatBlock = (tag: "p" | "h2" | "h3" | "blockquote") => {
    exec("formatBlock", `<${tag}>`);
  };

  const addLink = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const selectedText = selection?.toString() ?? "";
    const rawUrl = window.prompt("Link URL (e.g. /category/laptops-computers or https://…)", "https://");
    if (rawUrl === null) return;
    const url = normalizeLink(rawUrl);
    if (!url) {
      window.alert("Enter a valid link starting with /, #, https://, http://, mailto: or tel:.");
      return;
    }
    if (selectedText) {
      exec("createLink", url);
    } else {
      const rawText = window.prompt("Link text", "Shop now");
      if (rawText === null) return;
      const text = rawText.trim() || url;
      exec("insertHTML", `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>&nbsp;`);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    if (!text) return;
    // Paste as plain text so external scripts, styles and tracking markup never enter the article.
    document.execCommand("insertText", false, text);
    sync();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      addLink();
    }
  };

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label className="label !mb-0">
          {label ?? name}
          {required && <span className="ml-0.5 text-sun-600">*</span>}
        </label>
        <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-ink-400" aria-live="polite">
          <span className={cn(stats.words > 500 ? "text-emerald-600" : "text-ink-500")}>{stats.words} words</span>
          <span aria-hidden="true">·</span>
          <span>{stats.minutes} min read</span>
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-sm transition focus-within:border-brand-600 focus-within:ring-2 focus-within:ring-brand-600/15">
        <div
          role="toolbar"
          aria-label="Text formatting"
          className="flex flex-wrap items-center gap-0.5 border-b border-ink-100 bg-ink-50/80 p-1.5"
        >
          <ToolButton label="Paragraph" onClick={() => formatBlock("p")}>
            <Pilcrow className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Heading 2" onClick={() => formatBlock("h2")}>
            <Heading2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Heading 3" onClick={() => formatBlock("h3")}>
            <Heading3 className="h-4 w-4" />
          </ToolButton>
          <ToolbarDivider />
          <ToolButton label="Bold (Ctrl+B)" onClick={() => exec("bold")}>
            <Bold className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Italic (Ctrl+I)" onClick={() => exec("italic")}>
            <Italic className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Underline (Ctrl+U)" onClick={() => exec("underline")}>
            <Underline className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Strikethrough" onClick={() => exec("strikeThrough")}>
            <Strikethrough className="h-4 w-4" />
          </ToolButton>
          <ToolbarDivider />
          <ToolButton label="Bulleted list" onClick={() => exec("insertUnorderedList")}>
            <List className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Numbered list" onClick={() => exec("insertOrderedList")}>
            <ListOrdered className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Quote" onClick={() => formatBlock("blockquote")}>
            <Quote className="h-4 w-4" />
          </ToolButton>
          <ToolbarDivider />
          <ToolButton label="Add link (Ctrl+K)" onClick={addLink}>
            <Link2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Remove link" onClick={() => exec("unlink")}>
            <Unlink className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Clear formatting" onClick={() => { exec("removeFormat"); formatBlock("p"); }}>
            <Eraser className="h-4 w-4" />
          </ToolButton>
          <ToolbarDivider />
          <ToolButton label="Undo" onClick={() => exec("undo")}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Redo" onClick={() => exec("redo")}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
        </div>

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={label ?? name}
          data-placeholder={placeholder}
          onInput={sync}
          onBlur={sync}
          onPaste={handlePaste}
          onKeyDown={onKeyDown}
          className="rich-editor prose-chap min-h-[360px] max-w-none px-4 py-3.5 text-sm leading-7 outline-none"
        />
      </div>

      <textarea name={name} value={html} readOnly className="sr-only" tabIndex={-1} aria-hidden="true" />
      {hint && <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{hint}</p>}
    </div>
  );
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-lg text-ink-600 transition hover:bg-white hover:text-brand-700 hover:shadow-sm active:bg-brand-50"
    >
      {children}
    </button>
  );
}

function ToolbarDivider() {
  return <span className="mx-1 h-5 w-px bg-ink-200" aria-hidden="true" />;
}
