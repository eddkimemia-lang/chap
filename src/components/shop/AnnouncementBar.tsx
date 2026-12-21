"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";

export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (messages.length <= 1) return;
    const id = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % messages.length);
        setVisible(true);
      }, 250);
    }, 4000);
    return () => clearInterval(id);
  }, [messages.length]);

  return (
    <div className="bg-ink-950 text-white">
      <div className="container-chap flex h-8 items-center justify-center gap-2 text-center text-[11px] font-medium sm:text-xs">
        <Zap className="h-3.5 w-3.5 shrink-0 text-sun-400" />
        <span className={`transition-opacity duration-200 ${visible ? "opacity-100" : "opacity-0"}`}>
          {messages[index]}
        </span>
      </div>
    </div>
  );
}
