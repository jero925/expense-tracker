import "server-only";

export function requestApi(path: string, options?: RequestInit) {
  const apiUrl = process.env.API_BASE_URL || "http://127.0.0.1:3001";
  return fetch(new URL(path, apiUrl), {
    ...options,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
}
