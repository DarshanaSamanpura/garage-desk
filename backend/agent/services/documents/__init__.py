"""Documents and reports — PDFs for customers, CSV exports, the weekly garage
summary (AGENT.md §5). Each reads through the capabilities that guard the data."""

from agent.services.documents.pdf import render_pdf
from agent.services.documents.reports import export_csv, garage_summary

__all__ = ["export_csv", "garage_summary", "render_pdf"]
