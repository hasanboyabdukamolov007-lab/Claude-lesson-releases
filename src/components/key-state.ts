import { apiKeyInfo, billingMode, platformConfigured } from "@/lib/claude";

/** True when Claude calls (Ustoz questions, practice grading, the assistant) can run for this learner right now. */
export async function claudeReady(userId: string | undefined): Promise<boolean> {
  if (!userId) return true; // signed-out readers see the sign-in prompt instead
  const mode = billingMode();
  if (mode === "platform" || (mode === "both" && platformConfigured())) return true;
  return Boolean(await apiKeyInfo(userId));
}
