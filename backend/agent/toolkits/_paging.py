"""The words every list tool ends its description with (Decision 95).

Private: its name starts ``_``, so toolkit discovery skips it.
"""

#: Garage Desk's lists come a page at a time, so an agent is told how to read on.
PAGE_NOTE = (" Returns {items, next_cursor}, a page at a time: when next_cursor is not null, "
             "call again with it as cursor for the rest.")
