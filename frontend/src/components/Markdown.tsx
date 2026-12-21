/**
 * An agent's words, formatted. Agents write Markdown; this shows the parts they use —
 * paragraphs, bold, italics, inline code, lists, headings, tables, code blocks, http(s)
 * links and links to a page of this app ("/jobs", opened in place: the Screen Assistant
 * links only to pages on the person's menu) — as React elements. It never inserts HTML, so
 * whatever the text holds is shown as text (Decision 96). What a person types is shown as
 * typed, not through this.
 */
import { Fragment, type ReactElement, type ReactNode } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { cn } from "../lib/utils";

const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+(.*)$/;
const HEADING = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const FENCE = /^\s*```/;
const INLINE = /(`[^`]+`)|(\*\*[^*]+?\*\*|__[^_]+?__)|(\*[^*\s][^*]*?\*)|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/(?![/\\])[^\s)\\]*)\)/g;

type Block =
  | { kind: "paragraph"; lines: string[] }
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "code"; lines: string[] }
  | { kind: "rule" };

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** Splits the text into blocks, line by line. */
function blocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    if (FENCE.test(line)) {
      const code: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE.test(lines[i])) code.push(lines[i++]);
      out.push({ kind: "code", lines: code });
      i += 1;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && TABLE_DIVIDER.test(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push({ kind: "table", head, rows });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) { out.push({ kind: "heading", text: heading[1] }); i += 1; continue; }
    if (RULE.test(line)) { out.push({ kind: "rule" }); i += 1; continue; }
    const item = LIST_ITEM.exec(line);
    if (item) {
      const ordered = /\d/.test(item[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const next = LIST_ITEM.exec(lines[i]);
        if (next) { items.push(next[2]); i += 1; }
        else if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) { items[items.length - 1] += ` ${lines[i].trim()}`; i += 1; }
        else break;
      }
      out.push({ kind: "list", ordered, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !FENCE.test(lines[i]) && !HEADING.test(lines[i])
      && !LIST_ITEM.test(lines[i]) && !(lines[i].includes("|") && TABLE_DIVIDER.test(lines[i + 1] ?? ""))) {
      para.push(lines[i++]);
    }
    out.push({ kind: "paragraph", lines: para });
  }
  return out;
}

/** Bold, italics, inline code and links within one line; an app link needs a router. */
function inline(text: string, inApp: boolean): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${at}`;
    if (m[1]) out.push(<code key={key} className="rounded bg-raised px-1 font-mono text-[0.92em]">{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={key} className="font-semibold">{inline(m[2].slice(2, -2), inApp)}</strong>);
    else if (m[3]) out.push(<em key={key}>{inline(m[3].slice(1, -1), inApp)}</em>);
    else if (!m[5].startsWith("/")) out.push(<a key={key} href={m[5]} target="_blank" rel="noopener noreferrer" className="text-accent underline">{inline(m[4], inApp)}</a>);
    else if (inApp) out.push(<Link key={key} to={m[5]} className="text-accent underline">{inline(m[4], inApp)}</Link>);
    else out.push(<Fragment key={key}>{inline(m[4], inApp)}</Fragment>);
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function render(block: Block, key: number, inApp: boolean): ReactElement {
  switch (block.kind) {
    case "heading":
      return <p key={key} className="font-semibold">{inline(block.text, inApp)}</p>;
    case "rule":
      return <hr key={key} className="border-line" />;
    case "code":
      return <pre key={key} className="overflow-x-auto rounded-ds bg-raised p-2 font-mono text-xs">{block.lines.join("\n")}</pre>;
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return (
        <List key={key} className={cn("space-y-0.5 pl-5", block.ordered ? "list-decimal" : "list-disc")}>
          {block.items.map((it, n) => <li key={n}>{inline(it, inApp)}</li>)}
        </List>
      );
    }
    case "table":
      return (
        <div key={key} className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead><tr>{block.head.map((h, n) => <th key={n} className="border-b border-line px-2 py-1 font-semibold">{inline(h, inApp)}</th>)}</tr></thead>
            <tbody>
              {block.rows.map((r, n) => (
                <tr key={n}>{block.head.map((_, c) => <td key={c} className="border-b border-line px-2 py-1 align-top">{inline(r[c] ?? "", inApp)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return (
        <p key={key}>
          {block.lines.map((l, n) => <Fragment key={n}>{n > 0 && <br />}{inline(l, inApp)}</Fragment>)}
        </p>
      );
  }
}

export function Markdown({ text, className }: { text: string; className?: string }): ReactElement {
  const inApp = useInRouterContext();
  return <div className={cn("space-y-2 leading-relaxed", className)}>{blocks(text).map((b, n) => render(b, n, inApp))}</div>;
}
