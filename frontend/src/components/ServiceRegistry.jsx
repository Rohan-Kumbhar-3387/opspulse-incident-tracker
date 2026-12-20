import { useState } from 'react';
import { Edit3, ExternalLink, Plus, Search, Trash2, Wrench } from 'lucide-react';
import { ENVIRONMENTS, SERVICE_STATUSES, STATUS_LABELS } from '../utils/constants.js';
import { StatusBadge } from './StatusBadge.jsx';

export function ServiceRegistry({
  services,
  loading,
  filters,
  onFilterChange,
  onCreateClick,
  onEditClick,
  onToggleMaintenance,
  onDeleteService,
}) {
  const [busyId, setBusyId] = useState(null);

  const handleMaintenanceToggle = async (svc) => {
    setBusyId(svc._id);
    try {
      await onToggleMaintenance(svc);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (svc) => {
    if (svc.activeIncidents > 0 || svc.totalIncidents > 0) {
      const confirmed = window.confirm(
        `"${svc.name}" has ${svc.totalIncidents} linked incident(s). Delete the service AND all its linked incidents?`
      );
      if (!confirmed) return;
      setBusyId(svc._id);
      try {
        await onDeleteService(svc._id, { cascade: true });
      } finally {
        setBusyId(null);
      }
      return;
    }

    if (!window.confirm(`Delete service "${svc.name}"?`)) return;
    setBusyId(svc._id);
    try {
      await onDeleteService(svc._id, { cascade: false });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Monitored Service Registry</h2>
        <button type="button" className="btn btn-primary" onClick={onCreateClick}>
          <Plus size={16} />
          Register Service
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            className="input"
            placeholder="Search service name or owner team..."
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value })}
          />
        </div>

        <select
          className="select"
          aria-label="Filter services by environment"
          value={filters.environment}
          onChange={(e) => onFilterChange({ environment: e.target.value })}
        >
          <option value="">All Environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Filter services by status"
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value })}
        >
          <option value="">All Health States</option>
          {SERVICE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="empty-state">Loading services...</div>
      ) : services.length === 0 ? (
        <div className="empty-state">No services registered yet.</div>
      ) : (
        <div className="service-grid">
          {services.map((svc) => (
            <article key={svc._id} className="service-card">
              <div className="service-card-top">
                <div>
                  <h3 className="service-name">{svc.name}</h3>
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.35rem' }}>
                    <StatusBadge value={svc.environment} variant="env" />
                    <StatusBadge value={svc.status} />
                  </div>
                </div>
              </div>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.84rem',
                  color: 'var(--text-secondary)',
                }}
              >
                {svc.description || 'No service description provided.'}
              </p>

              <div className="service-meta">
                <span>
                  <strong>Owner:</strong> {svc.owner}
                </span>
                <span>
                  <strong>SLO:</strong> {svc.uptimeTarget}%
                </span>
                <span>
                  <strong>Active Incidents:</strong> {svc.activeIncidents ?? 0}
                </span>
              </div>

              {svc.endpointUrl && (
                <div style={{ fontSize: '0.78rem', color: 'var(--accent)', wordBreak: 'break-all' }}>
                  <ExternalLink size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  {svc.endpointUrl}
                </div>
              )}

              <div className="service-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={busyId === svc._id}
                  onClick={() => handleMaintenanceToggle(svc)}
                >
                  <Wrench size={13} />
                  {svc.manualMaintenance ? 'End Maintenance' : 'Maintenance'}
                </button>

                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Edit service"
                    onClick={() => onEditClick(svc)}
                  >
                    <Edit3 size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Delete service"
                    disabled={busyId === svc._id}
                    onClick={() => handleDelete(svc)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
