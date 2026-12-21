import { useState, type ReactElement } from "react";
import { useCustomerReplied, useMessages } from "./hooks";
import { MessageList } from "./MessageList";
import { FormDialog } from "../../components/FormDialog";
import { Empty, LoadMore, PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { useCan } from "../../lib/entitlements";

/**
 * Every message to and from customers. Email goes out through the company's
 * mail server; SMS is a stub (AGENT.md §11), so a tester enters what the
 * customer replied with "Customer replied", and it arrives as a real reply.
 */
export default function Messages(): ReactElement {
  const messages = useMessages();
  const canReply = useCan("customer_message:receive");
  const replied = useCustomerReplied();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <PageHeader title="Messages" intro="To and from customers, newest first. Messages an agent writes end with “(written with our assistant)”."
        action={canReply && <Button size="sm" variant="outline" onClick={() => { replied.reset(); setOpen(true); }}>Customer replied…</Button>} />
      <div className="px-4 py-3">
        {messages.isPending ? <Spinner label="Loading messages" /> : messages.error ? <Refusal error={messages.error} />
          : messages.data.length === 0 ? <Empty>No messages yet.</Empty> : <MessageList messages={messages.data} />}
          <LoadMore list={messages.list} noun="messages" />
      </div>
      {open && (
        <FormDialog title="Customer replied (SMS stub)" confirm="Record the reply" onClose={() => setOpen(false)}
          description="For testing: enter an SMS as if the customer had sent it. It is matched to the customer by phone."
          pending={replied.isPending} error={replied.error}
          fields={[{ name: "phone", label: "From phone", type: "tel", required: true, placeholder: "0771234567" },
            { name: "body", label: "What they wrote", type: "textarea", required: true, placeholder: "YES" }]}
          onSubmit={(v) => replied.mutate({ phone: v.phone, body: v.body }, { onSuccess: () => setOpen(false) })} />
      )}
    </div>
  );
}
