export const response = async (path: string, init?: RequestInit): Promise<Response> => {
  const r = await fetch(path, init);
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r;
};
export const json = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const r = await response(path, init);
  return r.json() as Promise<T>;
};
