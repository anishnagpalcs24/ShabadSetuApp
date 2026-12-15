export function DataTable({
  caption,
  ariaLabel,
  columns,
  rows,
  rowKey = (r, i) => r.id ?? i,
  emptyMessage = "No records found.",
  loading = false,
}) {
  if (loading) {
    return (
      <div className="card card-warm" style={{ textAlign: "center", padding: 32 }}>
        <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
          Loading records...
        </span>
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
            {columns.map((col) => (
              <th key={col.key} scope="col" className={col.align === "right" ? "num" : ""}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={rowKey(row, idx)}>
              {columns.map((col) => (
                <td key={col.key} className={col.numeric ? "num" : ""}>
                  {col.render ? col.render(row) : row[col.key] ?? "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
