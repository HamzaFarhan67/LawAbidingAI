"use client";

import { useState } from "react";

import { Badge, Button, Card, ErrorNote, Field, inputClass } from "@/components/ui/primitives";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { ClarificationState } from "@/types/api";

export function ClarificationPanel({
  testimonyId,
  token,
  state,
  isOperator,
  onChanged,
}: {
  testimonyId: string;
  token: string;
  state: ClarificationState | null;
  isOperator: boolean;
  onChanged: () => Promise<void>;
}) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(text: string) {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiFetch<ClarificationState>(
        `/testimonies/${testimonyId}/clarification/respond`,
        {
          method: "POST",
          token,
          body: {
            answer: text.trim(),
            question_id: state?.current_question?.id ?? null,
          },
        },
      );
      setAnswer("");
      await onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the answer.");
    } finally {
      setBusy(false);
    }
  }

  if (!state || state.total_count === 0) {
    return (
      <Card className="p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Scene clarification
        </h2>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          No clarification questions. Analysis did not need more scene detail.
        </p>
      </Card>
    );
  }

  const current = state.current_question;

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Scene clarification
        </h2>
        <span className="text-xs text-slate-400">
          {state.answered_count} / {state.total_count} answered
        </span>
      </div>

      {current ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-6 text-slate-800">{current.text}</p>
          {isOperator ? (
            <>
              <Field label="Witness answer" htmlFor="clarification-answer">
                <textarea
                  id="clarification-answer"
                  className={`${inputClass} min-h-24`}
                  maxLength={2000}
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="Record the witness's answer in their own words…"
                />
              </Field>
              {error ? <ErrorNote>{error}</ErrorNote> : null}
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setAnswer("I do not remember.");
                    void submit("I do not remember.");
                  }}
                >
                  I do not remember
                </Button>
                <Button
                  size="sm"
                  disabled={busy || !answer.trim()}
                  onClick={() => void submit(answer)}
                >
                  {busy ? "Saving…" : "Save answer"}
                </Button>
              </div>
              <p className="text-[11px] leading-5 text-slate-400">
                Unknown answers are preserved and stay unknown. This is scene clarification, not
                cross-examination.
              </p>
            </>
          ) : (
            <p className="text-xs leading-5 text-slate-500">
              Only a case operator can answer clarification questions.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-xs leading-5 text-emerald-700">
          All clarification questions have been answered.
        </p>
      )}

      <ol className="mt-4 space-y-2">
        {state.questions.map((question) => (
          <li key={question.id} className="rounded-md border border-stone-200 px-3 py-2">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs leading-5 text-slate-700">{question.text}</p>
              <Badge tone={question.status === "answered" ? "green" : "amber"}>
                {question.status}
              </Badge>
            </div>
            {question.answer ? (
              <div className="mt-1.5">
                <p className="text-xs leading-5 text-slate-800">
                  “{question.answer.answer_text}”
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {question.answer.answer_kind === "unknown" ? "Stored as unknown" : "Answer"} ·{" "}
                  {formatDateTime(question.answer.created_at)}
                </p>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}
