import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "../ui/Button";
import { Popover } from "../ui/Popover";
import { useAuth } from "../../store/auth";

/** The signed-in person: their email, My access, and signing out. */
export function ProfileMenu(): ReactElement {
  const email = useAuth((s) => s.email);
  const clear = useAuth((s) => s.clear);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const initials = (email ?? "?").slice(0, 2).toUpperCase();

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      className="right-0 w-64 p-3"
      trigger={
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label="Your account"
          aria-expanded={open}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-raised font-mono text-xs font-semibold text-fg hover:bg-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {initials}
        </button>
      }
    >
      <p className="truncate text-sm text-fg">{email}</p>
      <div className="mt-3 flex flex-col gap-2">
        <Link to="/me/access" onClick={() => setOpen(false)} className="text-sm text-neutral hover:text-fg">
          My access
        </Link>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            clear();
            queryClient.clear();
          }}
        >
          Sign out
        </Button>
      </div>
    </Popover>
  );
}
