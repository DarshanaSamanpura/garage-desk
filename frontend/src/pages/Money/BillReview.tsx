import { useEffect, useRef, useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { BillForm, DocumentView } from "./components/BillPanels";
import { useUploadBill } from "./hooks";
import { PageHeader } from "../../components/Page";
import { Refusal } from "../../components/Refusal";
import { Button } from "../../components/ui/Button";
import { Label } from "../../components/ui/Label";
import { Select } from "../../components/ui/Select";
import { useCompany } from "../../lib/company";
import { useCan } from "../../lib/entitlements";
import { readBase64 } from "../../lib/files";

/**
 * Entering a supplier bill (Decision 85): type its figures, or upload the bill first
 * and have them read in, then check and record it against its purchase order. An
 * upload is kept with the bill and also wakes the garage's Parts agent, which may
 * record it first; then recording here is refused.
 */
export default function BillReview(): ReactElement {
  const company = useCompany();
  const canUpload = useCan("supplier_bill:upload");
  const upload = useUploadBill();
  const picker = useRef<HTMLInputElement>(null);
  const [garage, setGarage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const garages = company.data?.garages ?? [];

  useEffect(() => {
    if (!file || typeof URL.createObjectURL !== "function") return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function pick(chosen: File | undefined): Promise<void> {
    if (!chosen) return;
    setFile(chosen);
    upload.mutate({ filename: chosen.name, content_type: chosen.type, content_base64: await readBase64(chosen), garage: garage || null });
  }

  return (
    <div>
      <PageHeader title={<><Link to="/supplier-bills" className="text-muted hover:text-fg">Supplier bills</Link> / Enter a bill</>}
        intro="Type the bill in, or upload it first (a PDF, PNG or JPEG, 10 MB at most) to have it read in and kept with the bill." />
      <div className="grid gap-4 p-4 lg:grid-cols-2">
        {canUpload && (
          <div className="space-y-2">
            {!file ? (
              <div className="space-y-3 rounded-ds-lg border border-line bg-surface p-3">
                <p className="text-sm text-muted">Optional: upload the supplier's bill.</p>
                {garages.length > 1 && (
                  <div className="max-w-xs space-y-1">
                    <Label htmlFor="bill-garage">For the garage</Label>
                    <Select id="bill-garage" value={garage} onChange={(e) => setGarage(e.target.value)}>
                      <option value="">Mine (if I work at one garage)</option>
                      {garages.map((g) => <option key={g.garage} value={g.garage}>{g.name}</option>)}
                    </Select>
                  </div>
                )}
                <input ref={picker} type="file" accept="application/pdf,image/png,image/jpeg" className="sr-only"
                  aria-label="Choose the bill" onChange={(e) => void pick(e.target.files?.[0])} />
                <Button variant="outline" onClick={() => picker.current?.click()}>Upload the bill</Button>
              </div>
            ) : <DocumentView url={preview} contentType={file.type} name={file.name} />}
            <Refusal error={upload.error} />
            {upload.isError && <Button size="sm" variant="outline" onClick={() => { setFile(null); upload.reset(); }}>Choose again</Button>}
            {upload.isPending && <p className="text-sm text-muted">Uploading…</p>}
          </div>
        )}
        {/* keyed by the upload, so a bill read in starts a fresh form */}
        <BillForm key={upload.data?.id ?? "typed"} documentId={upload.data?.id} />
      </div>
    </div>
  );
}
