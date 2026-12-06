export const HUES = ["red", "teal", "purple", "orange", "pink", "blue", "green"] as const;
export type Hue = (typeof HUES)[number];

export const hueFor = (index: number): Hue => HUES[index % HUES.length];
