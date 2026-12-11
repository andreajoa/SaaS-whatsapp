"use client";

import { useEffect, useRef, useState } from "react";

export interface MetricItem {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  label: string;
  detail: string;
}

export function Odometer3DStrip({ items, locale }: { items: MetricItem[]; locale: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    if (prefersReduced) {
      raf = window.requestAnimationFrame(() => setProgress(1));
      return () => window.cancelAnimationFrame(raf);
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const duration = 950;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration);
          // Cubic ease-out
          setProgress(1 - Math.pow(1 - p, 3));
          if (p < 1) raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      window.cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return (
    <section ref={ref} className="border-b-2 border-[#14171C] bg-[#14171C] text-[#FAF8F5]">
      <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-[#2D3440] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {items.map((item) => {
          const current = item.value * (progress || 1);
          const formatted = item.decimals
            ? current.toFixed(item.decimals)
            : Math.round(current).toLocaleString(locale);
          return (
            <div key={item.label} className="px-6 py-7">
              <div className="font-mono-nums font-mono text-3xl font-black tracking-tight text-[#FF6A13] sm:text-4xl">
                {item.prefix ?? ""}
                {formatted}
                {item.suffix ?? ""}
              </div>
              <div className="mt-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#FFC21A]">
                {item.label}
              </div>
              <p className="mt-1 text-xs text-[#A4ACB9]">{item.detail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
