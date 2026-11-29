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

export function ReplyForm({ ticketId, label, error }: { ticketId: string; label: string; error: string }) {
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
      <TextArea name="body" required aria-label={label} invalid={Boolean(state.error)} aria-invalid={Boolean(state.error)} />
      {state.error ? <p className="text-sm text-danger">{error}</p> : null}
      <button className="fx-btn fx-btn-primary w-fit">{label}</button>
    </form>
  );
}
