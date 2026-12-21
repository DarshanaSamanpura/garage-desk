import { useEffect, useState, type ReactElement } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BillForm, DocumentView } from "./components/BillPanels";
import { useWaitingDocuments } from "./hooks";
import { PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Spinner } from "../../components/ui/Spinner";
import { isApiError } from "../../lib/api";
import { useCan } from "../../lib/entitlements";
import { apiBlob } from "../../lib/files";
import { when } from "../../lib/money";
import { useAuth } from "../../store/auth";

/**
 * A bill waiting to be recorded (Decision 82): the stored document beside what
 * was read from it, so a person can record what the Parts agent could not.
 */
export default function DocumentReview(): ReactElement {
  const { documentId = "" } = useParams();
  const documents = useWaitingDocuments();
  const doc = documents.data?.find((d) => d.id === documentId);
  if (documents.isPending) return <div className="p-4"><Spinner label="Loading the bill" /></div>;
  if (documents.error) return <Refusal error={documents.error} className="m-4" />;
  if (!doc) return <p className="p-4 text-sm">Not found, or already recorded. <Link to="/supplier-bills" className="text-neutral hover:text-fg">Supplier bills</Link></p>;
  return (
    <div>
      <PageHeader title={<><Link to="/supplier-bills" className="text-muted hover:text-fg">Supplier bills</Link> / {doc.filename}</>}
        intro={`${doc.garage} · uploaded ${when(doc.uploaded_at)} · ${doc.status === "read" ? "read" : "not read yet"}`} />
      <div className="grid gap-4 p-4 lg:grid-cols-2">
        <StoredFile documentId={doc.id} contentType={doc.content_type} name={doc.filename} />
        <BillForm documentId={doc.id} already={doc.reading} />
      </div>
    </div>
  );
}

function StoredFile({ documentId, contentType, name }: { documentId: string; contentType: string; name: string }): ReactElement {
  const allowed = useCan("supplier_bill:view_document");
  const token = useAuth((s) => s.token);
  const blob = useQuery({ queryKey: ["garage", "bill-file", documentId, token], enabled: allowed && !!token, staleTime: Infinity,
    retry: (n: number, err: Error) => !isApiError(err) && n < 2,
    queryFn: () => apiBlob(`/api/bill-documents/${encodeURIComponent(documentId)}/file`, token) });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob.data || typeof URL.createObjectURL !== "function") return;
    const next = URL.createObjectURL(blob.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob.data]);
  if (!allowed) return <p className="text-sm text-muted">Your seat may not open the stored bill.</p>;
  if (blob.error) return <Refusal error={blob.error} />;
  return <DocumentView url={url} contentType={contentType} name={name} />;
}
