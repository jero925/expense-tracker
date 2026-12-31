import "server-only";
import { cookies } from "next/headers";
import { requestApi } from "../api-request";
import { accessToken, profileResponse } from "./contract";

export const sessionCookie = "expense_session";

export function requestIdentity(
  path: "/auth/login" | "/auth/me" | "/auth/logout",
  options?: RequestInit,
) {
  return requestApi(path, options);
}

export async function readSessionToken() {
  const token = accessToken.safeParse((await cookies()).get(sessionCookie)?.value);
  return token.success ? token.data : undefined;
}

export async function getSession() {
  const token = await readSessionToken();
  if (!token) return { status: "signed-out" } as const;

  try {
    const response = await requestIdentity("/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) return { status: "signed-out" } as const;
    if (response.ok) {
      const profile = profileResponse.safeParse(await response.json());
      if (profile.success) return { status: "authenticated" } as const;
    }
  } catch {
    // A network or decoding failure does not invalidate the session.
  }

  return { status: "unavailable" } as const;
}
