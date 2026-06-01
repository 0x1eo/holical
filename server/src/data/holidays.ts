// Built-in fixed-date public holiday presets per country. Movable feasts
// (Easter etc.) are intentionally omitted; admins can add them by hand.
type Preset = { name: string; month: number; day: number };

const PRESETS: Record<string, Preset[]> = {
  GB: [
    { name: "New Year's Day", month: 1, day: 1 },
    { name: 'May Day', month: 5, day: 1 },
    { name: 'Christmas Day', month: 12, day: 25 },
    { name: 'Boxing Day', month: 12, day: 26 },
  ],
  US: [
    { name: "New Year's Day", month: 1, day: 1 },
    { name: 'Juneteenth', month: 6, day: 19 },
    { name: 'Independence Day', month: 7, day: 4 },
    { name: 'Veterans Day', month: 11, day: 11 },
    { name: 'Christmas Day', month: 12, day: 25 },
  ],
  PT: [
    { name: 'Ano Novo', month: 1, day: 1 },
    { name: 'Dia da Liberdade', month: 4, day: 25 },
    { name: 'Dia do Trabalhador', month: 5, day: 1 },
    { name: 'Dia de Portugal', month: 6, day: 10 },
    { name: 'Implantação da República', month: 10, day: 5 },
    { name: 'Natal', month: 12, day: 25 },
  ],
};

export function defaultHolidays(
  country: string,
  year: number,
): { name: string; date: string }[] {
  const list = PRESETS[country.toUpperCase()] ?? PRESETS.GB;
  return list.map((p) => ({
    name: p.name,
    date: `${year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`,
  }));
}

export const SUPPORTED_COUNTRIES = Object.keys(PRESETS);
