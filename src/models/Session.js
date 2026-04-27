export function parseDataleonSession(json) {
  return {
    id: json.id ?? '',
    status: json.status ?? 'unknown',
    metadata: json.metadata,
  };
}
