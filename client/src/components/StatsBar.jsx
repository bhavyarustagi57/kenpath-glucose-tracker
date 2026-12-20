export default function StatsBar({ stats }) {
  if (!stats) {
    return null;
  }

  if (stats.count === 0) {
    return (
      <p className="stats-empty muted">
        No readings in the last {stats.days} days. Stats appear once you log one.
      </p>
    );
  }

  return (
    <section className="stats" aria-label="Summary of recent readings">
      <div className="stat">
        <span className="stat-label">Average</span>
        <span className="stat-value">
          {stats.average}
          <span className="unit">mg/dL</span>
        </span>
        <span className="stat-foot">last {stats.days} days</span>
      </div>

      <div className="stat">
        <span className="stat-label">Readings</span>
        <span className="stat-value">{stats.count}</span>
        <span className="stat-foot">in the same window</span>
      </div>

      <div className="stat">
        <span className="stat-label">In range</span>
        <span className="stat-value">{stats.inRangePercent}%</span>
        <span className="stat-foot">
          {stats.inRange} of {stats.count} between {stats.targetMin}-{stats.targetMax}
        </span>
      </div>

      <div className="stat">
        <span className="stat-label">Low / high</span>
        <span className="stat-value">
          {stats.min}
          <span className="unit">to</span>
          {stats.max}
        </span>
        <span className="stat-foot">mg/dL</span>
      </div>
    </section>
  );
}
