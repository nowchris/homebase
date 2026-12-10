// phones get their own layout below this width (Wordmark.css, StatRow.css
// and friends switch at the same 40rem)
export const PHONE = '(max-width: 40rem)';
export const onPhone = () => matchMedia(PHONE).matches;
