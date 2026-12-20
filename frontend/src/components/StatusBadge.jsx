import { STATUS_LABELS } from '../utils/constants.js';

export function StatusBadge({ value, variant = 'status' }) {
  if (!value) return null;
  const normalized = String(value).toLowerCase();
  const className =
    variant === 'env' ? 'badge badge-env' : `badge badge-${normalized}`;
  const label = STATUS_LABELS[value] || value;

  return <span className={className}>{label}</span>;
}
