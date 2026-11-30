import { BellIcon, BellOffIcon, CalendarIcon, FlameScale, LookPreview, type Option } from "./Choices";
import { DAY_CHOICES, GOAL_CHOICES, THEME_CHOICES } from "./options";

export const dayOptions: Option[] = DAY_CHOICES.map((n) => ({ value: String(n), title: `${n} days`, icon: <CalendarIcon n={n} /> }));
export const goalOptions: Option[] = GOAL_CHOICES.map((g, i) => ({
  value: String(g.n),
  title: g.label,
  sub: `${g.n} emails a day`,
  icon: <FlameScale lit={(i + 1) as 1 | 2 | 3 | 4} />,
}));
export const remindOptions: Option[] = [
  { value: "yes", title: "Yes, remind me", icon: <BellIcon /> },
  { value: "no", title: "No, I'll remember myself", icon: <BellOffIcon /> },
];
export const lookOptions: Option[] = THEME_CHOICES.map((o) => ({ value: o.value, title: o.title, icon: <LookPreview mode={o.value} /> }));
