export type TourStep = {
  anchor?: string;
  title: string;
  description: string;
  side?: "top" | "bottom" | "left" | "right";
  prepare?: () => void;
};

export type TaskGuide = { label: string; steps: TourStep[] };
