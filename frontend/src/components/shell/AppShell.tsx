import type { ReactElement } from "react";
import { Outlet } from "react-router-dom";
import { AssistantPanel } from "./AssistantPanel";
import { LeftNav } from "./LeftNav";
import { useShellScreen } from "./screen";
import { TopBar } from "./TopBar";
import { ScreenProvider } from "../ScreenProvider";
import { useUi } from "../../store/ui";

/**
 * The frame around every signed-in screen (AGENT.md §8, the reviewed design):
 * the top bar, the capability-gated navigation, the page, and the assistant
 * panel when it is open. Inside <ScreenProvider>, so the Screen Assistant knows
 * the screen and the form open on it (CRADLE-DECISIONS.md #99–#101).
 */
export function AppShell(): ReactElement {
  return (
    <ScreenProvider>
      <Frame />
    </ScreenProvider>
  );
}

function Frame(): ReactElement {
  const assistantOpen = useUi((s) => s.assistantOpen);
  useShellScreen();
  return (
    <div className="flex h-full flex-col bg-canvas text-fg">
      <TopBar />
      <div className="relative flex min-h-0 flex-1">
        <LeftNav />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        {assistantOpen && <AssistantPanel />}
      </div>
    </div>
  );
}
