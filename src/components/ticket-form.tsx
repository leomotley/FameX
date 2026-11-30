"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createTicketAction, replyTicketAction, type TicketState } from "@/lib/actions/support";
import { useFormTone } from "./claim-fx";
import { Field, TextArea, TextInput } from "./ui/field";

export function TicketForm({ labels, error }: { labels: { subject: string; message: string; send: string }; error: string }) {
  const [state, action] = useActionState(createTicketAction, {} as TicketState);
  const router = useRouter();
  useFormTone(state.error);
  useEffect(() => {
    if (state.notice && state.notice !== "sent") router.push(`/support/${state.notice}`);
  }, [router, state.notice]);
  return (
    <form action={action} className="grid gap-4">
      <Field label={labels.subject}>
        <TextInput name="subject" required invalid={Boolean(state.error)} aria-invalid={Boolean(state.error)} />
      </Field>
      <Field label={labels.message}>
        <TextArea name="body" required invalid={Boolean(state.error)} aria-invalid={Boolean(state.error)} />
      </Field>
      {state.error ? <p className="text-sm text-danger">{error}</p> : null}
      <button className="fx-btn fx-btn-primary w-full">{labels.send}</button>
    </form>
  );
}

export function ReplyForm({
  ticketId,
  label,
  error,
  placeholder,
  note,
  manage = false,
}: {
  ticketId: string;
  label: string;
  error: string;
  placeholder?: string;
  note?: string;
  manage?: boolean;
}) {
  const [state, action] = useActionState(replyTicketAction, {} as TicketState);
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  useFormTone(state.error);
  useEffect(() => {
    if (state.notice !== "sent") return;
    form.current?.reset();
    router.refresh();
  }, [router, state.notice]);
  return (
    <form ref={form} action={action} className="grid gap-4">
      <input type="hidden" name="ticketId" value={ticketId} />
      <TextArea
        name="body"
        required
        placeholder={placeholder}
        aria-label={placeholder || label}
        invalid={Boolean(state.error)}
        aria-invalid={Boolean(state.error)}
      />
      {note ? <p className="text-sm text-ink-muted">{note}</p> : null}
      {state.error ? <p className="text-sm text-danger">{error}</p> : null}
      {manage ? (
        <div className="flex flex-wrap gap-2">
          <button className="fx-btn fx-btn-outline" name="andClose" value="1" type="submit">
            Send and close
          </button>
          <button className="fx-btn fx-btn-primary" type="submit">
            Send reply
          </button>
        </div>
      ) : (
        <button className="fx-btn fx-btn-primary w-fit">{label}</button>
      )}
    </form>
  );
}
