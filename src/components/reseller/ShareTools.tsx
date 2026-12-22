"use client";

import { useState } from "react";
import { Check, Copy, Facebook, Send, Share2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { cn } from "@/lib/utils";

/**
 * Reseller sharing toolkit: copy link, WhatsApp/Facebook/X share intents and
 * native share sheet where supported. All URLs are absolute and already carry
 * the reseller's referral code so clicks are attributed.
 */
export function ShareTools({
  url,
  title,
  code,
  compact = false,
  className,
  codeTitle = "Copy code",
}: {
  url: string;
  title: string;
  code?: string;
  compact?: boolean;
  className?: string;
  codeTitle?: string;
}) {
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  const copy = async (value: string, what: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const shareText = `${title} — check it out on CHAP Super Deals: ${url}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(title)}`;
  const x = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`;

  const nativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: `${title} — CHAP Super Deals`, url });
      } catch {
        /* user cancelled */
      }
    } else {
      await copy(url, "link");
    }
  };

  const iconBtn =
    "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 text-xs font-bold text-ink-700 transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700";

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <button type="button" onClick={() => copy(url, "link")} className={cn(iconBtn, "border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100")}>
        {copied === "link" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied === "link" ? "Copied!" : "Copy link"}
      </button>
      <a href={wa} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp" title="Share on WhatsApp" className={cn(iconBtn, "text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800")}>
        <WhatsAppIcon className="h-3.5 w-3.5" />
        {!compact && "WhatsApp"}
      </a>
      <a href={fb} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" title="Share on Facebook" className={cn(iconBtn, "text-blue-700 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800")}>
        <Facebook className="h-3.5 w-3.5" />
        {!compact && "Facebook"}
      </a>
      <a href={x} target="_blank" rel="noopener noreferrer" aria-label="Share on X" title="Share on X" className={iconBtn}>
        <Send className="h-3.5 w-3.5" />
        {!compact && "X"}
      </a>
      <button type="button" onClick={nativeShare} aria-label="Share" title="Share" className={iconBtn}>
        <Share2 className="h-3.5 w-3.5" />
        {!compact && "Share"}
      </button>
      {code && (
        <button type="button" onClick={() => copy(code, "code")} className={iconBtn} title={codeTitle}>
          {copied === "code" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied === "code" ? "Code copied!" : `Code ${code}`}
        </button>
      )}
    </div>
  );
}
