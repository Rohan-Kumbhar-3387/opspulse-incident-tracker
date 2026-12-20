import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import {
  ENVIRONMENTS,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  STATUS_LABELS,
  formatRelativeTime,
} from '../utils/constants.js';
import { StatusBadge } from './StatusBadge.jsx';

export function IncidentList({
  incidents,
  pagination,
  filters,
  loading,
  onFilterChange,
  onPageChange,
  onSelectIncident,
  onCreateClick,
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Incident Queue</h2>
        </div>
        <button type="button" className="btn btn-primary" onClick={onCreateClick}>
          <Plus size={16} />
          Report Incident
        </button>
      </div>

      <div className="filters-bar">
        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            className="input"
            placeholder="Search by code (INC-1001), title, or assignee..."
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
          />
        </div>

        <select
          className="select"
          aria-label="Filter by severity"
          value={filters.severity}
          onChange={(e) => onFilterChange({ severity: e.target.value, page: 1 })}
        >
          <option value="">All Severities</option>
          {INCIDENT_SEVERITIES.map((sev) => (
            <option key={sev} value={sev}>
              {sev}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}
        >
          <option value="">All Statuses</option>
          {INCIDENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label="Filter by environment"
          value={filters.environment}
          onChange={(e) => onFilterChange({ environment: e.target.value, page: 1 })}
        >
          <option value="">All Environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="empty-state">Loading incidents...</div>
      ) : incidents.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 0.75rem' }}>No incidents match your current filters.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onFilterChange({ search: '', severity: '', status: '', environment: '', page: 1 })
            }
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="incident-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Incident</th>
                <th>Service</th>
                <th>Severity</th>
                <th>Status</th>
                <th>Assignee</th>
                <th>Opened</th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((inc) => (
                <tr
                  key={inc._id}
                  className="incident-row"
                  onClick={() => onSelectIncident(inc._id)}
                >
                  <td>
                    <span className="incident-code">{inc.incidentCode}</span>
                  </td>
                  <td>
                    <div className="incident-title-cell">{inc.title}</div>
                    <div className="incident-sub">
                      Reported by {inc.reportedBy || 'On-Call Monitor'}
                    </div>
                  </td>
                  <td>
                    <div>{inc.service?.name || 'Unknown Service'}</div>
                    <div className="incident-sub">
                      <StatusBadge value={inc.service?.environment} variant="env" />
                    </div>
                  </td>
                  <td>
                    <StatusBadge value={inc.severity} />
                  </td>
                  <td>
                    <StatusBadge value={inc.status} />
                  </td>
                  <td>{inc.assignee || 'Unassigned'}</td>
                  <td title={inc.createdAt}>{formatRelativeTime(inc.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pagination && pagination.total > 0 && (
        <div className="pagination-bar">
          <span>
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
