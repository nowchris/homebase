// one line icon per stat, drawn on a 24px grid (from the canvas prototype)
import type { StatKey } from '../../stats';

export const icons: Record<StatKey, string> = {
  listened: 'M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M9 18V5l12-2v13',
  watched: 'M3 5h18v14H3z M7 5v14 M17 5v14 M3 9h4 M17 9h4 M3 12h18 M3 15h4 M17 15h4',
  played: 'M6 12h4 M8 10v4 M15 13h.01 M18 11h.01 M17.3 5H6.7a4 4 0 0 0-3.98 3.59l-.9 7.47A2.5 2.5 0 0 0 6.1 18.2L9 15h6l2.9 3.2a2.5 2.5 0 0 0 4.28-2.14l-.9-7.47A4 4 0 0 0 17.3 5z',
  solved: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  saved: 'M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z M10 9l5 3-5 3z',
  wished: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
};
