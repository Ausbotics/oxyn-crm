/**
 * One step of a guided tour.
 * - `anchor`: the value of a `data-tour="..."` attribute on the page. Leave it out for a centred step.
 * - `description` renders as HTML: static text with <b> and <br> only, never user data.
 * - `prepare`: runs before the step shows (on Next and Back), e.g. switch a tab or open a pop-up with the
 *   page's own state setter. The step then waits up to 1.5s for its anchor to appear.
 */
export type TourStep = {
  anchor?: string;
  title: string;
  description: string;
  side?: "top" | "bottom" | "left" | "right";
  prepare?: () => void;
};

export type TaskGuide = { label: string; steps: TourStep[] };
