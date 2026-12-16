import type { DayKey, HolidayItem } from '../types/wfm';

const WEEKDAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export interface CalendarSlot {
  dayOfMonth: number;
  dateIso: string; // YYYY-MM-DD
  dateBr: string; // DD/MM
  dayKey: DayKey;
  dowIdx: number; // 0=Mon .. 6=Sun
  weekIdx: number; // 0..3 for days 1..28, 4 for days 29..31
  extraIdx?: 0 | 1 | 2;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateIso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function formatDateBr(dateIso: string): string {
  const parts = dateIso.split('-');
  if (parts.length !== 3) return dateIso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getCalendarSlotForDate(
  year: number,
  month: number,
  dayOfMonth: number
): CalendarSlot {
  const dt = new Date(year, month - 1, dayOfMonth);
  const jsDow = dt.getDay(); // 0=Sun..6=Sat
  const dayKey = WEEKDAY_KEYS[jsDow];
  const dowIdx = jsDow === 0 ? 6 : jsDow - 1; // 0=Mon..6=Sun
  const weekIdx = Math.min(4, Math.floor((dayOfMonth - 1) / 7));
  const extraIdx =
    dayOfMonth >= 29 ? ((dayOfMonth - 29) as 0 | 1 | 2) : undefined;
  return {
    dayOfMonth,
    dateIso: formatDateIso(year, month, dayOfMonth),
    dateBr: `${pad2(dayOfMonth)}/${pad2(month)}`,
    dayKey,
    dowIdx,
    weekIdx,
    extraIdx,
  };
}

/**
 * Returns every day (1..daysInMonth) in the selected month, preserving
 * exact weekday alignment inside Weeks 1..4 (days 1..28) and Closing (days 29..31).
 */
export function getMonthCalendarSlots(
  year: number,
  month: number
): CalendarSlot[] {
  const total = getDaysInMonth(year, month);
  const list: CalendarSlot[] = [];
  for (let d = 1; d <= total; d++) {
    list.push(getCalendarSlotForDate(year, month, d));
  }
  return list;
}

/**
 * Finds the exact calendar date corresponding to a given weekIdx (0..3) and dayKey (mon..sun)
 * within the first 28 days of the selected month.
 * Because days (weekIdx*7 + 1 .. weekIdx*7 + 7) are 7 consecutive days, each weekday occurs once.
 */
export function getSlotForWeekAndDay(
  year: number,
  month: number,
  weekIdx: number,
  dayKey: DayKey
): CalendarSlot {
  const startDay = weekIdx * 7 + 1;
  for (let offset = 0; offset < 7; offset++) {
    const slot = getCalendarSlotForDate(year, month, startDay + offset);
    if (slot.dayKey === dayKey) return slot;
  }
  return getCalendarSlotForDate(year, month, startDay);
}

/**
 * Anonymous Gregorian Easter algorithm (Meeus/Jones/Butcher)
 */
function calculateEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDaysToIso(base: Date, daysOffset: number): string {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + daysOffset);
  return formatDateIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function getBrazilianNationalHolidays(year: number): HolidayItem[] {
  const easter = calculateEasterSunday(year);

  const items: HolidayItem[] = [
    {
      id: `hol_${year}_0101`,
      date: formatDateIso(year, 1, 1),
      name: 'Confraternização Universal',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_carnaval`,
      date: addDaysToIso(easter, -47),
      name: 'Terça-feira de Carnaval (Ponto Facultativo/CCT)',
      scope: 'national',
      compensation: 'comp_off',
    },
    {
      id: `hol_${year}_paixao`,
      date: addDaysToIso(easter, -2),
      name: 'Sexta-feira Santa (Paixão de Cristo)',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_0421`,
      date: formatDateIso(year, 4, 21),
      name: 'Tiradentes',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_0501`,
      date: formatDateIso(year, 5, 1),
      name: 'Dia Mundial do Trabalho',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_corpus`,
      date: addDaysToIso(easter, 60),
      name: 'Corpus Christi',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_0907`,
      date: formatDateIso(year, 9, 7),
      name: 'Independência do Brasil',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_1012`,
      date: formatDateIso(year, 10, 12),
      name: 'Nossa Senhora Aparecida',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_1102`,
      date: formatDateIso(year, 11, 2),
      name: 'Finados',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_1115`,
      date: formatDateIso(year, 11, 15),
      name: 'Proclamação da República',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_1120`,
      date: formatDateIso(year, 11, 20),
      name: 'Dia Nacional da Consciência Negra',
      scope: 'national',
      compensation: 'pay_100',
    },
    {
      id: `hol_${year}_1225`,
      date: formatDateIso(year, 12, 25),
      name: 'Natal',
      scope: 'national',
      compensation: 'pay_100',
    },
  ];

  return items.sort((a, b) => a.date.localeCompare(b.date));
}
