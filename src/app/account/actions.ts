"use server";
import { redirect } from "next/navigation";
import { removeApiKey, storeApiKey, validateApiKey } from "@/lib/claude";
import { hit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/session";

export async function saveKeyAction(form: FormData) {
  const user = await requireUser("/account");
  const key = String(form.get("key") ?? "").trim();
  if (!(await hit(`key:${user.id}`, 10, 3600))) redirect("/account?k=unreachable");
  const check = await validateApiKey(key);
  if (check !== "ok") redirect(`/account?k=${check}`);
  await storeApiKey(user.id, key);
  redirect("/account?k=saved");
}

export async function removeKeyAction() {
  const user = await requireUser("/account");
  await removeApiKey(user.id);
  redirect("/account?k=removed");
}

/** License keys belong to the Windows app; on the website Pro comes from a payment, so this does nothing there. */
export async function activateLicenseAction(form: FormData) {
  const user = await requireUser("/account");
  const { activateLicense, isDesktop } = await import("@/lib/desktop");
  if (!isDesktop()) redirect("/account");
  if (!(await hit(`license:${user.id}`, 20, 3600))) redirect("/account?l=invalid");
  const result = await activateLicense(user.id, String(form.get("license") ?? "").slice(0, 4000));
  redirect(`/account?l=${result.ok ? "ok" : result.reason}`);
}
