// Consultations given to other people. Each is kept as a saved period whose ID holds the day it was given:
// <kundli ID>:consultation:<YYYY-MM-DD>:<random>. Its dasha lists one or more periods, and its note is the heading and then the text.
const ID = /:consultation:(\d{4}-\d\d-\d\d):/;
export const BETWEEN = '; ';

// A note saved on a period before there were consultations has no heading.
export function readConsultation(p) {
  const given = p.id.match(ID)?.[1];
  const [heading, ...text] = given ? p.note.split('\n') : ['', p.note];
  return { id: p.id, given: given ?? p.updated.slice(0, 10), dashas: p.dasha ? p.dasha.split(BETWEEN) : [], heading, text: text.join('\n'), start: p.start, end: p.end };
}

// parts: [{ dasha, start, end }]. Without any, the consultation is for the day it was given. was: the record being changed.
export function writeConsultation({ chart, name, given, heading, text, parts }, was) {
  const inOrder = [...parts].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return {
    id: was?.id.match(ID)?.[1] === given ? was.id : `${chart}:consultation:${given}:${crypto.randomUUID().slice(0, 8)}`,
    chart, name,
    dasha: inOrder.map((p) => p.dasha).join(BETWEEN),
    start: inOrder[0]?.start ?? given,
    end: inOrder.reduce((last, p) => (p.end > last ? p.end : last), inOrder[0]?.end ?? given),
    note: `${heading.replace(/\s+/g, ' ').trim()}\n${text.trim()}`,
  };
}

export const LEVELS = ['Mahadasha', 'Antardasha', 'Pratyantar', 'Sookshma', 'Prana'];

// One message for all of them, in order of time. Each period is written level by level, with the dates of each:
//   Mahadasha: Rahu (from - to)
//   Antardasha: Mercury (from - to)
// and the consultation starts on the next line. Levels that are the same as in the period before are not repeated.
// datesOf: gives the dates of a dasha. date: how to write one. bold: WhatsApp shows *words* in bold.
export function messageOf(list, datesOf, date, bold) {
  const strong = (words) => (bold ? `*${words}*` : words);
  const from = ({ parts, given }) => parts[0]?.start ?? given;
  const to = ({ parts, given }) => parts[0]?.end ?? given;
  let last = []; // the period written last
  return [...list].sort((a, b) => (from(a) < from(b) ? -1 : from(a) > from(b) ? 1 : to(a) > to(b) ? -1 : 1)).map((c) => {
    const lines = c.parts.flatMap((part) => {
      const [, system = '', names] = part.dasha.match(/^(\w+: )?(.*)$/);
      const path = names.split(' › ').map((_, i, all) => system + all.slice(0, i + 1).join(' › '));
      let same = 0;
      while (same < path.length - 1 && path[same] === last[same]) same++;
      last = path;
      return path.slice(same).map((dasha, i) => {
        const { start, end } = { ...(dasha === part.dasha && part), ...datesOf(dasha) };
        const level = `${system.replace(': ', ' ')}${LEVELS[same + i]}: ${dasha.split(' › ').at(-1).replace(system, '')}`;
        return strong(level) + (start ? ` (${date(start)} - ${date(end)})` : '');
      });
    });
    if (!lines.length) { lines.push(strong(date(c.given))); last = []; }
    return [...lines, c.heading && strong(c.heading), c.text].filter(Boolean).join('\n');
  }).join('\n\n');
}

// The number as WhatsApp wants it: country code first and digits only.
// shortcut: a number without a country code is taken as Indian; ask for the country if people elsewhere are saved without one.
export function dialable(phone) {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return phone.trim().startsWith('+') ? digits : /^0?[1-9]\d{9}$/.test(digits) ? `91${digits.slice(-10)}` : digits;
}
