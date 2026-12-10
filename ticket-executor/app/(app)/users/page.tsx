"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { Reveal } from "../../Collapse";
import LoadingRing from "../../ticket-executor/LoadingRing";
import { useBoltsContext } from "../../BoltsContext";
import { COLORS, FONT, avatar, card, initials, pill, tintedCard } from "@/lib/ui";
import PageHeader from "../PageHeader";
import PageBanner from "../PageBanner";
import DesktopOnly from "../DesktopOnly";
import { USERS_KEY, useUsers, type AccountRow } from "../../queries";

const STATUS: Record<string, { color: string; label: string }> = {
  pending: { color: COLORS.warning, label: "AWAITING APPROVAL" },
  active: { color: COLORS.success, label: "ACTIVE" },
  rejected: { color: COLORS.danger, label: "REJECTED" },
  unverified: { color: COLORS.textDim, label: "EMAIL NOT VERIFIED" },
};

type Decide = (e: React.MouseEvent, action: "approve" | "reject") => void;

const SPRING = { type: "spring", stiffness: 520, damping: 32 } as const;

const iconPath = (ok: boolean) => (ok ? "M5 12.5l4.5 4.5L19 7.5" : "M6 6l12 12M18 6L6 18");

function Glyph({ ok, color, size = 14 }: { ok: boolean; color: string; size?: number }) {
  return (
    <motion.svg
      key={ok ? "ok" : "no"}
      width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
      initial={{ rotate: -90, scale: 0, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0, opacity: 0 }} transition={SPRING}
    >
      <motion.path d={iconPath(ok)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.05 }} />
    </motion.svg>
  );
}

// Icon-only: a pending account gets two round choices; a decided one is a switch
// whose knob slides and swaps its glyph, so the state reads from motion and colour.
function DecisionControl({ status, disabled, onDecide }: { status: string; disabled: boolean; onDecide: Decide }) {
  const on = status === "active";
  return (
    <div style={{ display: "inline-flex", justifyContent: "flex-end", minWidth: "76px" }}>
      <AnimatePresence mode="popLayout" initial={false}>
        {status === "pending" ? (
          <motion.div key="choose" style={{ display: "inline-flex", gap: "8px" }} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={SPRING}>
            {([["approve", COLORS.success, true], ["reject", COLORS.danger, false]] as const).map(([action, color, ok]) => (
              <motion.button
                key={action}
                aria-label={action === "approve" ? "Approve" : "Reject"}
                title={action === "approve" ? "Approve" : "Reject"}
                disabled={disabled}
                whileHover={{ scale: 1.14, backgroundColor: `color-mix(in srgb, ${color} 22%, transparent)` }}
                whileTap={{ scale: 0.88 }}
                transition={SPRING}
                onClick={(e) => onDecide(e, action)}
                style={{ width: "32px", height: "32px", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, background: "transparent", border: `1.5px solid ${color}` }}
              >
                <Glyph ok={ok} color={color} />
              </motion.button>
            ))}
          </motion.div>
        ) : (
          <motion.button
            key="switch"
            role="switch"
            aria-checked={on}
            aria-label={on ? "Revoke access" : "Approve access"}
            title={on ? "Revoke access" : "Approve access"}
            disabled={disabled}
            whileTap={{ scale: 0.94 }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{
              opacity: 1,
              scale: 1,
              backgroundColor: `color-mix(in srgb, ${on ? COLORS.success : COLORS.danger} 28%, transparent)`,
              borderColor: on ? COLORS.success : COLORS.danger,
            }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={SPRING}
            onClick={(e) => onDecide(e, on ? "reject" : "approve")}
            style={{ width: "56px", height: "30px", borderRadius: "999px", padding: "3px", display: "flex", justifyContent: on ? "flex-end" : "flex-start", alignItems: "center", cursor: "pointer", border: "1.5px solid" }}
          >
            <motion.span
              layout
              transition={SPRING}
              style={{ width: "22px", height: "22px", borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", background: on ? COLORS.success : COLORS.danger, overflow: "hidden" }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <Glyph ok={on} color="#fff" size={12} />
              </AnimatePresence>
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

function UsersPageInner() {
  const { fireBoltFromEvent } = useBoltsContext();
  const qc = useQueryClient();
  const users = useUsers();

  // Updates the cached row in the same change; the server is the judge, so a
  // failure leaves the row as it was and shows the message.
  const decide = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "approve" | "reject" }) => {
      const r = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Request failed");
      return { id, action };
    },
    onSuccess: ({ id, action }) =>
      qc.setQueryData<AccountRow[]>(USERS_KEY, (rows) =>
        rows?.map((u) => (u.id === id ? { ...u, status: action === "approve" ? "active" : "rejected" } : u)),
      ),
  });

  const error = users.error?.message || decide.error?.message || "";

  return (
    <div style={{ position: "relative", height: "var(--te-app-h)", overflow: "hidden", display: "flex", flexDirection: "column", color: COLORS.text, ["--accent" as string]: COLORS.accent }}>
      <PageHeader
        title="Users"
        kicker="D-AGENT · ACCOUNTS"
        icon={<><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>}
      />
      <PageBanner title="Who gets in" text="New accounts verify their email, then wait here for your approval." pose="scan" />
      <main className="te-scroll te-main" style={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: "12px", overflowY: "auto", padding: "20px 28px", background: "var(--te-page-veil)" }}>
        <AnimatePresence initial={false}>
          {error && (
            <Reveal key="r" gap={12}>
              <div style={{ ...tintedCard("danger", { padding: "11px 13px", radius: "10px" }), fontSize: FONT.base, color: COLORS.danger }}>{error}</div>
            </Reveal>
          )}
        </AnimatePresence>

        {users.isPending ? (
          <div style={{ display: "flex", justifyContent: "center", paddingTop: "80px" }}><LoadingRing size={120} /></div>
        ) : users.data?.length === 0 ? (
          <span style={{ fontSize: FONT.base, color: COLORS.textDim }}>No accounts yet.</span>
        ) : (
          <div className="te-table-scroll" style={{ ...card({ padding: "0" }), overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: FONT.base }}>
              <thead>
                <tr>
                  {["User", "Role", "Status", "Joined", ""].map((h, i) => (
                    <th key={i} style={{ textAlign: i === 4 ? "right" : "left", padding: "10px 16px", fontSize: FONT.xs, fontWeight: 600, letterSpacing: ".06em", textTransform: "uppercase", color: COLORS.textDim, borderBottom: `1px solid ${COLORS.border}`, whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.data?.map((u, i) => {
                  const tone = STATUS[u.status] ?? STATUS.unverified;
                  const canDecide = u.role !== "admin" && (u.status === "pending" || u.status === "active" || u.status === "rejected");
                  const cell = { padding: "12px 16px", borderTop: i ? `1px solid ${COLORS.border}` : undefined, verticalAlign: "middle" } as const;
                  return (
                    <tr key={u.id}>
                      <td style={cell}>
                        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                          <span aria-hidden style={{ ...avatar(u.username), width: "36px", height: "36px", flexShrink: 0, fontSize: FONT.base }}>{initials(u.username)}</span>
                          <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                            <span style={{ fontSize: FONT.md, fontWeight: 700 }}>{u.username}</span>
                            <span style={{ fontSize: FONT.xs, color: COLORS.textDim, overflowWrap: "anywhere" }}>{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td style={cell}>
                        <span style={pill({ color: u.role === "admin" ? COLORS.accent : COLORS.textDim, border: COLORS.border, size: "xs", weight: 700 })}>{u.role === "admin" ? "ADMIN" : "USER"}</span>
                      </td>
                      <td style={cell}>
                        <span style={pill({ color: tone.color, border: COLORS.border, size: "xs", weight: 700 })}>{tone.label}</span>
                      </td>
                      <td style={{ ...cell, fontSize: FONT.xs, color: COLORS.textDim, whiteSpace: "nowrap" }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td style={{ ...cell, textAlign: "right" }}>
                        {canDecide && (
                          <DecisionControl
                            status={u.status}
                            disabled={decide.isPending}
                            onDecide={(e, action) => { fireBoltFromEvent(e); decide.mutate({ id: u.id, action }); }}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

export default function UsersPage() {
  return (
    <DesktopOnly title="Users">
      <UsersPageInner />
    </DesktopOnly>
  );
}
