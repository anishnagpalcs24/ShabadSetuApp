export function StatCard({ title, value, subtitle, icon: IconComponent }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        {IconComponent ? (
          <span className="stat-icon" aria-hidden="true">
            <IconComponent size={16} />
          </span>
        ) : null}
      </div>
      <div className="stat-value">{value}</div>
      {subtitle ? <div className="stat-foot">{subtitle}</div> : null}
    </div>
  );
}

export default StatCard;
