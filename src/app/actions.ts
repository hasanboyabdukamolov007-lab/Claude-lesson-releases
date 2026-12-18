"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { endSession, SESSION_COOKIE, signIn, signUp } from "@/lib/auth";
import { clearSessionCookie, clientKey, currentLocale, safeNext, setSessionCookie } from "@/lib/session";

export async function signupAction(form: FormData) {
  const next = safeNext(form.get("next"));
  const res = await signUp(
    { name: form.get("name"), email: form.get("email"), password: form.get("password") },
    await currentLocale(),
    await clientKey(),
  );
  if (!res.ok) redirect(`/signup?e=${res.error}&next=${encodeURIComponent(next)}`);
  await setSessionCookie(res.token);
  redirect(next);
}

export async function loginAction(form: FormData) {
  const next = safeNext(form.get("next"));
  const res = await signIn(form.get("email"), form.get("password"), await clientKey());
  if (!res.ok) redirect(`/login?e=${res.error}&next=${encodeURIComponent(next)}`);
  await setSessionCookie(res.token);
  redirect(next);
}

export async function logoutAction() {
  const jar = await cookies();
  await endSession(jar.get(SESSION_COOKIE)?.value);
  await clearSessionCookie();
  redirect("/");
}
