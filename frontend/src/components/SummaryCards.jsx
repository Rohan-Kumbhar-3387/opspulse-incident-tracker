import { Activity, AlertTriangle, Clock, Server } from 'lucide-react';

export function SummaryCards({ summary, loading }) {
  const services = summary?.services;
  const incidents = summary?.incidents;

  const operationalCount = services?.byStatus?.operational ?? 0;
  const totalServices = services?.total ?? 0;
  const activeIncidents = incidents?.active ?? 0;
  const p1Active = incidents?.activeBySeverity?.P1 ?? 0;
  const mttr = incidents?.avgResolutionMinutes;

  const cards = [
    {
      label: 'Active Incidents',
      value: loading ? '—' : activeIncidents,
      sub: `${incidents?.byStatus?.open ?? 0} open · ${incidents?.byStatus?.investigating ?? 0} investigating`,
      icon: Activity,
    },
    {
      label: 'Critical P1 Active',
      value: loading ? '—' : p1Active,
      sub: `${incidents?.activeBySeverity?.P2 ?? 0} P2 high · ${incidents?.activeBySeverity?.P3 ?? 0} P3 medium`,
      icon: AlertTriangle,
    },
    {
      label: 'Services Operational',
      value: loading ? '—' : `${operationalCount}/${totalServices}`,
      sub: `${services?.byStatus?.outage ?? 0} outage · ${services?.byStatus?.degraded ?? 0} degraded`,
      icon: Server,
    },
    {
      label: 'Avg Resolution (MTTR)',
      value: loading ? '—' : mttr !== null && mttr !== undefined ? `${mttr}m` : 'N/A',
      sub: `${incidents?.byStatus?.resolved ?? 0} resolved incidents tracked`,
      icon: Clock,
    },
  ];

  return (
    <section className="kpi-grid" aria-label="Operational Summary">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div className="kpi-card" key={card.label}>
            <div className="kpi-header">
              <span>{card.label}</span>
              <Icon size={16} />
            </div>
            <div className="kpi-value">{card.value}</div>
            <div className="kpi-sub">{card.sub}</div>
          </div>
        );
      })}
    </section>
  );
}
