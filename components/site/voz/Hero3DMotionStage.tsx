"use client";

import { useEffect, useRef, useState } from "react";

export interface DispatchRow {
  time: string;
  trade: string;
  caller: string;
  summary: string;
  status: string;
  value: string;
}

interface Hero3DMotionStageProps {
  ledger: DispatchRow[];
  badgeLabel: string;
  subLabel: string;
  safetyTitle: string;
  safetyCopy: string;
  pillTitle: string;
  pillDetail: string;
}

interface Point3D {
  x: number;
  y: number;
  z: number;
}

function rotatePoint(p: Point3D, rx: number, ry: number, rz: number): Point3D {
  // Rotate around Y
  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  // Rotate around X
  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = p.y * sinX + z1 * cosX;

  // Rotate around Z
  const cosZ = Math.cos(rz);
  const sinZ = Math.sin(rz);
  return {
    x: x1 * cosZ - y2 * sinZ,
    y: x1 * sinZ + y2 * cosZ,
    z: z2,
  };
}

export function Hero3DMotionStage({
  ledger,
  badgeLabel,
  subLabel,
  safetyTitle,
  safetyCopy,
  pillTitle,
  pillDetail,
}: Hero3DMotionStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % Math.max(1, ledger.length));
    }, 3400);
    return () => window.clearInterval(timer);
  }, [ledger.length]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let visible = true;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(300, rect.width);
      height = Math.max(360, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 },
    );
    io.observe(container);

    // Precompute 3D beacon nodes (5 countries around core)
    const beacons = [
      { label: "US", angle: 0.2, radius: 138, y: -48, color: "#FF6A13" },
      { label: "CA", angle: 1.45, radius: 142, y: -22, color: "#FFC21A" },
      { label: "UK", angle: 2.75, radius: 134, y: -56, color: "#19A974" },
      { label: "AU", angle: 4.05, radius: 146, y: 12, color: "#FF6A13" },
      { label: "NZ", angle: 5.25, radius: 132, y: 26, color: "#19A974" },
    ];

    const project = (p: Point3D, cx: number, cy: number, fov: number) => {
      const depth = fov / (fov + p.z + 240);
      return {
        x: cx + p.x * depth,
        y: cy + p.y * depth,
        scale: depth,
      };
    };

    const drawFrame = (ms: number) => {
      const t = ms * 0.001;
      const ptr = pointerRef.current;
      ptr.cx += (ptr.tx - ptr.cx) * 0.07;
      ptr.cy += (ptr.ty - ptr.cy) * 0.07;

      ctx.clearRect(0, 0, width, height);

      // Subtle industrial radial glow behind 3D voice core
      const coreX = width * 0.52;
      const coreY = height * 0.31;
      const grad = ctx.createRadialGradient(coreX, coreY, 12, coreX, coreY, Math.min(width, height) * 0.58);
      grad.addColorStop(0, "rgba(255, 106, 19, 0.24)");
      grad.addColorStop(0.45, "rgba(255, 194, 26, 0.08)");
      grad.addColorStop(1, "rgba(20, 23, 28, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const camRx = 0.42 + ptr.cy * 0.22;
      const camRy = t * 0.35 + ptr.cx * 0.35;
      const fov = 360;

      // 1. 3D Perspective Scrolling Blueprint Floor Grid
      const gridStep = 44;
      const gridOffset = (t * 28) % gridStep;
      ctx.lineWidth = 1;
      for (let gx = -7; gx <= 7; gx++) {
        const xVal = gx * gridStep;
        const pStart = project(rotatePoint({ x: xVal, y: 120, z: -220 }, 0.36 + ptr.cy * 0.08, ptr.cx * 0.14, 0), coreX, height * 0.56, fov);
        const pEnd = project(rotatePoint({ x: xVal, y: 120, z: 340 }, 0.36 + ptr.cy * 0.08, ptr.cx * 0.14, 0), coreX, height * 0.56, fov);
        ctx.strokeStyle = gx === 0 ? "rgba(255, 106, 19, 0.26)" : "rgba(164, 172, 185, 0.12)";
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      }
      for (let gz = -4; gz <= 7; gz++) {
        const zVal = gz * gridStep + gridOffset;
        const pLeft = project(rotatePoint({ x: -310, y: 120, z: zVal }, 0.36 + ptr.cy * 0.08, ptr.cx * 0.14, 0), coreX, height * 0.56, fov);
        const pRight = project(rotatePoint({ x: 310, y: 120, z: zVal }, 0.36 + ptr.cy * 0.08, ptr.cx * 0.14, 0), coreX, height * 0.56, fov);
        const alpha = Math.max(0.04, Math.min(0.24, 0.25 - zVal / 1200));
        ctx.strokeStyle = `rgba(255, 106, 19, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(pLeft.x, pLeft.y);
        ctx.lineTo(pRight.x, pRight.y);
        ctx.stroke();
      }

      // 2. Three Tilted 3D Orbital Acoustic Rings
      const rings = [
        { r: 86, tiltX: 0.85, tiltZ: 0.2, speed: 1.0, color: "rgba(255, 106, 19, 0.72)", width: 1.6 },
        { r: 108, tiltX: -0.65, tiltZ: 0.55, speed: -0.75, color: "rgba(255, 194, 26, 0.48)", width: 1.2 },
        { r: 64, tiltX: 0.25, tiltZ: -0.9, speed: 1.35, color: "rgba(25, 169, 116, 0.65)", width: 1.4 },
      ];

      for (const ring of rings) {
        ctx.beginPath();
        const segs = 48;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const wave = Math.sin(a * 6 + t * 4.5 * ring.speed) * 4.5;
          const base = {
            x: Math.cos(a) * (ring.r + wave),
            y: Math.sin(a) * (ring.r + wave),
            z: Math.sin(a * 3 + t * 2) * 8,
          };
          const rot = rotatePoint(base, ring.tiltX + camRx, camRy * ring.speed, ring.tiltZ);
          const pr = project(rot, coreX, coreY, fov);
          if (i === 0) ctx.moveTo(pr.x, pr.y);
          else ctx.lineTo(pr.x, pr.y);
        }
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.width;
        ctx.stroke();
      }

      // 3. 3D Voice Frequency Bars radiating from core
      const barCount = 32;
      for (let i = 0; i < barCount; i++) {
        const angle = (i / barCount) * Math.PI * 2 + t * 0.4;
        const amp = 14 + Math.abs(Math.sin(t * 5.2 + i * 0.65) * Math.cos(t * 2.4 - i * 0.3)) * 28;
        const inner = rotatePoint({ x: Math.cos(angle) * 44, y: 0, z: Math.sin(angle) * 44 }, camRx, camRy, 0.15);
        const outer = rotatePoint(
          { x: Math.cos(angle) * (44 + amp), y: Math.sin(t * 3 + i) * 7, z: Math.sin(angle) * (44 + amp) },
          camRx,
          camRy,
          0.15,
        );
        const p1 = project(inner, coreX, coreY, fov);
        const p2 = project(outer, coreX, coreY, fov);
        ctx.strokeStyle = i % 4 === 0 ? "#19A974" : i % 2 === 0 ? "#FF6A13" : "#FFC21A";
        ctx.lineWidth = Math.max(1.2, 2.2 * p2.scale);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // 4. 3D Country Dispatch Beacons + Flying Data Packets
      for (let idx = 0; idx < beacons.length; idx++) {
        const b = beacons[idx]!;
        const a = b.angle + t * 0.22;
        const node3D = rotatePoint(
          { x: Math.cos(a) * b.radius, y: b.y + Math.sin(t * 2 + idx) * 6, z: Math.sin(a) * b.radius },
          camRx * 0.6,
          ptr.cx * 0.3,
          0,
        );
        const node2D = project(node3D, coreX, coreY, fov);

        // Curved telemetry link from center to country node
        const midX = (coreX + node2D.x) * 0.5;
        const midY = (coreY + node2D.y) * 0.5 - 26;
        ctx.strokeStyle = "rgba(250, 248, 245, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(coreX, coreY);
        ctx.quadraticCurveTo(midX, midY, node2D.x, node2D.y);
        ctx.stroke();

        // Moving packet along quadratic curve
        const u = (t * 0.55 + idx * 0.21) % 1;
        const inv = 1 - u;
        const px = inv * inv * coreX + 2 * inv * u * midX + u * u * node2D.x;
        const py = inv * inv * coreY + 2 * inv * u * midY + u * u * node2D.y;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2, 3.2 * node2D.scale), 0, Math.PI * 2);
        ctx.fill();

        // Node pill
        ctx.fillStyle = "#1D222A";
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(node2D.x, node2D.y, Math.max(8, 12 * node2D.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FAF8F5";
        ctx.font = `700 ${Math.max(8, Math.round(9 * node2D.scale))}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(b.label, node2D.x, node2D.y + 0.5);
      }

      // Core badge center dot
      ctx.fillStyle = "#FF6A13";
      ctx.beginPath();
      ctx.arc(coreX, coreY, 6, 0, Math.PI * 2);
      ctx.fill();
    };

    if (prefersReduced) {
      drawFrame(1200);
    } else {
      const loop = (now: number) => {
        if (visible) drawFrame(now);
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    pointerRef.current.tx = (nx - 0.5) * 2;
    pointerRef.current.ty = (ny - 0.5) * 2;
    setTilt({
      rx: -(ny - 0.5) * 9,
      ry: (nx - 0.5) * 11,
      gx: Math.round(nx * 100),
      gy: Math.round(ny * 100),
    });
  }

  function handlePointerLeave() {
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="scene-3d relative overflow-hidden bg-[#14171C] px-6 py-8 text-[#FAF8F5] lg:col-span-5 lg:px-8 lg:py-10"
    >
      {/* Real-time 3D Projection Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-95"
      />

      {/* Interactive 3D Floating Content Stack */}
      <div
        className="preserve-3d relative z-10 transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        }}
      >
        <div
          className="mb-4 flex items-center justify-between border-b border-[#2D3440]/90 pb-3 font-mono text-[11px] uppercase tracking-widest"
          style={{ transform: "translateZ(26px)" }}
        >
          <span className="flex items-center gap-2 text-[#FFC21A]">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#FF6A13]" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF6A13]" />
            </span>
            {badgeLabel}
          </span>
          <span className="text-[#A4ACB9]">{subLabel}</span>
        </div>

        {/* Floating 3D Acoustic Telemetry Pill */}
        <div
          className="animate-float-3d mb-5 flex items-center justify-between border border-[#FF6A13]/60 bg-[#14171C]/85 px-4 py-2.5 font-mono text-xs backdrop-blur-sm"
          style={{
            boxShadow: "0 18px 40px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 bg-[#19A974]" />
            <span className="text-[#FAF8F5] font-bold">{pillTitle}</span>
          </div>
          <span className="text-[#FFC21A]">{pillDetail}</span>
        </div>

        {/* Spacer revealing the live 3D acoustic rings */}
        <div className="h-24 sm:h-28" aria-hidden="true" />

        {/* Depth-layered 3D Dispatch Ledger Cards */}
        <div className="space-y-3" style={{ transform: "translateZ(34px)" }}>
          {ledger.map((row, idx) => {
            const isActive = idx === activeIdx;
            return (
              <div
                key={`${row.time}-${row.trade}`}
                onMouseEnter={() => setActiveIdx(idx)}
                className={`relative overflow-hidden border p-3.5 transition-all duration-300 ${
                  isActive
                    ? "border-[#FF6A13] bg-[#1D222A]/95 shadow-[0_14px_32px_rgba(255,106,19,0.22)]"
                    : "border-[#2D3440] bg-[#1D222A]/82 hover:border-[#525965]"
                }`}
                style={{
                  transform: isActive ? "translate3d(0, -2px, 18px) scale(1.015)" : "translateZ(0px)",
                  backgroundImage: isActive
                    ? `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 106, 19, 0.16), transparent 60%)`
                    : undefined,
                }}
              >
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-[#A4ACB9]">
                    {row.time} · <strong className="text-[#FAF8F5]">{row.trade}</strong>
                  </span>
                  <span className="bg-[#19A974]/20 px-2 py-0.5 font-bold text-[#19A974]">
                    {row.status} {row.value}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[#FAF8F5]">{row.caller}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#A4ACB9]">{row.summary}</p>
              </div>
            );
          })}
        </div>

        <div
          className="mt-4 border border-[#FF6A13] bg-[#14171C]/90 p-3.5 font-mono text-xs backdrop-blur-sm"
          style={{ transform: "translateZ(20px)" }}
        >
          <div className="font-bold text-[#FF6A13]">{safetyTitle}</div>
          <p className="mt-1 leading-relaxed text-[#FAF8F5]">{safetyCopy}</p>
        </div>
      </div>
    </div>
  );
}
