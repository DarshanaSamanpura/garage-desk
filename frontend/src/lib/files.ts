// Files the backend sends as bytes rather than JSON — an estimate's photo, an
// invoice PDF, a CSV export. Same token and the same refusals as apiRequest, so
// a failure is still an ApiError for <Refusal>.

import { ApiError } from "./api";

export async function apiBlob(path: string, token: string | null): Promise<Blob> {
  const headers = new Headers();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(path, { headers });
  if (!res.ok) {
    let detail = res.statusText;
    let capability: string | undefined;
    try {
      const body: unknown = await res.json();
      if (body && typeof body === "object") {
        const { detail: d, capability: c } = body as Record<string, unknown>;
        if (typeof d === "string") detail = d;
        if (typeof c === "string") capability = c;
      }
    } catch {
      // not JSON — keep the status text
    }
    throw new ApiError(res.status, detail, capability);
  }
  return res.blob();
}

/** Hand a downloaded file to the browser under `filename`. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** A file the person picked, as the base64 the upload routes take. */
export function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result);
      resolve(text.slice(text.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error("could not read the file"));
    reader.readAsDataURL(file);
  });
}
