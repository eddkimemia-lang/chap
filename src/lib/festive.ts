/** Festive season window: December plus the first few days of January. */
export function isFestiveSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  return month === 11 || (month === 0 && day <= 6);
}

export const FESTIVE_GREETING = "Merry Christmas & Happy New Year";
