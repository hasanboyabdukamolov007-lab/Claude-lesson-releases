// The owner's Ed25519 public key for license checks, built into the app.
// Written by desktop/build-standalone.mjs (and `npm run license:keygen`) from MAHORAT_LICENSE_PUBLIC_KEY or
// content/license-public.pem. null means this copy was built without a key: Pro cannot be unlocked.
// Tag builds set MAHORAT_REQUIRE_LICENSE_KEY=1, so a release can never ship without one.
export const LICENSE_PUBLIC_KEY_PEM: string | null = null;
