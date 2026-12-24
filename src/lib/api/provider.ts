// Share cached responses across Next route bundles in one Node process.
type Service = 'football' | 'odds';
function createState() {
  return {
    cache: new Map<string, { until: number; value: unknown }>(),
    pending: new Map<string, Promise<unknown>>(),
    blocked: { football: 0, odds: 0 },
    calls: [] as number[],
  };
}
const root = globalThis as typeof globalThis & {
  analyticsState?: ReturnType<typeof createState>;
};
const state = (root.analyticsState ??= createState());

export async function requestData<T>(
  service: Service,
  key: string,
  ttl: number,
  url: string,
  headers: Record<string, string> = {},
): Promise<T | null> {
  const id = service + ':' + key;
  const now = Date.now();
  const cached = state.cache.get(id);
  if (cached && cached.until > now) return cached.value as T | null;
  const pending = state.pending.get(id);
  if (pending) return pending as Promise<T | null>;
  if (state.blocked[service] > now) return null;
  if (service === 'football') {
    state.calls = state.calls.filter((time) => time > now - 60000);
    if (state.calls.length >= 10) return null;
    state.calls.push(now);
  }
  const task = (async () => {
    let value: T | null = null;
    try {
      const res = await fetch(url, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) value = await res.json();
      if (res.status === 429 || res.status === 401) {
        state.blocked[service] =
          Date.now() +
          Math.max(60, Number(res.headers.get('retry-after')) || 60) * 1000;
      }
    } catch {
      /* Do not log URLs containing credentials. */
    }
    if (state.cache.size >= 128)
      state.cache.delete(state.cache.keys().next().value!);
    state.cache.set(id, {
      value,
      until: Date.now() + (value === null ? 60 : ttl) * 1000,
    });
    return value;
  })();
  state.pending.set(id, task);
  try {
    return await task;
  } finally {
    state.pending.delete(id);
  }
}
