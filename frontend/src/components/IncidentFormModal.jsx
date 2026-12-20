import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { INCIDENT_SEVERITIES, SEVERITY_LABELS } from '../utils/constants.js';

export function IncidentFormModal({ services, onClose, onSubmit }) {
  const [form, setForm] = useState({
    title: '',
    serviceId: services[0]?._id || '',
    severity: 'P2',
    assignee: '',
    reportedBy: 'Rohan Kumbhar',
    description: '',
    note: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validateClient = () => {
    const errors = {};
    if (form.title.trim().length < 4) errors.title = 'Title must be at least 4 characters';
    if (!form.serviceId) errors.serviceId = 'Please select an affected service';
    if (form.description.trim().length < 10)
      errors.description = 'Description must be at least 10 characters';
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: form.title.trim(),
        serviceId: form.serviceId,
        severity: form.severity,
        assignee: form.assignee.trim() || 'Unassigned',
        reportedBy: form.reportedBy.trim() || 'On-Call Monitor',
        description: form.description.trim(),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create incident');
      if (Array.isArray(err.details)) {
        const mapped = {};
        err.details.forEach((d) => {
          mapped[d.field] = d.message;
        });
        setFieldErrors(mapped);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-incident-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="create-incident-title" style={{ margin: 0 }}>
            Report New Incident
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {errorMsg && <div className="alert-banner">{errorMsg}</div>}

            {services.length === 0 && (
              <div className="alert-banner">
                Register at least one service in the Service Registry before reporting an incident.
              </div>
            )}

            <div className="field">
              <label htmlFor="inc-title">Incident Title *</label>
              <input
                id="inc-title"
                className="input"
                placeholder="e.g., Elevated 504 gateway timeouts on Auth API"
                value={form.title}
                onChange={(e) => handleChange('title', e.target.value)}
              />
              {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="inc-service">Affected Service *</label>
                <select
                  id="inc-service"
                  className="select"
                  value={form.serviceId}
                  onChange={(e) => handleChange('serviceId', e.target.value)}
                >
                  {services.map((svc) => (
                    <option key={svc._id} value={svc._id}>
                      {svc.name} ({svc.environment})
                    </option>
                  ))}
                </select>
                {fieldErrors.serviceId && (
                  <span className="field-error">{fieldErrors.serviceId}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="inc-severity">Severity *</label>
                <select
                  id="inc-severity"
                  className="select"
                  value={form.severity}
                  onChange={(e) => handleChange('severity', e.target.value)}
                >
                  {INCIDENT_SEVERITIES.map((sev) => (
                    <option key={sev} value={sev}>
                      {SEVERITY_LABELS[sev]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="inc-assignee">Assignee</label>
                <input
                  id="inc-assignee"
                  className="input"
                  placeholder="Engineer name or Unassigned"
                  value={form.assignee}
                  onChange={(e) => handleChange('assignee', e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="inc-reporter">Reported By</label>
                <input
                  id="inc-reporter"
                  className="input"
                  value={form.reportedBy}
                  onChange={(e) => handleChange('reportedBy', e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="inc-desc">Description *</label>
              <textarea
                id="inc-desc"
                rows={3}
                className="textarea"
                placeholder="Describe symptoms, blast radius, and affected regions..."
                value={form.description}
                onChange={(e) => handleChange('description', e.target.value)}
              />
              {fieldErrors.description && (
                <span className="field-error">{fieldErrors.description}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="inc-note">Initial Triage Note (optional)</label>
              <input
                id="inc-note"
                className="input"
                placeholder="e.g., Paged primary on-call and checking Grafana dashboards"
                value={form.note}
                onChange={(e) => handleChange('note', e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || services.length === 0}
            >
              {submitting ? 'Submitting...' : 'Create Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
