export function parseColor(raw, fallback) {
  if (!raw || raw.length === 0) return fallback;
  const normalized = raw.replace('#', '');
  if (/^[0-9a-fA-F]{6}$/.test(normalized)) return `#${normalized}`;
  if (/^[0-9a-fA-F]{8}$/.test(normalized)) return `#${normalized.substring(2)}`;
  return fallback;
}
