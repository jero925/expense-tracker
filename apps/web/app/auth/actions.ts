"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { accessToken, loginInput, loginResponse } from "./contract";
import { requestIdentity, sessionCookie } from "./session";

export type LoginState = {
  email: string;
  fields?: { email?: string[]; passphrase?: string[] };
  error?: string;
};

const loginErrors: Record<number, string> = {
  400: "Revisá los datos e intentá de nuevo.",
  401: "El correo o la contraseña son incorrectos.",
  429: "Hubo demasiados intentos. Esperá un minuto y volvé a probar.",
};
const unavailable = "No pudimos conectarnos con el servicio de acceso. Volvé a intentar.";

export async function signIn(_: LoginState, form: FormData): Promise<LoginState> {
  const email = form.get("email");
  const input = loginInput.safeParse({ email, passphrase: form.get("passphrase") });
  if (!input.success) {
    return {
      email: typeof email === "string" ? email.slice(0, 254) : "",
      fields: input.error.flatten().fieldErrors,
    };
  }

  const result = { email: input.data.email };
  try {
    const response = await requestIdentity("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input.data),
    });
    if (!response.ok) return { ...result, error: loginErrors[response.status] ?? unavailable };

    const session = loginResponse.safeParse(await response.json());
    if (!session.success) return { ...result, error: unavailable };

    const expires = new Date(session.data.expiresAt);
    if (expires.getTime() <= Date.now()) return { ...result, error: unavailable };

    (await cookies()).set(sessionCookie, session.data.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires,
    });
  } catch {
    return { ...result, error: unavailable };
  }

  redirect("/");
}

export async function signOut(): Promise<string | null> {
  const jar = await cookies();
  const token = accessToken.safeParse(jar.get(sessionCookie)?.value);
  if (token.success) {
    const error = "No pudimos cerrar la sesión. Volvé a intentar.";
    try {
      const response = await requestIdentity("/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token.data}` },
      });
      if (response.status !== 204 && response.status !== 401) return error;
    } catch {
      return error;
    }
  }

  jar.delete(sessionCookie);
  redirect("/login");
}
