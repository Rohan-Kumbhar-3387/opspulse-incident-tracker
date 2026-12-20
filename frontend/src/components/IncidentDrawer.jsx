import { useEffect, useState } from 'react';
import { CheckCircle2, Edit3, MessageSquarePlus, Trash2, X } from 'lucide-react';
import {
  ALLOWED_STATUS_TRANSITIONS,
  INCIDENT_SEVERITIES,
  STATUS_LABELS,
  formatDateTime,
} from '../utils/constants.js';
import { StatusBadge } from './StatusBadge.jsx';

export function IncidentDrawer({
  incident,
  loading,
  onClose,
  onTransition,
  onAddNote,
  onUpdate,
  onDelete,
}) {
  const [noteText, setNoteText] = useState('');
  const [actor, setActor] = useState('Rohan Kumbhar');
  const [transitionNote, setTransitionNote] = useState('');
  const [rootCauseInput, setRootCauseInput] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    severity: 'P2',
    assignee: '',
    description: '',
  });
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (incident) {
      setRootCauseInput(incident.rootCause || '');
      setEditForm({
        title: incident.title,
        severity: incident.severity,
        assignee: incident.assignee || '',
        description: incident.description,
      });
      setEditing(false);
      setErrorMsg('');
    }
  }, [incident]);

  const allowedNext = incident ? ALLOWED_STATUS_TRANSITIONS[incident.status] || [] : [];

  const runAction = async (fn) => {
    setErrorMsg('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setErrorMsg(err.message || 'Operation failed');
    } finally {
      setBusy(false);
    }
  };

  const handleTransition = (nextStatus) =>
    runAction(async () => {
      await onTransition(incident._id, {
        status: nextStatus,
        actor: actor.trim() || 'Engineer',
        ...(transitionNote.trim() ? { note: transitionNote.trim() } : {}),
        ...(nextStatus === 'resolved' || rootCauseInput.trim()
          ? { rootCause: rootCauseInput.trim() }
          : {}),
      });
      setTransitionNote('');
    });

  const handleNoteSubmit = (e) => {
    e.preventDefault();
    if (noteText.trim().length < 3) {
      setErrorMsg('Timeline note must be at least 3 characters');
      return;
    }
    runAction(async () => {
      await onAddNote(incident._id, {
        note: noteText.trim(),
        actor: actor.trim() || 'Engineer',
      });
      setNoteText('');
    });
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    runAction(async () => {
      await onUpdate(incident._id, {
        title: editForm.title.trim(),
        severity: editForm.severity,
        assignee: editForm.assignee.trim() || 'Unassigned',
        description: editForm.description.trim(),
      });
      setEditing(false);
    });
  };

  const handleDelete = () => {
    if (!window.confirm(`Delete incident ${incident.incidentCode}? This cannot be undone.`)) {
      return;
    }
    runAction(() => onDelete(incident._id));
  };

  return (
    <div className="backdrop backdrop-drawer" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Incident Details"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <span className="incident-code" style={{ fontSize: '0.95rem' }}>
              {incident?.incidentCode || 'Loading...'}
            </span>
            {incident && <StatusBadge value={incident.severity} />}
            {incident && <StatusBadge value={incident.status} />}
          </div>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {incident && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  title="Edit incident"
                  onClick={() => setEditing((v) => !v)}
                >
                  <Edit3 size={16} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Delete incident"
                  disabled={busy}
                  onClick={handleDelete}
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body" style={{ flex: 1 }}>
          {errorMsg && <div className="alert-banner">{errorMsg}</div>}

          {loading || !incident ? (
            <div className="empty-state">Loading incident details...</div>
          ) : (
            <>
              {editing ? (
                <form onSubmit={handleEditSubmit} className="panel" style={{ padding: '1rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                    <div className="field">
                      <label>Title</label>
                      <input
                        className="input"
                        value={editForm.title}
                        onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                      />
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Severity</label>
                        <select
                          className="select"
                          value={editForm.severity}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, severity: e.target.value }))
                          }
                        >
                          {INCIDENT_SEVERITIES.map((sev) => (
                            <option key={sev} value={sev}>
                              {sev}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>Assignee</label>
                        <input
                          className="input"
                          value={editForm.assignee}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, assignee: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Description</label>
                      <textarea
                        rows={3}
                        className="textarea"
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, description: e.target.value }))
                        }
                      />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setEditing(false)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                        Save Changes
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <div>
                  <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>{incident.title}</h2>
                  <p style={{ margin: '0 0 0.85rem', color: 'var(--text-secondary)' }}>
                    {incident.description}
                  </p>
                  <div className="service-meta">
                    <span>
                      <strong>Service:</strong> {incident.service?.name} (
                      {incident.service?.environment})
                    </span>
                    <span>
                      <strong>Assignee:</strong> {incident.assignee}
                    </span>
                    <span>
                      <strong>Opened:</strong> {formatDateTime(incident.createdAt)}
                    </span>
                    {incident.resolvedAt && (
                      <span>
                        <strong>Resolved:</strong> {formatDateTime(incident.resolvedAt)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Lifecycle Transition Controls */}
              <div className="panel" style={{ padding: '1rem', background: '#fafbfd' }}>
                <h4 style={{ margin: '0 0 0.65rem', fontSize: '0.9rem' }}>
                  Workflow Transition
                </h4>
                <div className="form-grid" style={{ marginBottom: '0.75rem' }}>
                  <div className="field">
                    <label>Acting Engineer</label>
                    <input
                      className="input"
                      value={actor}
                      onChange={(e) => setActor(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Transition Note (optional)</label>
                    <input
                      className="input"
                      placeholder="Summary for audit log..."
                      value={transitionNote}
                      onChange={(e) => setTransitionNote(e.target.value)}
                    />
                  </div>
                </div>

                <div className="field" style={{ marginBottom: '0.75rem' }}>
                  <label>Root Cause Analysis</label>
                  <input
                    className="input"
                    placeholder="Document root cause before or upon resolution..."
                    value={rootCauseInput}
                    onChange={(e) => setRootCauseInput(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {allowedNext.map((next) => (
                    <button
                      key={next}
                      type="button"
                      disabled={busy}
                      className={`btn btn-sm ${
                        next === 'resolved' ? 'btn-primary' : 'btn-secondary'
                      }`}
                      onClick={() => handleTransition(next)}
                    >
                      <CheckCircle2 size={14} />
                      Move to {STATUS_LABELS[next]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add Timeline Note */}
              <form onSubmit={handleNoteSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  className="input"
                  placeholder="Add an investigation update to the timeline..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <button type="submit" className="btn btn-secondary" disabled={busy}>
                  <MessageSquarePlus size={15} />
                  Add Note
                </button>
              </form>

              {/* Audit Timeline */}
              <div>
                <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
                  Audit Timeline ({incident.timeline?.length || 0})
                </h4>
                <div className="timeline">
                  {[...(incident.timeline || [])].reverse().map((entry) => (
                    <div key={entry._id || entry.createdAt} className="timeline-item">
                      <div className="timeline-meta">
                        <StatusBadge value={entry.status} />
                        <span>{entry.actor}</span>
                        <span>·</span>
                        <span>{formatDateTime(entry.createdAt)}</span>
                      </div>
                      <p className="timeline-note">{entry.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
