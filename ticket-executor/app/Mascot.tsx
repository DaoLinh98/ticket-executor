"use client";

import { useEffect, useId, useRef, useState } from "react";

// D-Agent's mascot and logo mark, drawn as inline SVG so they take the theme's
// accent (no raster, no raw hex). Every moving part is a `te-mascot-*` class in
// globals.css, which carries its own reduced-motion fallback.

const stop = (token: string) => ({ stopColor: token });
const fill = (token: string) => ({ fill: token });

function Sparkle({ x, y, r, className }: { x: number; y: number; r: number; className?: string }) {
  const d = `M${x} ${y - r}C${x + r * 0.16} ${y - r * 0.16} ${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}C${x + r * 0.16} ${y + r * 0.16} ${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}C${x - r * 0.16} ${y + r * 0.16} ${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}C${x - r * 0.16} ${y - r * 0.16} ${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`;
  return <path className={className} d={d} style={fill("var(--te-mascot-glow)")} />;
}

// The "D" with a star in its counter — the app icon, the favicon source and the
// chest badge all draw this one shape.
const D_OUTER = "M15 8H36C51 8 60 18 60 31C60 45 50 56 34 56H5L13 41Z";
const D_COUNTER = "M28 21H34C41 21 46 25.5 46 32C46 38.5 41 43 34 43H23Z";

export function DMark({ size = 34, animated = true, mono = false }: { size?: number; animated?: boolean; mono?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className={animated ? "te-dmark" : undefined}
      width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="D-Agent"
      style={{ flex: "0 0 auto", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={stop("var(--te-mascot-glow)")} />
          <stop offset=".5" style={stop("var(--te-accent)")} />
          <stop offset="1" style={stop("var(--te-mascot-deep)")} />
        </linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: "var(--te-sheen-text)", stopOpacity: 0 }} />
          <stop offset=".5" style={{ stopColor: "var(--te-sheen-text)", stopOpacity: 0.95 }} />
          <stop offset="1" style={{ stopColor: "var(--te-sheen-text)", stopOpacity: 0 }} />
        </linearGradient>
        <clipPath id={`${id}k`}><path d={D_OUTER} /></clipPath>
      </defs>
      <path d={D_OUTER} style={mono ? fill("var(--te-on-accent)") : { fill: `url(#${id}d)` }} />
      <path d={D_COUNTER} style={fill(mono ? "var(--te-accent)" : "var(--te-mascot-visor)")} />
      {animated ? (
        <g clipPath={`url(#${id}k)`}>
          <rect className="te-dmark-sweep" x="-24" y="0" width="22" height="64" style={{ fill: `url(#${id}w)` }} />
        </g>
      ) : null}
      <g className={animated ? "te-dmark-star" : undefined}>
        {mono ? <path d="M34 24.5C34.5 29.5 35 30 40 32C35 34 34.5 34.5 34 39.5C33.5 34.5 33 34 28 32C33 30 33.5 29.5 34 24.5Z" style={fill("var(--te-on-accent)")} /> : <Sparkle x={34} y={32} r={7.5} />}
      </g>
    </svg>
  );
}

// The app logo: the animated D (floating, twinkling star, a light sweeping across it), no frame.
export function DTile({ size = 44 }: { size?: number }) {
  return <DMark size={size} />;
}

// One pose per kind of work, so each page can greet with something different.
//   idle   — floats, blinks               wave   — greets
//   thumbs — approves (Report)            laptop — types (Ticket Execution)
//   think  — wonders, thought bubble      fly    — streaks across (Flow Runner, Run History)
//   chart  — presents live bars (Insights) tool  — turns a wrench (Settings)
//   scan   — sweeps a magnifier, ticks (System Check)
export type Pose = "idle" | "wave" | "thumbs" | "laptop" | "think" | "fly" | "chart" | "tool" | "scan";

type Skin = (id: string) => { shell: { fill: string }; arm: { fill: string } };
const skin: Skin = (id) => ({ shell: { fill: `url(#${id}s)` }, arm: { fill: `url(#${id}s)` } });

function Arms({ pose, id }: { pose: Pose; id: string }) {
  const { arm } = skin(id);
  const hand = fill("var(--te-mascot-visor)");
  const far = <rect x="52" y="116" width="18" height="40" rx="9" style={arm} />;
  const hang = (
    <g className="te-mascot-arm">
      <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
      <circle cx="143" cy="158" r="10" style={hand} />
    </g>
  );
  switch (pose) {
    case "wave":
      return (
        <>
          {far}
          <g className="te-static" transform="rotate(-125 143 122)">{hang}</g>
        </>
      );
    case "thumbs":
      return (
        <>
          {far}
          <g className="te-static" transform="rotate(-100 143 122)">
            <g className="te-mascot-thumb">
              <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
              <circle cx="143" cy="158" r="11" strokeWidth="2.5" style={{ fill: "var(--te-mascot-shell)", stroke: "var(--te-accent)" }} />
              {/* local +x is "up" after the arm's -100° turn, so the thumb extends that way */}
              <rect x="146" y="148" width="22" height="11" rx="5.5" strokeWidth="2.5" style={{ fill: "var(--te-mascot-shell)", stroke: "var(--te-accent)" }} />
            </g>
          </g>
        </>
      );
    case "laptop":
      return (
        <>
          <rect x="52" y="116" width="18" height="40" rx="9" style={arm} />
          <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
          <g className="te-mascot-laptop">
            <rect x="62" y="124" width="80" height="36" rx="7" style={fill("var(--te-mascot-visor)")} strokeWidth="3" stroke="var(--te-accent)" />
            <path className="te-mascot-type" d="M72 134H104M72 142H122M72 150H94" strokeWidth="3.5" strokeLinecap="round" strokeDasharray="60" fill="none" style={{ stroke: "var(--te-mascot-glow)" }} />
            <rect x="56" y="160" width="92" height="6" rx="3" style={fill("var(--te-mascot-shade)")} />
          </g>
          <circle cx="60" cy="158" r="9" style={hand} />
          <circle cx="144" cy="158" r="9" style={hand} />
        </>
      );
    case "think":
      return (
        <>
          {far}
          <g className="te-mascot-chin">
            <line x1="143" y1="126" x2="124" y2="112" strokeWidth="17" strokeLinecap="round" style={{ stroke: "var(--te-mascot-shell)" }} />
            <circle cx="120" cy="110" r="10" style={hand} />
          </g>
        </>
      );
    case "fly":
      return (
        <>
          <g className="te-static" transform="rotate(35 61 122)"><rect x="52" y="116" width="18" height="40" rx="9" style={arm} /></g>
          <g className="te-static" transform="rotate(-120 143 122)">
            <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
            <circle cx="143" cy="158" r="10" style={hand} />
          </g>
        </>
      );
    case "chart":
      return (
        <>
          {far}
          <g className="te-static" transform="rotate(-62 143 122)">
            <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
            <circle cx="143" cy="158" r="10" style={hand} />
          </g>
        </>
      );
    case "tool":
      return (
        <>
          {far}
          <g className="te-static" transform="rotate(-48 143 122)">
            <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
            <circle cx="143" cy="158" r="10" style={hand} />
            <g className="te-static" transform="translate(143 160)">
              <g className="te-mascot-wrench">
                <rect x="-5" y="-4" width="10" height="46" rx="5" strokeWidth="2" style={{ fill: "var(--te-mascot-shade)", stroke: "var(--te-mascot-visor)" }} />
                <circle cx="0" cy="-8" r="13" fill="none" strokeWidth="8" style={{ stroke: "var(--te-accent)" }} />
              </g>
            </g>
          </g>
        </>
      );
    case "scan":
      return (
        <>
          {far}
          <g className="te-static" transform="rotate(-70 143 122)">
            <rect x="134" y="116" width="18" height="40" rx="9" style={arm} />
            <circle cx="143" cy="158" r="10" style={hand} />
          </g>
        </>
      );
    default:
      return <>{far}{hang}</>;
  }
}

// What the pose holds or leaves behind, drawn over the body so it can break out of the silhouette.
function Props({ pose }: { pose: Pose }) {
  if (pose === "think")
    return (
      <g className="te-mascot-bubble">
        <circle cx="160" cy="38" r="3" style={fill("var(--te-mascot-shell)")} />
        <circle cx="170" cy="28" r="5" style={fill("var(--te-mascot-shell)")} />
        <rect x="152" y="-8" width="52" height="32" rx="16" style={fill("var(--te-mascot-shell)")} strokeWidth="2" stroke="var(--te-mascot-shade)" />
        <circle className="te-mascot-dot" cx="166" cy="8" r="3.4" style={fill("var(--te-accent)")} />
        <circle className="te-mascot-dot te-mascot-dot--b" cx="178" cy="8" r="3.4" style={fill("var(--te-accent)")} />
        <circle className="te-mascot-dot te-mascot-dot--c" cx="190" cy="8" r="3.4" style={fill("var(--te-accent)")} />
      </g>
    );
  if (pose === "chart")
    return (
      <g>
        <rect x="140" y="52" width="58" height="62" rx="9" style={fill("var(--te-mascot-visor)")} strokeWidth="3" stroke="var(--te-accent)" />
        <rect className="te-mascot-bar" x="150" y="66" width="9" height="40" rx="2" style={fill("var(--te-accent)")} />
        <rect className="te-mascot-bar te-mascot-bar--b" x="164" y="66" width="9" height="40" rx="2" style={fill("var(--te-mascot-glow)")} />
        <rect className="te-mascot-bar te-mascot-bar--c" x="178" y="66" width="9" height="40" rx="2" style={fill("var(--te-accent)")} />
      </g>
    );
  if (pose === "fly")
    return (
      <g>
        <path className="te-mascot-speed" d="M8 120H-34" strokeWidth="4" strokeLinecap="round" fill="none" style={{ stroke: "var(--te-accent)" }} />
        <path className="te-mascot-speed te-mascot-speed--b" d="M0 146H-50" strokeWidth="3" strokeLinecap="round" fill="none" style={{ stroke: "var(--te-mascot-glow)" }} />
        <path className="te-mascot-speed te-mascot-speed--c" d="M14 98H-20" strokeWidth="3" strokeLinecap="round" fill="none" style={{ stroke: "var(--te-accent)" }} />
      </g>
    );
  if (pose === "scan")
    return (
      <g className="te-mascot-lens">
        <circle cx="178" cy="62" r="19" style={{ fill: "color-mix(in srgb, var(--te-mascot-glow) 18%, transparent)" }} strokeWidth="6" stroke="var(--te-accent)" />
        <path d="M164 76L150 92" strokeWidth="7" strokeLinecap="round" style={{ stroke: "var(--te-accent)" }} />
        <path className="te-mascot-tick" d="M169 62L176 69L188 54" fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" style={{ stroke: "var(--te-mascot-glow)" }} />
      </g>
    );
  return null;
}

// The robot. `interactive` makes the eyes follow the pointer and the whole body hop (with a
// burst of sparkles) when clicked. `fluid` sizes it to its box instead of `size` px.
export default function Mascot({
  size = 120, pose = "idle", interactive = false, fluid = false,
}: { size?: number; pose?: Pose; interactive?: boolean; fluid?: boolean }) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const [hop, setHop] = useState(0);

  useEffect(() => {
    if (!interactive) return;
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(window.innerWidth, 1);
        const dy = (e.clientY - (r.top + r.height / 2)) / Math.max(window.innerHeight, 1);
        el.style.setProperty("--mx", String(Math.max(-1, Math.min(1, dx * 2.4))));
        el.style.setProperty("--my", String(Math.max(-1, Math.min(1, dy * 2.4))));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, [interactive]);

  useEffect(() => {
    if (!hop) return;
    const t = setTimeout(() => setHop(0), 900);
    return () => clearTimeout(t);
  }, [hop]);

  const s = skin(id);
  const flying = pose === "fly";

  return (
    <svg
      ref={ref}
      className={`te-mascot${hop ? " te-mascot--hop" : ""}`}
      data-pose={pose}
      width={fluid ? "100%" : size} height={fluid ? undefined : size * 0.8125} viewBox="-60 -30 320 260" role="img" aria-label="D-Agent mascot"
      onClick={interactive ? () => setHop((n) => n + 1) : undefined}
      style={{ flex: "0 0 auto", overflow: "visible", cursor: interactive ? "pointer" : undefined, ...(fluid ? { height: "auto", display: "block" } : null) }}
    >
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={stop("var(--te-mascot-glow)")} />
          <stop offset=".45" style={stop("var(--te-accent)")} />
          <stop offset="1" style={stop("var(--te-mascot-deep)")} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={stop("var(--te-mascot-shell)")} />
          <stop offset="1" style={stop("var(--te-mascot-shade)")} />
        </linearGradient>
        <radialGradient id={`${id}h`} cx=".5" cy=".5" r=".5">
          <stop offset="0" style={{ stopColor: "var(--te-accent)", stopOpacity: 0.45 }} />
          <stop offset="1" style={{ stopColor: "var(--te-accent)", stopOpacity: 0 }} />
        </radialGradient>
      </defs>

      {/* halo + ground shadow */}
      <ellipse className="te-mascot-halo" cx="100" cy="112" rx="96" ry="92" style={{ fill: `url(#${id}h)` }} />
      <ellipse className="te-mascot-shadow" cx="100" cy="198" rx="62" ry="9" style={{ fill: "color-mix(in srgb, var(--te-accent) 30%, transparent)" }} />

      <g className="te-static" transform={flying ? "rotate(-22 100 120)" : undefined}>
        <g className="te-mascot-body">
          {/* cape */}
          <g className="te-mascot-cape">
            <path d={flying ? "M64 108C20 100 -30 120 -50 168C-6 156 30 172 70 160Z" : "M64 108C38 112 16 138 8 176C34 160 52 170 70 160Z"} style={{ fill: `url(#${id}c)` }} />
            <path d="M64 108C84 118 118 118 140 108L148 150C120 168 84 168 62 150Z" style={fill("var(--te-mascot-deep)")} />
          </g>
          {/* legs */}
          <rect x="76" y="162" width="20" height="24" rx="9" style={s.shell} />
          <rect x="108" y="162" width="20" height="24" rx="9" style={s.shell} />
          {/* torso + chest badge */}
          <rect x="66" y="108" width="72" height="64" rx="28" style={s.shell} />
          <rect x="86" y="124" width="32" height="30" rx="10" style={fill("var(--te-mascot-visor)")} />
          <g className="te-static" transform="translate(90 128) scale(.35)">
            <path d={D_OUTER} style={fill("var(--te-accent)")} />
            <path d={D_COUNTER} style={fill("var(--te-mascot-visor)")} />
            <Sparkle x={34} y={32} r={7.5} className="te-mascot-chest" />
          </g>
          <Arms pose={pose} id={id} />
          {/* collar */}
          <path d="M80 108Q102 120 124 108" fill="none" strokeWidth="6" strokeLinecap="round" style={{ stroke: "var(--te-accent)" }} />

          {/* head */}
          <g className="te-mascot-head">
            <line x1="100" y1="28" x2="100" y2="14" strokeWidth="3" strokeLinecap="round" style={{ stroke: "var(--te-mascot-shade)" }} />
            <g className="te-mascot-antenna"><Sparkle x={100} y={8} r={9} /></g>
            <rect x="38" y="28" width="124" height="94" rx="44" style={s.shell} />
            <rect x="50" y="42" width="100" height="64" rx="30" style={fill("var(--te-mascot-visor)")} />
            <circle className="te-mascot-ear" cx="38" cy="76" r="14" strokeWidth="6" style={{ fill: "var(--te-mascot-visor)", stroke: "var(--te-accent)" }} />
            <circle className="te-mascot-ear" cx="162" cy="76" r="14" strokeWidth="6" style={{ fill: "var(--te-mascot-visor)", stroke: "var(--te-accent)" }} />
            <g className="te-mascot-eyes">
              <g className="te-mascot-blink">
                <path d="M68 82Q78 68 88 82" fill="none" strokeWidth="7" strokeLinecap="round" style={{ stroke: "var(--te-mascot-glow)" }} />
                <path d="M112 82Q122 68 132 82" fill="none" strokeWidth="7" strokeLinecap="round" style={{ stroke: "var(--te-mascot-glow)" }} />
              </g>
            </g>
          </g>
          <Props pose={pose} />
        </g>
      </g>

      <g className="te-mascot-burst">
        <Sparkle x={30} y={40} r={9} className="te-mascot-spark te-mascot-spark--a" />
        <Sparkle x={176} y={52} r={7} className="te-mascot-spark te-mascot-spark--b" />
        <Sparkle x={178} y={128} r={6} className="te-mascot-spark te-mascot-spark--c" />
        <Sparkle x={22} y={112} r={5} className="te-mascot-spark te-mascot-spark--d" />
      </g>
    </svg>
  );
}
