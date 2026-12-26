/** The farm has exactly two sheds. Stored codes: HR (Shed A – HR) and LR (Shed B – LR). */
export const SHEDS = [
  { code: 'HR', label: 'Shed A – HR' },
  { code: 'LR', label: 'Shed B – LR' },
] as const;
export type ShedCode = (typeof SHEDS)[number]['code'];
export const shedLabel = (s?: string | null) => SHEDS.find(x => x.code === s)?.label ?? 'Shed Not Assigned';
export const isAssigned = (s?: string | null) => s === 'HR' || s === 'LR';
