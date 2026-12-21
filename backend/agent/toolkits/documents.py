"""Document and report tools. DERIVED FROM AGENT.md §5 (Documents & export,
Reports). A garage summary is also what a manager's assistant sends on a weekly
schedule."""

from __future__ import annotations

from agent.services.documents import export_csv, garage_summary, render_pdf
from agent.tools import CustomTool, register_tool

DOCUMENT_TOOLS = [
    CustomTool("render_pdf", "A PDF for a customer: an estimate (give the job), an invoice or "
               "a statement (give the customer).", render_pdf),
    CustomTool("export_csv", "Export the jobs board, invoices, stock or customers as CSV.",
               export_csv),
    CustomTool("garage_summary", "How a week went in your garages: jobs, invoiced and collected, "
               "work waiting, overdue invoices.", garage_summary),
]

for _tool in DOCUMENT_TOOLS:
    register_tool(_tool)
