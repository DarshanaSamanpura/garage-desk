import { useId, type ReactElement, type ReactNode } from "react";
import { cn } from "../lib/utils";
import type { PagedList } from "../lib/paging";
import { Button } from "./ui/Button";

/** A screen's title row: what it is, one line on why, and its main action. */
export function PageHeader({ title, intro, action }: PageHeaderProps): ReactElement {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3">
      <div className="min-w-0">
        <h1 className="text-lg font-semibold text-fg">{title}</h1>
        {intro && <p className="mt-0.5 max-w-3xl text-sm text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

interface PageHeaderProps {
  title: ReactNode;
  intro?: ReactNode;
  action?: ReactNode;
}

/** A titled block on a detail page, named by its heading, with its own write control on the right. */
export function Section({ title, count, action, children, className }: SectionProps): ReactElement {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("border-b border-line px-4 py-3", className)}>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={headingId} className="text-sm font-semibold text-fg">
          {title}
          {count !== undefined && <span className="ml-2 font-mono text-muted">{count}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

interface SectionProps {
  title: string;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** The muted line shown where a list has nothing in it. */
export function Empty({ children }: { children: ReactNode }): ReactElement {
  return <p className="py-2 text-sm text-muted">{children}</p>;
}

/**
 * The end of a paged list (rule F12): how many are shown, and "Load more" while
 * the server has another page. Renders nothing for a list that fits on one page
 * and has no total to report.
 */
export function LoadMore<T>({ list, noun }: LoadMoreProps<T>): ReactElement | null {
  const { items, total, hasMore, loadMore, query } = list;
  if (!hasMore && (total === undefined || total <= items.length)) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 py-2 text-sm text-muted">
      <span>{total !== undefined ? `Showing ${items.length} of ${total} ${noun}` : `Showing ${items.length} ${noun}`}</span>
      {hasMore && (
        <Button size="sm" variant="outline" onClick={loadMore} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}
    </div>
  );
}

interface LoadMoreProps<T> {
  list: PagedList<T>;
  /** What the list holds, plural: "people and positions", "groups". */
  noun: string;
}
