import type { ReactElement } from "react";
import { NavLink } from "react-router-dom";
import { useNavSections } from "./nav";
import { useUi } from "../../store/ui";
import { cn } from "../../lib/utils";

/** The capability-gated navigation; a drawer under the top bar on narrow screens. */
export function LeftNav({ className }: { className?: string }): ReactElement {
  const sections = useNavSections();
  const menuOpen = useUi((s) => s.menuOpen);
  const setMenuOpen = useUi((s) => s.setMenuOpen);
  return (
    <nav
      aria-label="Main"
      className={cn(
        "w-52 shrink-0 border-r border-line bg-surface overflow-y-auto py-3",
        menuOpen ? "block absolute inset-y-0 left-0 z-40 md:static" : "hidden md:block",
        className,
      )}
    >
      {sections.map((section) => (
        <div key={section.title ?? "top"} className="mb-3">
          {section.title && (
            <h2 className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted">
              {section.title}
            </h2>
          )}
          <ul>
            {section.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === "/"}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "block px-3 py-1.5 text-sm text-fg hover:bg-raised",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                      isActive && "bg-accent-dim font-medium border-l-2 border-accent pl-2.5",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
