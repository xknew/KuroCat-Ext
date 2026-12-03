/** Accept identities, never arbitrary URLs supplied by hooks. */
export function resolveCodexThreadId(session?: string, source?: string): string | undefined {
  if (source?.trim().toLowerCase() !== 'codex') return undefined;
  const id = session?.trim();
  return id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ? id
    : undefined;
}
