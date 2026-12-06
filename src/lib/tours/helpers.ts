export const openTrackEmail = () => window.dispatchEvent(new CustomEvent("track-email:open"));

export const closeDialogs = () => {
  document.querySelectorAll<HTMLButtonElement>("dialog[open] .modal-x").forEach((b) => b.click());
};

export const openShare = (scope: string) => {
  const b = document.querySelector<HTMLButtonElement>(`[data-tour="${scope}"] button[aria-haspopup="dialog"]`);
  if (b && b.getAttribute("aria-expanded") !== "true") b.click();
};

export const closeShare = (scope: string) => {
  const b = document.querySelector<HTMLButtonElement>(`[data-tour="${scope}"] button[aria-haspopup="dialog"]`);
  if (b && b.getAttribute("aria-expanded") === "true") b.click();
};
