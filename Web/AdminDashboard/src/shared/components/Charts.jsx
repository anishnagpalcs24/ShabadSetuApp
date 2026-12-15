export function TrendBarChart({
  title,
  data = [],
  valueKey = "value",
  labelKey = "label",
  color = "#1E4639",
  formatValue = (v) => String(v),
}) {
  if (!data || data.length === 0) {
    return (
      <div className="card">
        <div className="card-title-row">
          <h3 className="card-title">{title}</h3>
        </div>
        <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
          No data recorded in the selected date range yet.
        </p>
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => Number(d[valueKey] || 0)), 1);

  return (
    <div className="card">
      <div className="card-title-row">
        <h3 className="card-title">{title}</h3>
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Peak: {formatValue(maxVal)}
        </span>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: 6,
          height: 140,
          paddingTop: 12,
        }}
        role="img"
        aria-label={title}
      >
        {data.map((item, idx) => {
          const val = Number(item[valueKey] || 0);
          const heightPct = Math.max((val / maxVal) * 100, val > 0 ? 6 : 2);
          return (
            <div
              key={`${item[labelKey]}-${idx}`}
              title={`${item[labelKey]}: ${formatValue(val)}`}
              style={{
                flex: 1,
                minWidth: 10,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "flex-end",
                height: "100%",
                gap: 4,
              }}
            >
              <div
                style={{
                  width: "100%",
                  maxWidth: 28,
                  height: `${heightPct}%`,
                  background: val > 0 ? color : "#E8E2D5",
                  borderRadius: "4px 4px 2px 2px",
                  transition: "height 0.2s ease",
                }}
              />
              <span
                style={{
                  fontSize: 10,
                  color: "var(--text-muted)",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "100%",
                }}
              >
                {String(item[labelKey] || "").slice(5, 10) || item[labelKey]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default TrendBarChart;
