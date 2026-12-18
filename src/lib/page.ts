import { currentLocale, currentUser } from "./session";
import { translator } from "./i18n";

/** What nearly every page needs: who is reading, in which language, and the strings for it. */
export async function pageContext() {
  const [user, locale] = await Promise.all([currentUser(), currentLocale()]);
  return { user, locale, t: translator(locale) };
}
