/**
 * Converts a service name and environment into a deterministic URL-safe slug.
 * Including environment allows distinct services like "Auth API" in staging vs production.
 */
export function buildServiceSlug(name, environment) {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${environment}`;
}
