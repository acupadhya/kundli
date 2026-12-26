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

// The message: each period with its dates on a line, then the consultation from the next line.
// date: how to write a date. bold: WhatsApp shows *words* in bold.
export const messageOf = (list, date, bold) => list.map(({ parts, given, heading, text }) => [
  ...(parts.length ? parts.map((p) => `${p.dasha} (${date(p.start)} - ${date(p.end)})`) : [date(given)]),
  heading && (bold ? `*${heading}*` : heading), text,
].filter(Boolean).join('\n')).join('\n\n');

// The number as WhatsApp wants it: country code first and digits only.
// shortcut: a number without a country code is taken as Indian; ask for the country if people elsewhere are saved without one.
export function dialable(phone) {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '');
  return phone.trim().startsWith('+') ? digits : /^0?[1-9]\d{9}$/.test(digits) ? `91${digits.slice(-10)}` : digits;
}
