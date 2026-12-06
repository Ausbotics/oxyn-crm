import { hasConsentClient } from "@/lib/client/consent";
import { THEME_COOKIE, type Theme } from "@/lib/theme";

export function applyTheme(next: Theme) {
  const root = document.documentElement;
  if (next === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", next);
  if (!hasConsentClient("preferences")) return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie =
    next === "system"
      ? `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax${secure}`
      : `${THEME_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
}
