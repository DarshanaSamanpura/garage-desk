import { useState, type ReactElement } from "react";
import { useMessages, useNotifyReady, useSendEmail, useSendSms } from "./hooks";
import { MessageList } from "./MessageList";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { useCan } from "../../lib/entitlements";
import type { JobDetail } from "../../types/garage";

/**
 * The job's messages with its customer, and writing one. A person's message is
 * sent as written — the assistant's label is only for what an agent writes
 * (AGENT.md §8). "Tell them it's ready" sends the garage's ready message.
 */
export function JobMessages({ job }: { job: JobDetail }): ReactElement {
  const can = { list: useCan("customer_message:list"), sms: useCan("customer:sms"), email: useCan("customer:email"),
    ready: useCan("customer:notify_ready") };
  const messages = useMessages({ jobId: job.id }, can.list);
  const sms = useSendSms(job.customer_id);
  const email = useSendEmail(job.customer_id);
  const ready = useNotifyReady(job.id);
  const [open, setOpen] = useState<"sms" | "email" | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {can.sms && <Button size="sm" variant="outline" onClick={() => { sms.reset(); setOpen("sms"); }}>Text the customer</Button>}
        {can.email && <Button size="sm" variant="outline" onClick={() => { email.reset(); setOpen("email"); }}>Email the customer</Button>}
        {can.ready && job.status === "completed" && (
          <Button size="sm" disabled={ready.isPending} onClick={() => ready.mutate(undefined)}>Tell them it's ready</Button>
        )}
      </div>
      <Refusal error={ready.error} />
      {ready.isSuccess && <p role="status" className="text-sm text-positive">The customer has been told.</p>}
      {!can.list ? <p className="text-sm text-muted">Your seat does not see customer messages.</p>
        : messages.error ? <Refusal error={messages.error} />
        : messages.data && messages.data.length === 0 ? <Empty>No messages about this job.</Empty>
        : messages.data ? <MessageList messages={messages.data} linkJobs={false} /> : null}
        <LoadMore list={messages.list} noun="messages" />
      {open === "sms" && (
        <FormDialog title={`Text about ${job.registration}`} confirm="Send the text" onClose={() => setOpen(null)}
          pending={sms.isPending} error={sms.error}
          fields={[{ name: "body", label: "Message", type: "textarea", required: true }]}
          onSubmit={(v) => sms.mutate({ body: v.body, job_id: job.id }, { onSuccess: () => setOpen(null) })} />
      )}
      {open === "email" && (
        <FormDialog title={`Email about ${job.registration}`} confirm="Send the email" onClose={() => setOpen(null)}
          pending={email.isPending} error={email.error}
          fields={[{ name: "subject", label: "Subject", required: true, initial: `Your ${job.vehicle} (${job.registration})` },
            { name: "body", label: "Message", type: "textarea", required: true }]}
          onSubmit={(v) => email.mutate({ subject: v.subject, body: v.body, job_id: job.id }, { onSuccess: () => setOpen(null) })} />
      )}
    </div>
  );
}
