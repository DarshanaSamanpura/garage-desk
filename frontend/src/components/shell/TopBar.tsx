import type { ReactElement } from "react";
import { InboxCount } from "./InboxCount";
import { ProfileMenu } from "./ProfileMenu";
import { SearchBox } from "./SearchBox";
import { SeatSwitcher } from "./SeatSwitcher";
import { AgentIcon } from "../AgentIcon";
import { Button } from "../ui/Button";
import { useCompany } from "../../lib/company";
import { useUi } from "../../store/ui";

/** Always on screen: the company, who you act as, search, the inbox, the assistant, your account. */
export function TopBar(): ReactElement {
  const assistantOpen = useUi((s) => s.assistantOpen);
  const setAssistantOpen = useUi((s) => s.setAssistantOpen);
  const menuOpen = useUi((s) => s.menuOpen);
  const setMenuOpen = useUi((s) => s.setMenuOpen);
  const company = useCompany().data?.company;

  return (
    <header className="relative flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <Button
        variant="ghost"
        size="sm"
        className="md:hidden"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        Menu
      </Button>
      <span className="font-mono text-sm font-semibold tracking-wider text-fg">GARAGE DESK</span>
      {company && <span className="hidden text-sm font-medium text-fg md:inline">{company}</span>}
      <div className="hidden min-w-0 sm:block">
        <SeatSwitcher />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <div className="hidden md:block"><SearchBox /></div>
        <InboxCount />
        <Button
          variant={assistantOpen ? "outline" : "ghost"}
          size="sm"
          aria-pressed={assistantOpen}
          onClick={() => setAssistantOpen(!assistantOpen)}
          className="gap-1.5 text-agent"
        >
          <AgentIcon /> Assistant
        </Button>
        <ProfileMenu />
      </div>
    </header>
  );
}
