"use client";

import { useState } from "react";
import { Check, Facebook, Link2 } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { cn } from "@/lib/utils";

export function ShareButtons({ url, title, className }: { url: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${title} — ${url}`);
  const encodedTitle = encodeURIComponent(title);

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement("textarea");
        input.value = url;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const pill = "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition";

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <a
        href={`https://wa.me/?text=${encodedText}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(pill, "bg-emerald-50 text-emerald-700 hover:bg-emerald-100")}
        aria-label="Share on WhatsApp"
      >
        <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(pill, "bg-ink-50 text-ink-700 hover:bg-ink-100")}
        aria-label="Share on X"
      >
        X
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(pill, "bg-[#1877F2]/10 text-[#145DBF] hover:bg-[#1877F2]/15")}
        aria-label="Share on Facebook"
      >
        <Facebook className="h-3.5 w-3.5" /> Facebook
      </a>
      <button type="button" onClick={copy} className={cn(pill, "bg-ink-50 text-ink-700 hover:bg-ink-100")} aria-label="Copy article link">
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Link2 className="h-3.5 w-3.5" />}
        {copied ? "Copied!" : "Copy link"}
      </button>
    </div>
  );
}
