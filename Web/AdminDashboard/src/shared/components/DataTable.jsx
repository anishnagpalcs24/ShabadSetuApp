import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

export function DataTable({
  caption,
  ariaLabel,
  columns,
  rows = [],
  rowKey = (r, i) => r.id ?? i,
  emptyMessage = "No records found.",
  loading = false,
  pageSize: initialPageSize = 15,
  paginate = true,
  selectable = false,
  selectedIds = [],
  onSelectionChange = null,
}) {
  const [sortConfig, setSortConfig] = useState([]); // [{ key, dir }]
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const toggleSort = (colKey, multi = false) => {
    setSortConfig((prev) => {
      const existingIdx = prev.findIndex((s) => s.key === colKey);
      let next = [...prev];
      if (existingIdx >= 0) {
        const currentDir = next[existingIdx].dir;
        if (currentDir === "asc") {
          next[existingIdx] = { key: colKey, dir: "desc" };
        } else {
          next.splice(existingIdx, 1);
        }
      } else if (multi) {
        next.push({ key: colKey, dir: "asc" });
      } else {
        next = [{ key: colKey, dir: "asc" }];
      }
      return next;
    });
    setPage(1);
  };

  const sortedRows = useMemo(() => {
    if (!rows || rows.length === 0 || sortConfig.length === 0) return rows || [];
    const colMap = new Map(columns.map((c) => [c.key, c]));

    return [...rows].sort((a, b) => {
      for (const rule of sortConfig) {
        const col = colMap.get(rule.key);
        const valA = col?.sortValue ? col.sortValue(a) : a?.[rule.key];
        const valB = col?.sortValue ? col.sortValue(b) : b?.[rule.key];

        if (valA == null && valB == null) continue;
        if (valA == null) return rule.dir === "asc" ? 1 : -1;
        if (valB == null) return rule.dir === "asc" ? -1 : 1;

        let cmp = 0;
        if (typeof valA === "number" && typeof valB === "number") {
          cmp = valA - valB;
        } else {
          cmp = String(valA).localeCompare(String(valB), undefined, {
            numeric: true,
            sensitivity: "base",
          });
        }
        if (cmp !== 0) return rule.dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });
  }, [rows, columns, sortConfig]);

  const totalRows = sortedRows.length;
  const totalPages = paginate ? Math.max(1, Math.ceil(totalRows / pageSize)) : 1;
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const startIdx = paginate ? (safePage - 1) * pageSize : 0;
  const pagedRows = paginate
    ? sortedRows.slice(startIdx, startIdx + pageSize)
    : sortedRows;

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allPageSelected =
    selectable &&
    pagedRows.length > 0 &&
    pagedRows.every((r, idx) => selectedSet.has(rowKey(r, startIdx + idx)));

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    const pageIds = pagedRows.map((r, idx) => rowKey(r, startIdx + idx));
    if (allPageSelected) {
      onSelectionChange(selectedIds.filter((id) => !pageIds.includes(id)));
    } else {
      onSelectionChange(Array.from(new Set([...selectedIds, ...pageIds])));
    }
  };

  const toggleRow = (id) => {
    if (!onSelectionChange) return;
    if (selectedSet.has(id)) {
      onSelectionChange(selectedIds.filter((x) => x !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  if (loading) {
    return (
      <div className="table-wrap" aria-busy="true" aria-label="Loading table data">
        <table className="admin-table">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2, 3, 4].map((rIdx) => (
              <tr key={rIdx}>
                {columns.map((col) => (
                  <td key={col.key}>
                    <span className="skeleton-bar" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return (
      <div className="card card-warm" style={{ textAlign: "center", padding: 32 }}>
        <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
          {emptyMessage}
        </span>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div
        className="table-wrap"
        role="region"
        aria-label={ariaLabel || caption || "Data table"}
        tabIndex={0}
      >
        <table className="admin-table">
          {caption ? <caption>{caption}</caption> : null}
          <thead>
            <tr>
              {selectable ? (
                <th style={{ width: 38 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all rows on page"
                    checked={allPageSelected}
                    onChange={toggleAllOnPage}
                  />
                </th>
              ) : null}
              {columns.map((col) => {
                const sortable = col.sortable !== false;
                const activeRule = sortConfig.find((s) => s.key === col.key);
                const ariaSort = activeRule
                  ? activeRule.dir === "asc"
                    ? "ascending"
                    : "descending"
                  : "none";
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={sortable ? ariaSort : undefined}
                    className={col.align === "right" || col.numeric ? "num" : ""}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className="sort-header-btn"
                        title="Click to sort (Shift+Click for multi-column sort)"
                        onClick={(e) => toggleSort(col.key, e.shiftKey)}
                      >
                        <span>{col.header}</span>
                        {activeRule?.dir === "asc" ? (
                          <ArrowUp size={12} />
                        ) : activeRule?.dir === "desc" ? (
                          <ArrowDown size={12} />
                        ) : (
                          <ArrowUpDown size={11} style={{ opacity: 0.45 }} />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row, idx) => {
              const id = rowKey(row, startIdx + idx);
              return (
                <tr key={id}>
                  {selectable ? (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select row ${id}`}
                        checked={selectedSet.has(id)}
                        onChange={() => toggleRow(id)}
                      />
                    </td>
                  ) : null}
                  {columns.map((col) => (
                    <td key={col.key} className={col.numeric ? "num" : ""}>
                      {col.render ? col.render(row) : row[col.key] ?? "—"}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {paginate && totalRows > pageSize ? (
        <div className="table-pagination">
          <div className="row" style={{ gap: 8, fontSize: 12.5, color: "var(--text-muted)" }}>
            <span>
              Showing {startIdx + 1}–{Math.min(startIdx + pageSize, totalRows)} of{" "}
              {totalRows}
            </span>
            <select
              aria-label="Rows per page"
              className="select"
              style={{ width: 88, padding: "4px 8px", fontSize: 12 }}
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {[10, 15, 25, 50].map((sz) => (
                <option key={sz} value={sz}>
                  {sz} / pg
                </option>
              ))}
            </select>
          </div>

          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <span style={{ fontSize: 12.5, color: "var(--text-secondary)", paddingInline: 6 }}>
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default DataTable;
