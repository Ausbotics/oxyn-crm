import { hasConsentClient } from "@/lib/client/consent";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

/** Light, dark or "match my device": changes the page at once and remembers the choice in a cookie (same as the user menu). */
export function applyTheme(next: Theme) {
  const root = document.documentElement;
  if (next === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", next);
  if (!hasConsentClient("preferences")) return; // not allowed to remember: it still changes for now
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie =
    next === "system"
      ? `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`
      : `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
}
