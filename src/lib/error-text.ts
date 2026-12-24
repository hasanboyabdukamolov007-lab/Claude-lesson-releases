/**
 * Text for the error pages. They render when the app itself has failed, so they cannot load the dictionary:
 * Uzbek and English are kept here, and the page picks the one matching <html lang>.
 */
export const ERROR_TEXT = {
  uz: {
    title: "Nimadir notoʻgʻri ketdi",
    body: "Bu sahifani ochib boʻlmadi. Bunda sizning aybingiz yoʻq. Qayta urinib koʻring yoki darslar roʻyxatiga qayting.",
    retry: "Qayta urinish",
    home: "Darslarga qaytish",
    log: "Muammo takrorlansa, ilovani qayta oching. Jurnal fayli:",
    code: "Xato kodi",
  },
  en: {
    title: "Something went wrong",
    body: "This page could not be opened. It is not your fault. Try again, or go back to the list of lessons.",
    retry: "Try again",
    home: "Back to the lessons",
    log: "If it keeps happening, restart the app. Log file:",
    code: "Error code",
  },
} as const;

/** Where the Windows app writes its log (desktop/main.cjs: userData/logs/mahorat.log). */
export const DESKTOP_LOG_PATH = "%APPDATA%\\Mahorat\\logs\\mahorat.log";

export function errorLang(): keyof typeof ERROR_TEXT {
  if (typeof document === "undefined") return "uz";
  return document.documentElement.lang === "uz" || !document.documentElement.lang ? "uz" : "en";
}

export const inDesktopApp = () => typeof navigator !== "undefined" && /Electron\//.test(navigator.userAgent);
