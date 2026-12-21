import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Markdown } from "../src/components/Markdown";

describe("Markdown", () => {
  it("shows bold, italics, code and an http link", () => {
    render(<Markdown text={"**Job 12** is *ready* — see `BP-100` at [the job](https://garage.example/jobs/12)."} />);
    expect(screen.getByText("Job 12").tagName).toBe("STRONG");
    expect(screen.getByText("ready").tagName).toBe("EM");
    expect(screen.getByText("BP-100").tagName).toBe("CODE");
    expect(screen.getByRole("link", { name: "the job" })).toHaveAttribute("href", "https://garage.example/jobs/12");
  });

  it("shows bullet and numbered lists, and a heading as a bold line", () => {
    render(<Markdown text={"## Today\n- oil change\n- brake pads\n\n1. book\n2. quote"} />);
    expect(screen.getByText("Today")).toHaveClass("font-semibold");
    const [bullets, numbers] = screen.getAllByRole("list");
    expect(bullets.tagName).toBe("UL");
    expect(within(bullets).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["oil change", "brake pads"]);
    expect(numbers.tagName).toBe("OL");
    expect(within(numbers).getAllByRole("listitem")).toHaveLength(2);
  });

  it("shows a table, filling short rows", () => {
    render(<Markdown text={"Stock:\n| Part | Left | Order |\n| :-- | --: | --- |\n| BP-100 | 2 | yes |\n| OF-7 | 9 |"} />);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[2]).getAllByRole("cell").map((c) => c.textContent)).toEqual(["OF-7", "9", ""]);
    expect(screen.getByText("Stock:")).toBeInTheDocument();
  });

  it("keeps line breaks in a paragraph and shows a code block as written", () => {
    const { container } = render(<Markdown text={"Dear Ruwan,\nyour car is ready.\n\n```\nsum = 2 + 2\n```"} />);
    expect(container.querySelector("p br")).not.toBeNull();
    expect(container.querySelector("pre")).toHaveTextContent("sum = 2 + 2");
  });

  it("never turns text into markup, and links only http(s)", () => {
    const { container } = render(<Markdown text={'<script>alert(1)</script> <b>x</b> [bad](javascript:alert(1))'} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(container).toHaveTextContent("<script>alert(1)</script> <b>x</b> [bad](javascript:alert(1))");
  });

  it("links a page of this app in place, inside the app's router", () => {
    render(<MemoryRouter><Markdown text={"Open [Workshop → Job board](/jobs) or **[the labour list](/labour)**."} /></MemoryRouter>);
    const board = screen.getByRole("link", { name: "Workshop → Job board" });
    expect(board).toHaveAttribute("href", "/jobs");
    expect(board).not.toHaveAttribute("target");
    expect(screen.getByRole("link", { name: "the labour list" })).toHaveAttribute("href", "/labour");
  });

  it("never links another site through a path, and shows an app link's words without a router", () => {
    const { container } = render(<MemoryRouter><Markdown text={"[a](//evil.example) [b](/\\evil.example) [c](javascript:alert(1))"} /></MemoryRouter>);
    expect(screen.queryByRole("link")).toBeNull();
    expect(container).toHaveTextContent("[a](//evil.example)");
    render(<Markdown text={"See [the job board](/jobs)."} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/See the job board\./)).toBeInTheDocument();
  });

  it("leaves snake_case and lone asterisks alone", () => {
    render(<Markdown text={"call ask_owner_now for 2 * 3 parts"} />);
    expect(screen.getByText("call ask_owner_now for 2 * 3 parts").tagName).toBe("P");
  });
});
