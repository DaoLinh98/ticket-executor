"use client";

import { ModalOverlay, ModalPanel } from "../../Modal";
import { useEffect, useState } from "react";
import { COLORS, FONT, displayText, fieldInput, modalOverlayStyle, modalShellStyle } from "@/lib/ui";
import ActionButton from "../../(app)/my-sprint/ActionButton";

// Readiness's questions with the developer's answer: nothing is posted on the work item — the answer goes into the
// recheck's brief only, and readiness reads the ticket again with it.
export default function AnswerDialog({
  ticketId,
  questions,
  busy,
  onSubmit,
  onCancel,
}: {
  ticketId: string;
  questions: string[];
  busy: boolean;
  onSubmit: (answer: string) => void;
  onCancel: () => void;
}) {
  const [answer, setAnswer] = useState(() => questions.map((_, i) => `${i + 1}. `).join("\n"));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const blank = !answer.replace(/^\s*\d+\.\s*$/gm, "").trim();

  return (
    <ModalOverlay className="te-modal-overlay" style={modalOverlayStyle({ zIndex: 60 })} onClick={onCancel}>
      <ModalPanel
        className="te-modal-shell"
        role="dialog"
        aria-modal="true"
        aria-label={`Answer readiness's questions on #${ticketId}`}
        onClick={(e) => e.stopPropagation()}
        style={{ ...modalShellStyle(), width: "min(600px, 100%)", maxHeight: "100%", overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}
      >
        <span style={displayText("heading")}>Answer & continue · #{ticketId}</span>
        <span style={{ fontSize: FONT.md, color: COLORS.textMuted, lineHeight: 1.6 }}>
          Readiness stopped this run with these questions. Your answer is handed to the recheck, which reads the ticket
          again with it. Nothing is posted on the work item.
        </span>
        {questions.length ? (
          <ol style={{ margin: 0, paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px", fontSize: FONT.base, color: COLORS.text, lineHeight: 1.5 }}>
            {questions.map((q, i) => <li key={i}>{q}</li>)}
          </ol>
        ) : (
          <span style={{ fontSize: FONT.base, color: COLORS.faint }}>No questions were recorded for this run.</span>
        )}
        <textarea
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={7}
          aria-label="Your answer"
          style={{ ...fieldInput(), minHeight: "140px", padding: "10px 13px", resize: "vertical", lineHeight: 1.5 }}
        />
        <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", flexWrap: "wrap" }}>
          <ActionButton label="Cancel" variant="ghost" onClick={onCancel} disabled={busy} />
          <ActionButton label="Answer & continue" variant="primary" onClick={() => onSubmit(answer)} busy={busy} disabled={blank} />
        </div>
      </ModalPanel>
    </ModalOverlay>
  );
}
