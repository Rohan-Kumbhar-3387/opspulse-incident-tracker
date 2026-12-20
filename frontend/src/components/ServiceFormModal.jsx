import { useState } from 'react';
import { X } from 'lucide-react';
import { ENVIRONMENTS } from '../utils/constants.js';

export function ServiceFormModal({ initialService, onClose, onSubmit }) {
  const isEditing = Boolean(initialService);
  const [form, setForm] = useState({
    name: initialService?.name || '',
    environment: initialService?.environment || 'production',
    owner: initialService?.owner || '',
    uptimeTarget: initialService?.uptimeTarget ?? 99.9,
    endpointUrl: initialService?.endpointUrl || '',
    description: initialService?.description || '',
    manualMaintenance: initialService?.manualMaintenance ?? false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validateClient = () => {
    const errors = {};
    if (form.name.trim().length < 2) errors.name = 'Service name must be at least 2 characters';
    if (form.owner.trim().length < 2) errors.owner = 'Owner team must be at least 2 characters';
    const slo = Number(form.uptimeTarget);
    if (Number.isNaN(slo) || slo < 50 || slo > 100) {
      errors.uptimeTarget = 'Uptime target must be between 50 and 100';
    }
    if (form.endpointUrl.trim() && !/^https?:\/\/.+/.test(form.endpointUrl.trim())) {
      errors.endpointUrl = 'Endpoint URL must start with http:// or https://';
    }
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
        name: form.name.trim(),
        environment: form.environment,
        owner: form.owner.trim(),
        uptimeTarget: Number(form.uptimeTarget),
        endpointUrl: form.endpointUrl.trim(),
        description: form.description.trim(),
        manualMaintenance: Boolean(form.manualMaintenance),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save service');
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
        aria-labelledby="service-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 id="service-modal-title" style={{ margin: 0 }}>
            {isEditing ? `Edit ${initialService.name}` : 'Register New Service'}
          </h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {errorMsg && <div className="alert-banner">{errorMsg}</div>}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="svc-name">Service Name *</label>
                <input
                  id="svc-name"
                  className="input"
                  placeholder="e.g., GPU Scheduler API"
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                />
                {fieldErrors.name && <span className="field-error">{fieldErrors.name}</span>}
              </div>

              <div className="field">
                <label htmlFor="svc-env">Environment *</label>
                <select
                  id="svc-env"
                  className="select"
                  value={form.environment}
                  onChange={(e) => handleChange('environment', e.target.value)}
                >
                  {ENVIRONMENTS.map((env) => (
                    <option key={env} value={env}>
                      {env}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="svc-owner">Owner Team *</label>
                <input
                  id="svc-owner"
                  className="input"
                  placeholder="e.g., Compute Core"
                  value={form.owner}
                  onChange={(e) => handleChange('owner', e.target.value)}
                />
                {fieldErrors.owner && <span className="field-error">{fieldErrors.owner}</span>}
              </div>

              <div className="field">
                <label htmlFor="svc-slo">Uptime SLO Target (%)</label>
                <input
                  id="svc-slo"
                  type="number"
                  step="0.01"
                  className="input"
                  value={form.uptimeTarget}
                  onChange={(e) => handleChange('uptimeTarget', e.target.value)}
                />
                {fieldErrors.uptimeTarget && (
                  <span className="field-error">{fieldErrors.uptimeTarget}</span>
                )}
              </div>
            </div>

            <div className="field">
              <label htmlFor="svc-url">Healthcheck URL (optional)</label>
              <input
                id="svc-url"
                className="input"
                placeholder="https://service.internal/health"
                value={form.endpointUrl}
                onChange={(e) => handleChange('endpointUrl', e.target.value)}
              />
              {fieldErrors.endpointUrl && (
                <span className="field-error">{fieldErrors.endpointUrl}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="svc-desc">Description</label>
              <textarea
                id="svc-desc"
                rows={3}
                className="textarea"
                placeholder="Responsibilities and upstream dependencies..."
                value={form.description}
                onChange={(e) => handleChange('description', e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={form.manualMaintenance}
                onChange={(e) => handleChange('manualMaintenance', e.target.checked)}
              />
              Place service in scheduled maintenance mode
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEditing ? 'Update Service' : 'Register Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
