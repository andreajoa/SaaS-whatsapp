"use client";

import { useEffect, useRef, useState } from "react";

interface Motion3DCardProps {
  children: React.ReactNode;
  className?: string;
  accent?: "orange" | "green" | "dark";
  delayMs?: number;
}

export function Motion3DCard({
  children,
  className = "",
  accent = "orange",
  delayMs = 0,
}: Motion3DCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [pose, setPose] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hover: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Sem animação pedida pelo sistema: o cartão aparece já visível, sem esperar rolar.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const raf = window.requestAnimationFrame(() => setInView(true));
      return () => window.cancelAnimationFrame(raf);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width;
    const ny = (e.clientY - r.top) / r.height;
    setPose({
      rx: -(ny - 0.5) * 10,
      ry: (nx - 0.5) * 10,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
      hover: true,
    });
  }

  function onPointerLeave() {
    setPose({ rx: 0, ry: 0, gx: 50, gy: 50, hover: false });
  }

  const glareColor =
    accent === "green"
      ? "rgba(25, 169, 116, 0.14)"
      : accent === "dark"
        ? "rgba(255, 194, 26, 0.12)"
        : "rgba(255, 106, 19, 0.14)";

  return (
    <div ref={ref} className="scene-3d h-full">
      <div
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        className={`preserve-3d relative h-full transition-all duration-300 ease-out will-change-transform ${className}`}
        style={{
          transitionDelay: inView ? `${delayMs}ms` : "0ms",
          opacity: inView ? 1 : 0,
          transform: inView
            ? `rotateX(${pose.rx.toFixed(2)}deg) rotateY(${pose.ry.toFixed(2)}deg) translate3d(0, ${pose.hover ? "-4px" : "0px"}, ${pose.hover ? "12px" : "0px"})`
            : "rotateX(14deg) translate3d(0, 22px, -30px)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: pose.hover ? 1 : 0,
            background: `radial-gradient(circle at ${pose.gx}% ${pose.gy}%, ${glareColor}, transparent 62%)`,
          }}
        />
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </div>
  );
}
