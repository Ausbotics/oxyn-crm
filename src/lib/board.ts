/** One colour per person on the leaderboard: the same colour for their avatar and their line in the race. */
export const HUES = ["red", "teal", "purple", "orange", "pink", "blue", "green"] as const;
export type Hue = (typeof HUES)[number];

/** People are sorted by name, so a person's place in that list fixes their colour. */
export const hueFor = (index: number): Hue => HUES[index % HUES.length];
