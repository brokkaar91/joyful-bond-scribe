import { NIGHT_MODE_START_HOUR } from '@/config/constants';

/** The evening look of the pause: from 23:00 until 06:00. Apart from ThemeProvider, so code without screens can ask too. */
export function isNightHour(date: Date, startHour = NIGHT_MODE_START_HOUR): boolean {
  const h = date.getHours();
  return h >= startHour || h < 6;
}
