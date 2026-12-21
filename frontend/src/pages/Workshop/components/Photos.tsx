import { useEffect, useRef, useState, type ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAttachPhoto } from "../hooks";
import { Refusal } from "../../../components/Refusal";
import { Button } from "../../../components/ui/Button";
import { isApiError } from "../../../lib/api";
import { useCan } from "../../../lib/entitlements";
import { apiBlob, readBase64 } from "../../../lib/files";
import { useAuth } from "../../../store/auth";

/**
 * Photos on a finding (Decision 80): what the mechanic saw, for the advisor who
 * prices it. Up to five JPEG or PNG; never shown to customers.
 */
export function Photos({ estimateId, photoIds, large = false }: { estimateId: string; photoIds: string[]; large?: boolean }): ReactElement {
  const canView = useCan("estimate:view_photo");
  const canAttach = useCan("estimate:attach_photo");
  const attach = useAttachPhoto(estimateId);
  const picker = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined): Promise<void> {
    if (!file) return;
    attach.mutate({ content_type: file.type, content_base64: await readBase64(file) });
  }

  return (
    <div className="space-y-1">
      {canView && photoIds.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Photos">
          {photoIds.map((id, i) => <li key={id}><Thumb photoId={id} label={`Photo ${i + 1}`} large={large} /></li>)}
        </ul>
      )}
      {canAttach && photoIds.length < 5 && (
        <>
          <input ref={picker} type="file" accept="image/jpeg,image/png" capture="environment" className="sr-only"
            aria-label="Choose a photo" onChange={(e) => void pick(e.target.files?.[0])} />
          <Button size={large ? "lg" : "sm"} variant="outline" disabled={attach.isPending} onClick={() => picker.current?.click()}>
            {attach.isPending ? "Uploading…" : "Add a photo"}
          </Button>
        </>
      )}
      <Refusal error={attach.error} />
    </div>
  );
}

function Thumb({ photoId, label, large }: { photoId: string; label: string; large: boolean }): ReactElement {
  const token = useAuth((s) => s.token);
  const blob = useQuery({ queryKey: ["garage", "photo", photoId, token], enabled: !!token, staleTime: Infinity,
    retry: (n: number, err: Error) => !isApiError(err) && n < 2,
    queryFn: () => apiBlob(`/api/photos/${encodeURIComponent(photoId)}`, token) });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob.data || typeof URL.createObjectURL !== "function") return;
    const next = URL.createObjectURL(blob.data);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob.data]);
  if (blob.error) return <Refusal error={blob.error} />;
  const size = large ? "h-32 w-32" : "h-16 w-16";
  return url
    ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={label} className={`${size} rounded-ds border border-line object-cover`} /></a>
    : <span role="img" aria-label={label} className={`block ${size} rounded-ds border border-line bg-raised`} />;
}
