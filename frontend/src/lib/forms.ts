// Turning a form's strings into what the routes take.

/** "" → null; otherwise the number, or null when it is not one. */
export function numberOrNull(text: string | undefined): number | null {
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export const orNull = (text: string | undefined): string | null => (text ? text : null);
