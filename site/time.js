// Wall time in New York, including leap days. The simulator samples the first
// occurrence of the repeated fall hour and the daylight offset from 2 in spring.
const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric',
  day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'
});
export const daysIn = year => new Date(Date.UTC(year, 1, 29)).getUTCDate() === 29 ? 366 : 365;
// Live playback asks for the time every frame. Cache the local calendar
// fields by absolute second, even during the repeated hour in November.
let lastSecond, year, day, minute;
export function nyNow(date = new Date()) {
  const second = Math.floor(date.getTime() / 1000);
  if (second !== lastSecond) {
    const p = Object.fromEntries(clock.formatToParts(date).map(q => [q.type, +q.value]));
    year = p.year;
    day = (Date.UTC(year,p.month-1,p.day)-Date.UTC(year,0,1))/864e5+1;
    minute = p.hour*60+p.minute+p.second/60;
    lastSecond = second;
  }
  return {year, day, min:minute+date.getMilliseconds()/60000};
}
// Native date controls use ISO calendar days. Work in UTC here so the
// visitor's time zone and the length of a DST day cannot shift the date.
export const dateValue = (year, day) => new Date(Date.UTC(year,0,day)).toISOString().slice(0,10);
export const dayNumber = (year, month, day) =>
  (Date.UTC(year,month-1,day)-Date.UTC(year,0,0))/864e5;
export const clockValue = minute =>
  String(Math.floor(minute/60)).padStart(2,'0')+':'+String(Math.floor(minute%60)).padStart(2,'0');
export function utcOffset(year, day, minutes) {
  const march = new Date(Date.UTC(year, 2, 8)), november = new Date(Date.UTC(year, 10, 1));
  const sunday = d => (d - Date.UTC(year,0,1))/864e5 + 1 + (7-d.getUTCDay())%7;
  const today = day + (minutes >= 120 ? 0 : -1);
  return today >= sunday(march) && today < sunday(november) ? -4 : -5;
}
export function crossing(altitude, evening) {
  // Search the morning or evening half of the local day, allowing for refraction.
  let lo = evening ? 720 : 0, hi = lo+720;
  while (hi-lo > 1) {
    const mid = (lo+hi)>>1;
    if ((altitude(mid) > -.833*Math.PI/180) === evening) lo = mid;
    else hi = mid;
  }
  return hi;
}
