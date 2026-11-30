"use client";

import type { CSSProperties, ReactNode } from "react";
import { motion } from "motion/react";
import Mascot, { type Pose } from "../Mascot";
import { FONT, MOTION, displayText } from "@/lib/ui";

const STARS: [string, string, string][] = [["58%", "22%", "0s"], ["68%", "62%", "1.8s"], ["80%", "28%", "3.4s"], ["90%", "66%", "5s"]];

// The mascot strip that opens a page, under the header: the robot, a line in its voice,
// and (optionally) the page's call to action. Decorative — nothing essential lives only here.
export default function PageBanner({ title, text, pose = "idle", children }: { title: string; text: string; pose?: Pose; children?: ReactNode }) {
  return (
    <motion.section
      className="te-banner"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ease: MOTION.easeExpo, duration: MOTION.nav }}
      style={{
        position: "relative", zIndex: 1, flex: "0 0 auto", overflow: "hidden", display: "flex", alignItems: "center", gap: "16px",
        padding: "10px 28px 10px 20px", borderBottom: "1px solid var(--te-hairline)",
        background: "linear-gradient(100deg, color-mix(in srgb, var(--te-accent) 16%, transparent), transparent 70%)",
      }}
    >
      <span className="te-banner-sheen" aria-hidden />
      <span className="te-banner-trail" aria-hidden />
      {STARS.map(([x, y, d]) => <span key={x} className="te-banner-star" aria-hidden style={{ "--x": x, "--y": y, "--d": d } as CSSProperties} />)}
      <div className="te-banner-mascot"><Mascot fluid pose={pose} interactive /></div>
      <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0, flex: 1 }}>
        <span style={{ ...displayText("heading"), fontSize: FONT.xl, lineHeight: 1.1 }}>{title}</span>
        <span style={{ fontSize: FONT.base, color: "var(--te-text-dim)", lineHeight: 1.45 }}>{text}</span>
      </div>
      {children}
    </motion.section>
  );
}
