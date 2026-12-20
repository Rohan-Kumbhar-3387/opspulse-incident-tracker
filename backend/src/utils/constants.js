export const ENVIRONMENTS = ['production', 'staging', 'development'];

export const SERVICE_STATUSES = ['operational', 'degraded', 'outage', 'maintenance'];

export const INCIDENT_SEVERITIES = ['P1', 'P2', 'P3', 'P4'];

export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];

/**
 * Valid lifecycle transitions for an incident.
 * Resolved incidents can only be reopened to 'investigating' so audit history stays clear.
 */
export const ALLOWED_STATUS_TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['open', 'mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};
