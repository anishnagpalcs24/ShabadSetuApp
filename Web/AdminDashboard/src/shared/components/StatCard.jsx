export function StatCard({ title, value, subtitle, icon: IconComponent }) {
  return (
    <div className="ac-kpi-card">
      <div className="stat-top">
        <span className="ac-kpi-label">{title}</span>
        {IconComponent ? (
          <span className="stat-icon" aria-hidden="true">
            <IconComponent size={15} />
          </span>
        ) : null}
      </div>
      <div className="ac-kpi-value">{value}</div>
      {subtitle ? <div className="stat-foot" style={{ marginTop: 4 }}>{subtitle}</div> : null}
    </div>
  );
}

export default StatCard;
