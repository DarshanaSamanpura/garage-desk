// What the Screen Assistant is told about the screen (CRADLE-DECISIONS.md #99–#101,
// Decision 106): the page, the record it shows, the menu this person sees and the
// position they act in. The shell publishes it once; a page with a record names it
// with useScreenRecord. Nothing is sent until the person asks the assistant.

import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useNavSections } from "./nav";
import { useScreenDescription } from "../../lib/screen";
import { useActingSeatId, useSeats } from "../../lib/seats";
import { useScreenState } from "../../store/screen";
import type { MenuItem, ScreenRecord } from "../../types/screen";

/** The person's menu as the left navigation shows it — the only places help may link to. */
export function useMenu(): MenuItem[] {
  return useNavSections().flatMap((s) =>
    s.items.map((i) => ({ label: s.title ? `${s.title} → ${i.label}` : i.label, path: i.to })));
}

/** Publish the current screen. Call once, inside <ScreenProvider>. */
export function useShellScreen(): void {
  const { pathname } = useLocation();
  const menu = useMenu();
  const acting = useActingSeatId();
  const seat = useSeats().data?.seats.find((s) => s.id === acting)?.title;
  const record = useScreenState((s) => s.record);
  useScreenDescription({ page: pathname, menu, ...(seat ? { seat } : {}), ...(record ? { record } : {}) });
}

/** The record this page shows, while it is open. */
export function useScreenRecord(record: ScreenRecord | null): void {
  const setRecord = useScreenState((s) => s.setRecord);
  const key = JSON.stringify(record);
  useEffect(() => {
    setRecord(JSON.parse(key) as ScreenRecord | null);
    return () => setRecord(null);
  }, [key, setRecord]);
}
