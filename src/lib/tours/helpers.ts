/** Small page actions a guide step can use in its `prepare`. They only open or close things; they never save anything. */

/** Opens the "Log an email" pop-up (the same event every Log button uses). */
export const openTrackEmail = () => window.dispatchEvent(new CustomEvent("track-email:open"));

/** Closes any open pop-up form with its own close (X) button. Nothing is saved. */
export const closeDialogs = () => {
  document.querySelectorAll<HTMLButtonElement>("dialog[open] .modal-x").forEach((b) => b.click());
};

/** Opens a Share panel if it is closed. `scope` is the data-tour value of the element around the Share button. */
export const openShare = (scope: string) => {
  const b = document.querySelector<HTMLButtonElement>(`[data-tour="${scope}"] button[aria-haspopup="dialog"]`);
  if (b && b.getAttribute("aria-expanded") !== "true") b.click();
};

/** Closes a Share panel if it is open. */
export const closeShare = (scope: string) => {
  const b = document.querySelector<HTMLButtonElement>(`[data-tour="${scope}"] button[aria-haspopup="dialog"]`);
  if (b && b.getAttribute("aria-expanded") === "true") b.click();
};
