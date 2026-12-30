import './intro.js';
import tzLookup from '@photostructure/tz-lookup';
import script from '../apps-script/Code.gs?raw';
import { drawChart, SHORT } from './chart-svg.js';
import { findCities, loadCities } from './cities.js';
import { almanac, AYANAMSAS, castChart, loadEngine, RULES } from './engine.js';
import { ashtakavarga, bhavaOf, SIGN_LORDS, signOf, SIGNS, subLords, dashaSystems, varga, VARGAS } from './jyotish.js';
import { BETWEEN, LEVELS, dialable, messageOf, readConsultation, writeConsultation } from './consult.js';
import { nest } from './plans.js';
import { matchKundlis } from './match.js';
import { finder, OCCASIONS } from './muhurat.js';
import { HEIGHT, LINES, MARKS, packDots, paintPalm, readMarks, readPhoto, readTraces, unpackDots, WIDTH } from './palm.js';
import { drawCreases } from './palm-lines.js';
import { deleteChart, deleteHome, deletePalm, deletePeriod, describe, descriptions, getChart, savedCharts, savedHomes, savedPalms, savedPeriods, saveChart, saveHome, savePalm, savePeriod, settings, syncNow, syncState, updateSettings } from './store.js';
import { validate } from './sync.js';
import { formatOffset, offsetAt, parseCoordinate, parseOffset, stepTime, zoneOffset } from './time.js';
import { doorMark, judge, KINDS, placeStairs, readDoor, readDoors, readStairs, RISES, ROOMS, roomsIn, SHAPES, stairsIn, TURNS, verdict, writeDoors, ZONES } from './vastu.js';

const $ = (selector, root = document) => root.querySelector(selector);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  home: icon('M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6'), kundli: icon('M4 4h16v16H4zM12 4l8 8-8 8-8-8z'),
  settings: icon('M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4'), back: icon('M15 5l-7 7 7 7'), edit: icon('M4 20h4L19 9l-4-4L4 16z'), add: icon('M12 5v14M5 12h14'),
  palm: icon('M7 13V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v6V9.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 7-6.500 7-3.500 0-5-2-6.500-4.500L4 13.500c-.7-1.600 1.300-2.700 2.300-1.300z'), vastu: icon('M4 4h16v16H4zM4 12h7M11 4v5M11 12v8M15 12h5'),
  match: icon('M9 7a5 5 0 1 0 0 10A5 5 0 0 0 9 7M15 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10'), muhurat: icon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4'),
  search: icon('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5'),
  person: icon('M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 20c1-4 4-5 8-5s7 1 8 5'), date: icon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4'), place: icon('M12 21c5-6 7-9 7-12a7 7 0 0 0-14 0c0 3 2 6 7 12M12 7v4'),
  gender: icon('M9 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 10l7-7M14 3h5v5M9 17v4M7 19h4'), clock: icon('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2'),
  cloud: icon('M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 18'), more: icon('M12 5v.01M12 12v.01M12 19v.01'),
};
const TABS = [
  ['lagna', 'Lagna'], ['navamsha', 'Navamsha'], ['dasha', 'Dasha'], ['plan', 'Plan'], ['planets', 'Planets'], ['details', 'Birth details'], ['palms', 'Palms'], ['panchang', 'Panchang'], ['moon', 'Moon'],
  ['chalit', 'Chalit'], ['chalit-table', 'Chalit table'], ['sub', 'Planets-sub'], ['ashtakvarga', 'Ashtakvarga'], ['karakamsha', 'Karakamsha'], ['swamsa', 'Swamsa'], ['transit', 'Transit'], ['shodashvarga', 'Shodashvarga'],
];
// Everything that can have a description. Lagna and navamsha share theirs with D-1 and D-9.
const SAME = { 1: 'lagna', 9: 'navamsha' };
const PANES = TABS.map(([id, label]) => [id, id === 'lagna' ? 'Lagna (D-1)' : id === 'navamsha' ? 'Navamsha (D-9)' : id === 'plan' ? 'Plan and consultations' : label]);
const CHARTS = VARGAS.filter(([n]) => !SAME[n]).map(([n, name]) => [`D-${n}`, `D-${n} ${name}`]);
// On a wide window the lagna chart always stays on the left, so it needs no tab.
const wide = matchMedia('(min-width: 1000px)');

// The chart on screen, which may not be saved. Kept for this window only, so a reload does not lose it.
let current = JSON.parse(sessionStorage.getItem('kundli.current'));
let tab = 'lagna';
let describing = 'lagna';
let palmHand = 'Left';
let transitFrom = 'Lagna';
let transitAt = null; // null follows the clock
let transitUnit = 'day';
let palmFor = JSON.parse(sessionStorage.getItem('kundli.palmFor')); // whose palms: { id, name, from: 'chart' or 'hands' }
const setPalmFor = (person) => { palmFor = person; sessionStorage.setItem('kundli.palmFor', JSON.stringify(person)); };
// The user's own kundli. Its ID is kept beside the descriptions, because those reach every linked device.
const self = () => getChart(descriptions().self?.text);
const setSelf = (id) => describe('self', 'Self (ID of your own kundli)', id);
const isSelf = () => Boolean(current?.id) && current.id === self()?.id;
// Phone numbers are kept the same way.
const phoneOf = (r) => descriptions()[`phone:${r.id}`]?.text ?? r.phone ?? '';
const setPhone = ({ id, name }, phone) => { if (phone !== phoneOf({ id })) describe(`phone:${id}`, `Phone of ${name}`, phone); };
const ticked = new Set(); // consultations chosen for sending or combining
let forSelf = false; // the kundli being entered is the user's own
let draft = null; // a new kundli that is not finished yet: { values, zone, picked }
let couple = null; // ids of the kundlis being matched: [bride, groom]
const muhurat = { occasion: 'vehicle', who: ['', ''], from: '', days: 90 };
let home = null; // the vastu check being filled in
const show = (record) => {
  if (record.id !== current?.id) ticked.clear();
  current = record;
  transitAt = null;
  viewedFrom.clear();
  sessionStorage.setItem('kundli.current', JSON.stringify(record));
};

// The chart of a moment, for a place. at: that moment, or null to follow the clock.
function moment(place, at) {
  const zone = tzLookup(place.lat, place.lon);
  const ms = at ?? Date.now();
  return { id: '', live: true, at, name: 'Chart for now', gender: '', ...nowIn(offsetAt(zone, ms), ms), city: place.city, lat: place.lat, lon: place.lon, zone };
}
// Saves the chart on screen as a kundli.
function keepCurrent() {
  const { live, at, phone, ...record } = current;
  if (live) record.name = `Chart of ${dateText(record.date)}, ${record.time.slice(0, 5)}`;
  show(saveChart(record));
  if (phone) setPhone(current, phone);
}

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 4500);
}

const dateText = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const coordinate = (x, plus, minus) => {
  const minutes = Math.round(Math.abs(x) * 60);
  return `${Math.floor(minutes / 60)}°${String(minutes % 60).padStart(2, '0')}′ ${x < 0 ? minus : plus}`;
};
const placeText = (r) => `${r.city ? `${r.city} · ` : ''}${coordinate(r.lat, 'N', 'S')}, ${coordinate(r.lon, 'E', 'W')}`;
const degrees = (lon, within = 30) => {
  const s = Math.floor((lon % within) * 3600);
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}°${two(Math.floor(s / 60) % 60)}′${two(s % 60)}″`;
};

const cloudState = (r) => (!settings().link ? ['off', 'On this device only'] : r.dirty ? ['wait', 'Waiting to back up'] : ['ok', 'Backed up']);
const cloud = (r) => { const [state, label] = cloudState(r); return `<span class="cloud ${state}" role="img" aria-label="${label}" title="${label}">${ICONS.cloud}</span>`; };
const chartList = (charts) => `<ul class="list">${charts.map((r) => `<li>
  <button class="open" data-act="open" data-id="${esc(r.id)}"><span class="face ${esc(r.gender.toLowerCase())}" aria-hidden="true">${esc([...r.name][0].toUpperCase())}</span><span class="who"><b>${esc(r.name)}${r.id === self()?.id ? ' <span class="pill">Self</span>' : ''} ${cloud(r)}</b><span class="muted">${dateText(r.date)}, ${r.time}${r.city ? `, ${esc(r.city)}` : ''}</span></span></button>
  <details class="menu"><summary class="icon" aria-label="More for ${esc(r.name)}">${ICONS.more}</summary><div><a href="#edit/${encodeURIComponent(r.id)}">Edit</a>${r.id === self()?.id ? '' : `<button data-act="self-is" data-id="${esc(r.id)}">Set as Self</button>`}<button data-act="delete" data-id="${esc(r.id)}">Delete</button></div></details></li>`).join('')}</ul>`;

const syncNotice = () => (syncState.error || syncState.problems.length ? `<div class="box stack" role="alert"><h2>Google Sheet backup needs attention</h2>${[syncState.error, ...syncState.problems].filter(Boolean).map((t) => `<p class="bad">${esc(t)}</p>`).join('')}<div><button class="btn line" data-act="sync">Try again</button></div></div>` : '');
const kundliTabs = (page) => `<nav class="tabs even" aria-label="Kundli">${[['saved', 'Open kundli'], ['new', 'New kundli']].map(([to, label]) => `<a href="#${to}" ${to === page ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;

const pages = {
  home() {
    const charts = savedCharts();
    return ['LokaYantra', `${syncNotice()}
      <a class="hero" href="#new"><span><b>New kundli</b><span>Lagna, navamsha, dasha, panchang and more</span></span><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M4 4H96V96H4ZL96 96M96 4L4 96M50 4L96 50L50 96L4 50Z"/></svg></a>
      <nav class="tiles" aria-label="Shortcuts"><a href="#saved">${ICONS.kundli}Open kundli</a><button data-act="now">${ICONS.clock}Chart for now</button><a href="#match">${ICONS.match}Match kundlis</a><a href="#muhurat">${ICONS.muhurat}Muhurat</a><a href="#palmistry">${ICONS.palm}Palmistry</a><a href="#vastu">${ICONS.vastu}Vastu</a></nav>
      ${charts.length ? `<div class="row spread"><h2 class="muted">Recent kundlis</h2><a href="#saved">View all ${charts.length}</a></div>${chartList(charts.slice(0, 6))}` : '<p class="muted">Kundlis you save appear here.</p>'}`];
  },

  // Shown until the user has said which kundli is their own.
  self() {
    const charts = savedCharts();
    return ['Self', `<div class="stack narrow"><p>Which kundli is yours? It will then open from Self in the menu at any time.</p>
      <div><button class="btn" data-act="self-new">Make my kundli</button></div>
      ${charts.length ? `<h2 class="muted">Or choose a saved one</h2><ul class="list">${charts.map((c) => `<li><button class="open" data-act="self-is" data-id="${esc(c.id)}"><span class="who"><b>${esc(c.name)}</b><span class="muted">${dateText(c.date)}, ${c.time}</span></span></button></li>`).join('')}</ul>` : ''}</div>`];
  },

  saved() {
    const charts = savedCharts();
    return ['Kundli', `${kundliTabs('saved')}${syncNotice()}${charts.length
      ? `<label class="search">${ICONS.search}<input type="search" id="search" autocomplete="off" placeholder="Search kundli by name or city" aria-label="Search kundli by name or city"></label><h2 class="muted">${charts.length} saved</h2><div id="found">${chartList(charts)}</div>`
      : '<div class="box stack"><h2>Nothing saved yet</h2><p class="muted">Cast a kundli with Save ticked to keep it here.</p><div><a class="btn" href="#new">New kundli</a></div></div>'}`];
  },

  new: () => ['Kundli', `${kundliTabs('new')}${birthForm({ name: '', gender: '', date: '', time: '', city: '', lat: '', lon: '', zone: '', offset: '' })}`],
  edit(id) {
    const r = id ? getChart(id) : current;
    return r ? ['Edit birth details', birthForm(r)] : missing();
  },

  settings() {
    const s = settings();
    const option = (value, label, chosen) => `<option value="${value}" ${value === chosen ? 'selected' : ''}>${label}</option>`;
    return ['Settings', `<div class="stack narrow"><div id="notice">${syncNotice()}</div>
      <section class="box stack"><h2>Google Sheet backup</h2><div id="backup" class="stack">${s.link ? linkedCard() : linkSteps()}</div></section>
      <section class="box stack"><h2>Appearance</h2>
        <label>Theme<select data-setting="theme">${[['sky', 'Sky and gold'], ['amber', 'Black and amber'], ['midnight', 'Midnight blue'], ['knight', 'Dark Knight'], ['white', 'White and orange'], ['cream', 'Cream and maroon'], ['device', 'Follow device (sky or white)']].map(([value, label]) => option(value, label, s.theme)).join('')}</select></label></section>
      <section class="box stack"><h2>Charts</h2>
        <label>Chart style<select data-setting="style">${option('north', 'North Indian', s.style)}${option('south', 'South Indian', s.style)}</select></label>
        <label>Calculation rules<select data-setting="rules">${Object.entries(RULES).map(([k, r]) => option(k, r.label, s.rules)).join('')}</select></label>
        <p class="muted" id="rules-about">${RULES[s.rules].about}</p>
        <label>Ayanamsa<select data-setting="ayanamsa">${Object.entries(AYANAMSAS).map(([k, [label]]) => option(k, label, s.ayanamsa)).join('')}</select></label></section>
      <section class="box stack"><h2>Descriptions</h2><p class="muted">Write your own description for any pane or chart. It shows there for every kundli${s.link ? ' and is backed up to your sheet' : ''}.</p>
        <label>Pane or chart<select id="describing">${describeOptions()}</select></label>
        <label>Description<textarea id="description" rows="5" maxlength="5000">${esc(descriptions()[describing]?.text ?? '')}</textarea></label>
        <p class="muted" id="described" role="status">Saved as you type.</p></section>
      <p class="muted"><a href="https://github.com/acupadhya/kundli" target="_blank" rel="noopener">Source code</a> (AGPL). Calculations: Swiss Ephemeris. Places: GeoNames (CC BY 4.0). Not connected with Jagannatha Hora or AstroSage.</p></div>`];
  },

  palm(hand) {
    if (!palmFor || !['Left', 'Right'].includes(hand)) return missing();
    return [`${hand} palm`, palmForm(hand), () => wirePalm(hand)];
  },

  palmistry() {
    const people = new Map();
    for (const p of savedPalms()) people.set(p.chart, { name: getChart(p.chart)?.name ?? p.name, hands: [...(people.get(p.chart)?.hands ?? []), p.hand] });
    const charts = savedCharts();
    return ['Palmistry', `${syncNotice()}<form id="whose" class="box stack narrow"><h2>New palm reading</h2>
        ${charts.length ? `<label>Whose palm<select name="chart"><option value="">Someone without a kundli</option>${charts.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}, ${dateText(c.date)}</option>`).join('')}</select></label>` : ''}
        <label id="whose-name">Name<input name="name" autocomplete="off" maxlength="100"></label><p class="bad" role="alert" id="problem"></p><div><button class="btn">Continue</button></div></form>
      ${people.size ? `<h2 class="muted">Saved palms</h2><ul class="list">${[...people].map(([id, { name, hands }]) => `<li><a class="open" href="#hands/${encodeURIComponent(id)}"><span class="face" aria-hidden="true">${esc([...name][0]?.toUpperCase())}</span><span class="who"><b>${esc(name)}</b><span class="muted">${hands.length > 1 ? 'Both hands' : `${hands[0]} hand`}</span></span></a></li>`).join('')}</ul>` : '<p class="muted">Palms you save appear here.</p>'}`, () => {
      const form = $('#whose'), { chart, name } = form.elements;
      if (chart) chart.onchange = () => { $('#whose-name').hidden = Boolean(chart.value); };
      form.onsubmit = (e) => {
        e.preventDefault();
        const known = getChart(chart?.value);
        if (!known && !name.value.trim()) { $('#problem').textContent = 'Enter a name.'; return; }
        const id = known?.id ?? crypto.randomUUID();
        setPalmFor({ id, name: known?.name ?? name.value.trim(), from: 'hands' });
        location.hash = `#hands/${id}`;
      };
    }];
  },
  hands(id) {
    const known = getChart(id);
    const name = known?.name ?? savedPalms().find((p) => p.chart === id)?.name ?? (palmFor?.id === id && palmFor.name);
    if (!name) return missing();
    setPalmFor({ id, name, from: 'hands' });
    return [name, `<div class="stack narrow">${about('palms')}${panels.palms()}${known ? `<div><button class="btn line" data-act="open" data-id="${esc(id)}">Open kundli</button></div>` : ''}</div>`, showPalm];
  },

  match() {
    const charts = savedCharts();
    if (charts.length < 2) return ['Match kundlis', '<div class="box stack"><h2>Save both kundlis first</h2><p class="muted">Matching compares two saved kundlis, the bride\'s and the groom\'s.</p><div><a class="btn" href="#new">New kundli</a></div></div>'];
    const of = (gender, not) => (charts.find((c) => c.gender === gender && c.id !== not) ?? charts.find((c) => c.id !== not)).id;
    if (!couple?.every(getChart)) { const bride = of('Female'); couple = [bride, of('Male', bride)]; }
    const pick = (label, i) => `<label>${label}<select name="${i}">${charts.map((c) => `<option value="${esc(c.id)}" ${c.id === couple[i] ? 'selected' : ''}>${esc(c.name)}, ${dateText(c.date)}</option>`).join('')}</select></label>`;
    return ['Match kundlis', `<form id="couple" class="stack narrow">${pick('Bride', 0)}${pick('Groom', 1)}</form><div id="matched" class="stack narrow" aria-live="polite"></div>`, () => {
      const form = $('#couple');
      form.onchange = () => { couple = [form.elements[0].value, form.elements[1].value]; showMatch(); };
      form.onsubmit = (e) => e.preventDefault();
      showMatch();
    }];
  },

  muhurat() {
    const charts = savedCharts();
    const place = herePlace();
    muhurat.from ||= today();
    const option = (value, label, chosen) => `<option value="${esc(value)}" ${String(value) === String(chosen) ? 'selected' : ''}>${esc(label)}</option>`;
    const who = (i) => `<label id="who-${i}"><span></span><select name="who${i}">${option('', 'Not used', muhurat.who[i])}${charts.map((c) => option(c.id, `${c.name}, ${dateText(c.date)}`, muhurat.who[i])).join('')}</select></label>`;
    return ['Muhurat', `<form id="muhurat" class="stack narrow"><label>For<select name="occasion">${Object.entries(OCCASIONS).map(([id, { label }]) => option(id, label, muhurat.occasion)).join('')}</select></label>
        ${who(0)}${who(1)}<p class="muted">With a kundli, the Moon is also checked against that person's birth star and Moon sign.</p>
        <div class="two"><label>From<input type="date" name="from" required value="${muhurat.from}"></label><label>Look through<select name="days">${[[30, '30 days'], [90, '3 months'], [180, '6 months'], [365, '1 year']].map(([n, label]) => option(n, label, muhurat.days)).join('')}</select></label></div>
        <details id="where"><summary>${esc(place.city || placeText(place))} (change place)</summary><div class="stack"><label>City<input id="city" autocomplete="off" maxlength="100" placeholder="Type to search"></label><div id="cities" aria-live="polite"></div></div></details>
        <div><button class="btn">Find muhurat</button></div></form><div id="times" class="stack narrow" aria-live="polite"></div>`, wireMuhurat];
  },

  vastu() {
    const homes = savedHomes();
    return ['Vastu', `${syncNotice()}<div><a class="btn" href="#flat/new">Check a home</a></div>
      ${homes.length ? `<ul class="list">${homes.map((h) => { const { score } = judge(h); return `<li><a class="open" href="#flat/${encodeURIComponent(h.id)}"><span class="face" aria-hidden="true">${score ?? '–'}</span><span class="who"><b>${esc(h.name)} ${cloud(h)}</b><span class="muted">${esc(h.kind)}${score === null ? '' : `, ${verdict(score).toLowerCase()} (${score} of 100)`}</span></span></a></li>`; }).join('')}</ul>` : '<p class="muted">Check the vastu of a flat, house, plot or shop. The ones you save appear here.</p>'}`];
  },
  flat(id) {
    if (id !== 'new') home = savedHomes().find((h) => h.id === id);
    else if (!home || home.id) home = { id: '', name: '', kind: KINDS[0], shape: '', door: '', note: '' };
    return home ? [home.id ? home.name : 'Check a home', homeForm(), wireHome] : missing();
  },

  async chart() {
    if (!current) return missing();
    const s = settings();
    const swe = await loadEngine();
    if (!current.live) return [current.name, chartBody(swe, s), () => wireChart(swe, s)];
    current = moment(current, current.at); // the clock has moved on
    return [current.name, `<div class="stack narrow"><div class="from"><details id="where"><summary>${esc(current.city || placeText(current))} (change)</summary><div class="stack">
          <label>City<input id="city" autocomplete="off" maxlength="100" placeholder="Type to search"></label><div id="cities" aria-live="polite"></div>
          <div><button class="btn line small" data-act="here">Use my location</button></div></div></details><button class="btn line" id="sky-now">Now</button></div>
        ${travelBox()}</div><div id="body" class="stack">${chartBody(swe, s)}</div>`, () => {
      wireChart(swe, s);
      wireTravel(() => current.at, (at) => {
        current = moment(current, at);
        sessionStorage.setItem('kundli.current', JSON.stringify(current));
        const left = $('.side .tabs').scrollLeft;
        $('#body').innerHTML = chartBody(swe, s);
        wireChart(swe, s);
        $('.side .tabs').scrollLeft = left;
      });
      wireCities($('#city'), $('#cities'), usePlace);
    }];
  },
};
const herePlace = () => settings().place ?? savedCharts()[0] ?? { city: 'New Delhi, Delhi, India', lat: 28.6358, lon: 77.2245 };

async function showMatch() {
  const [bride, groom] = couple.map(getChart);
  const box = $('#matched');
  if (bride.id === groom.id) { box.innerHTML = '<p class="muted">Choose two different kundlis.</p>'; return; }
  const swe = await loadEngine();
  const m = matchKundlis(...[bride, groom].map((c) => castChart(swe, c, settings()).points));
  const n = (x) => String(x).replace('.5', '½').replace(/^0½/, '½');
  const mars = m.manglik.map((x) => (x.is ? `Manglik: Mars is in house ${x.from.map(([from, house]) => `${house} from the ${from}`).join(' and ')}. ${x.eased}` : 'Not Manglik.'));
  const [a, b] = m.manglik;
  const good = m.kootas.filter((k) => k.points >= k.max * 0.75), poor = m.kootas.filter((k) => k.points < k.max * 0.4);
  const names = (list) => list.map((k) => k.name).join(', ');
  box.innerHTML = `<div class="band row spread"><b>${m.verdict}</b><b>${n(m.total)} of 36</b></div>
    <p>${m.total < 18 ? 'The score is under 18, the usual minimum.' : 'The score is at or above 18, the usual minimum.'} ${good.length ? `Strong in ${names(good)}.` : ''} ${poor.length ? `Weak in ${names(poor)}.` : ''} ${m.concerns.length ? `<b>Look into this first: ${m.concerns.join('; ')}.</b>` : ''}</p>
    ${facts([[esc(bride.name), m.stars[0]], [esc(groom.name), m.stars[1]]])}
    <h2>The eight kootas</h2><ul class="findings">${m.kootas.map((k) => `<li class="box"><div class="row spread"><b>${k.name}</b><b>${n(k.points)} of ${k.max}</b></div><span>${k.bride} and ${k.groom}</span><span class="muted">${k.about}</span>${k.note ? `<span>${k.note}</span>` : ''}</li>`).join('')}</ul>
    <h2>Manglik</h2><div class="box stack"><p><b>${esc(bride.name)}</b>: ${mars[0]}</p><p><b>${esc(groom.name)}</b>: ${mars[1]}</p>
      <p class="muted">${a.is && b.is ? 'Both are Manglik, which is held to balance out.' : !a.is && !b.is ? 'Neither is Manglik, so there is nothing to balance.' : a.eased || b.eased ? 'Only one is Manglik, but in an eased form.' : 'Only one is Manglik. Many families ask an astrologer about this before going ahead.'} Mars is counted in houses 1, 4, 7, 8 and 12 from the lagna and the Moon; some also count the 2nd.</p></div>
    <div><button class="btn line" data-act="wedding">Find a wedding muhurat for them</button></div>
    <p class="muted">Based on the Moon at birth, so both birth times should be right. Schools and programs differ by a point or two, mostly in Vashya and Gana. This is tradition, not a measure of how two people will get on.</p>`;
}

function wireMuhurat() {
  const form = $('#muhurat'), f = form.elements;
  const people = () => {
    const { two } = OCCASIONS[f.occasion.value];
    $('#who-0 span').textContent = two ? 'Bride' : 'For whom (optional)';
    $('#who-1 span').textContent = 'Groom';
    $('#who-1').hidden = !two;
  };
  const keep = () => { Object.assign(muhurat, { occasion: f.occasion.value, who: [f.who0.value, f.who1.value], from: f.from.value, days: Number(f.days.value) }); };
  form.onchange = () => { people(); keep(); $('#times').replaceChildren(); };
  form.onsubmit = (e) => { e.preventDefault(); keep(); findMuhurat(); };
  wireCities($('#city'), $('#cities'), ({ label, city = label, lat, lon }) => { keep(); updateSettings({ place: { city: city ?? '', lat, lon } }); render(true); });
  people();
}

async function findMuhurat() {
  const { occasion, who, from, days } = muhurat;
  const rule = OCCASIONS[occasion], place = herePlace(), s = settings(), box = $('#times');
  box.innerHTML = '<p class="muted">Looking…</p>';
  const swe = await loadEngine();
  await new Promise((done) => { setTimeout(done, 20); }); // lets that line be drawn
  const chosen = [...new Set(rule.two ? who : who.slice(0, 1))].map(getChart).filter(Boolean);
  const people = chosen.map((c) => ({ name: c.name, moon: castChart(swe, c, s).points.find((p) => p.name === 'Moon').lon }));
  const zone = tzLookup(place.lat, place.lon);
  const day = finder(almanac(swe, place, s), occasion, people);
  const found = [], out = [];
  for (let i = 0; i < days; i++) {
    const utc = Date.parse(`${from}T00:00:00Z`) + i * 864e5;
    const { windows, why } = day(utc - offsetAt(zone, utc) * 36e5, new Date(utc).getUTCDay());
    const [best] = windows.filter((w) => w.end > Date.now());
    if (best) found.push({ ...best, day: new Date(utc).toISOString().slice(0, 10) }); else if (!windows.length) out.push([new Date(utc).toISOString().slice(0, 10), why]);
  }
  if (!box.isConnected) return;
  const local = (ms) => { const { date, time } = nowIn(offsetAt(zone, ms), ms); return [date, time.slice(0, 5)]; };
  const date = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const span = (w) => { const [a, x] = local(w.start), [b, y] = local(w.end); return [date(a), `${x} – ${y}${a === b ? '' : ' next day'}`]; };
  const point = (r) => `<li><b>${esc(r.what)}.</b> <span class="muted">${esc(r.text)}</span></li>`;
  const card = (w, i) => {
    const early = local(w.start)[0] !== w.day; // after midnight
    const [d, t] = span(w), good = w.reasons.filter((r) => r.good), bad = w.reasons.filter((r) => !r.good);
    return `<li class="box"><details ${i ? '' : 'open'}><summary><span class="who"><b>${d}</b><span>${t}</span></span><span class="pill">${w.rating}, ${w.score}%</span></summary>
      <div class="stack">${early ? `<p>This is the night after ${date(w.day)}. A Vedic day runs from sunrise to sunrise, so it still counts as that weekday.</p>` : ''}<h3>Why this is a good time</h3><ul>${good.map(point).join('')}</ul>${bad.length ? `<h3>Keep in mind</h3><ul>${bad.map(point).join('')}</ul>` : ''}
      <p class="muted">${early ? date(w.day) : 'That day'}: ${w.barred.map(([name, a, b]) => `${name} ${local(a)[1]} – ${local(b)[1]}`).join(', ')}.</p></div></details></li>`;
  };
  const top = [...found].sort((a, b) => b.score - a.score || a.start - b.start).slice(0, 10);
  box.innerHTML = `<h2>${found.length ? `${found.length} good ${found.length > 1 ? 'days' : 'day'}, best first` : 'No good time in these days'}</h2>
    ${found.length ? '' : '<p>Look through a longer time, or start later. The list below says what ruled out each day.</p>'}
    <ul class="findings times">${top.map(card).join('')}</ul>
    ${found.length > top.length ? `<details class="box"><summary>All ${found.length} by date</summary>${facts(found.map((w) => { const [d, t] = span(w); return [d, `${t}\n${w.rating}, ${w.score}%`]; }))}</details>` : ''}
    ${out.length ? `<details class="box"><summary>${out.length} days left out, and why</summary>${facts(out.map(([d, why]) => [date(d), why]))}</details>` : ''}
    <p class="muted">Times are for ${esc(place.city || placeText(place))}. ${rule.night ? 'The search covers day and night.' : 'The search covers sunrise to sunset.'} It follows common North Indian rules; almanacs and families differ, and a festival or local custom is not known to it. For a wedding or a new home, confirm the time with your priest.</p>`;
}

function usePlace({ label, city = label, lat, lon }) {
  const place = { city: city ?? '', lat, lon };
  updateSettings({ place });
  if (!current?.live) return;
  show(moment(place, current.at));
  render(true);
}
// A moment has no palms, and its transits are the chart itself.
const tabsNow = () => TABS.filter(([id]) => !(current.live && ['plan', 'palms', 'transit'].includes(id))).map(([id, label]) => [id, id === 'plan' && !isSelf() ? 'Consultations' : label]);
function shownTab() {
  const open = tabsNow().some(([id]) => id === tab) ? tab : 'lagna';
  return wide.matches && open === 'lagna' ? 'navamsha' : open;
}
function chartBody(swe, s) {
  const chart = castChart(swe, current, s);
  const saved = current.id && getChart(current.id);
  const shown = shownTab();
  if (shown === 'palms') setPalmFor({ id: current.id, name: current.name, from: 'chart' });
  return `<div class="person row spread"><p class="muted">${dateText(current.date)} ${current.time} | ${esc(placeText(current))} UTC${formatOffset(current.offset)}</p>
      <div class="row">${saved ? cloud(saved) : '<button class="btn small" data-act="save">Save</button>'}${current.live ? '' : `<a class="btn line small" href="#edit/${encodeURIComponent(current.id ?? '')}">Edit</a>`}</div></div>
    <div class="split">${wide.matches ? `<section aria-label="Lagna">${panels.lagna(chart, s)}</section>` : ''}
      <div class="side"><div class="tabs" role="tablist">${tabsNow().filter(([id]) => !(wide.matches && id === 'lagna')).map(([id, label]) => `<button role="tab" data-act="tab" data-id="${id}" aria-selected="${id === shown}">${label}</button>`).join('')}</div>
      <section role="tabpanel" aria-label="${tabsNow().find(([id]) => id === shown)[1]}" class="stack">${CHART_PANES.has(shown) ? '' : about(shown)}${panels[shown](chart, s, swe)}</section></div></div>`;
}
const centre = (chosen, behavior) => chosen.parentElement.scrollTo({ left: chosen.offsetLeft - (chosen.parentElement.clientWidth - chosen.offsetWidth) / 2, behavior });
function wireChart(swe, s) {
  const chosen = $('[role=tab][aria-selected=true]');
  centre(chosen);
  const shown = shownTab();
  if (shown === 'palms') showPalm();
  if (!['dasha', 'plan', 'transit'].includes(shown)) return;
  const chart = castChart(swe, current, s);
  if (shown === 'transit') wireTransit(chart, s, swe); else fillDashas(chart);
}
const missing = () => ['Not found', '<section class="box stack"><h2>This kundli is not on this device</h2><div><a class="btn" href="#saved">Saved horoscopes</a></div></section>'];

const facts = (rows) => `<table class="facts"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`;
const table = (heads, rows) => `<div class="scroll"><table><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([first, ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const everyone = ({ points, outer }) => [...points, ...outer];
const flags = (p) => { const f = (p.retrograde ? 'R' : '') + (p.combust ? 'C' : ''); return f ? ` <span class="muted">(${f})</span>` : ''; };
const signName = (lon) => SIGNS[signOf(lon)];
// The sign that holds the atmakaraka in the navamsha.
const karakamsha = ({ points }) => varga(points.find((p) => p.karaka === 'AK').lon, 9);
// Any sign can be made the first house of a chart, for looking only. Kept per chart until another kundli is opened.
// These show their description below the chart, the others above their contents.
const CHART_PANES = new Set(['lagna', 'navamsha', 'moon', 'chalit', 'karakamsha', 'swamsa', 'transit']);
const about = (id) => { const text = descriptions()[id]?.text.trim(); return text ? `<p class="about">${esc(text)}</p>` : ''; };
const drawn = new Map();
const viewedFrom = new Map();
function chartView(chart) {
  drawn.set(chart.title, chart);
  const from = viewedFrom.get(chart.title) ?? chart.first;
  return `<div class="view" data-title="${chart.title}">${drawChart({ ...chart, first: from })}${from === chart.first ? '' : `<p class="row spread"><span>Viewed from ${SIGNS[from]}</span><button class="btn line small" data-act="view-from" data-id="${chart.first}">Reset</button></p>`}${about(chart.about)}</div>`;
}
const vargaChart = (chart, n, s, title) => chartView({ title, about: SAME[n] ?? `D-${n}`, style: s.style, first: varga(chart.points[0].lon, n), points: everyone(chart), signOf: (p) => varga(p.lon, n) });

const LEGEND = '<p class="legend"><span>* Retrograde</span><span>^ Combust</span><span>□ Vargottama</span><span>↑ Exalted</span><span>↓ Debilitated</span></p>';
const degreeGrid = (points) => `<dl class="degrees">${points.map((p) => `<div><dt>${SHORT[p.name]}</dt><dd>${degrees(p.lon)}</dd></div>`).join('')}</dl>`;

const panels = {
  lagna: (chart, s) => `${chartView({ title: 'Lagna chart', about: 'lagna', style: s.style, first: signOf(chart.points[0].lon), points: everyone(chart), signOf: (p) => signOf(p.lon), full: true })}${LEGEND}
    <div class="quick">${['planets', 'dasha', 'shodashvarga', 'panchang', 'ashtakvarga', 'transit'].filter((id) => tabsNow().some(([t]) => t === id)).map((id) => `<button data-act="tab" data-id="${id}">${TABS.find(([t]) => t === id)[1]}</button>`).join('')}</div>${degreeGrid(everyone(chart))}`,

  navamsha: (chart, s) => vargaChart(chart, 9, s, 'Navamsha chart'),
  moon: (chart, s) => chartView({ title: 'Moon chart', about: 'moon', style: s.style, first: signOf(chart.points[2].lon), points: everyone(chart), signOf: (p) => signOf(p.lon) }),
  chalit(chart, s) {
    const first = signOf(chart.points[0].lon);
    return `${chartView({ title: 'Chalit chart', about: 'chalit', style: s.style, first, points: everyone(chart), signOf: (p) => (first + bhavaOf(p.lon, chart.houses)) % 12 })}<p class="muted">Planets are placed by house (bhava), so some differ from the lagna chart.</p>`;
  },
  'chalit-table': (chart) => table(['Bhava', 'Begins', '', 'Middle', ''], chart.houses.map((h, i) => [i + 1, signName(h.begin), degrees(h.begin), signName(h.middle), degrees(h.middle)])),
  karakamsha: (chart, s) => chartView({ title: 'Karakamsha chart', about: 'karakamsha', style: s.style, first: karakamsha(chart), points: everyone(chart).slice(1), signOf: (p) => signOf(p.lon), full: true }),
  swamsa: (chart, s) => chartView({ title: 'Swamsa chart', about: 'swamsa', style: s.style, first: karakamsha(chart), points: everyone(chart).slice(1), signOf: (p) => varga(p.lon, 9) }),
  shodashvarga: (chart, s) => `<div class="all">${VARGAS.map(([n, name]) => `<figure><figcaption>D-${n} ${name}</figcaption>${vargaChart(chart, n, s, `D-${n} ${name}`)}</figure>`).join('')}</div>`,

  transit(chart, s, swe) {
    return `<div class="from">${pick('Count houses from', 'transit-from', ['Moon', 'Lagna'], transitFrom)}<button class="btn line" id="sky-now">Now</button></div>
      ${travelBox()}
      <div id="sky" class="stack">${skyView(chart, s, swe)}</div>
      <p class="muted">Date and time are by this device's clock. Positions are seen from the birthplace, with houses counted from the birth ${transitFrom}.</p>`;
  },

  planets: (chart) => table(['Planet', 'Sign', 'Degree', 'Nakshatra', 'Pada', 'Karaka'], everyone(chart).map((p) => [p.name + flags(p), signName(p.lon), degrees(p.lon), p.nakshatra.name, p.nakshatra.pada, p.karaka])) + '<p class="muted">R: retrograde. C: combust.</p>',
  sub: (chart) => table(['Planet', 'Degree', 'SL', 'NL', 'SB', 'SS'], everyone(chart).map((p) => [p.name + flags(p), degrees(p.lon, 360), ...subLords(p.lon).map((l) => SHORT[l])])) + '<p class="muted">SL: sign lord. NL: nakshatra lord. SB: sub lord. SS: sub-sub lord.</p>',

  details(chart, s) {
    const [lagna, , moon] = chart.points;
    const [balance] = chart.dashas;
    return facts([
      ['Name', current.name], ['Gender', current.gender || 'Not set'], ['Date', dateText(current.date)], ['Time', current.time], ['Place', placeText(current)], ['Time zone', `${current.zone ? `${current.zone}, ` : ''}UTC${formatOffset(current.offset)}`],
      ['Lagna', signName(lagna.lon)], ['Lagna lord', SIGN_LORDS[signOf(lagna.lon)]], ['Rashi', signName(moon.lon)], ['Rashi lord', SIGN_LORDS[signOf(moon.lon)]], ['Nakshatra', `${moon.nakshatra.name} (${moon.nakshatra.pada})`],
      ['Ayanamsa', `${AYANAMSAS[s.ayanamsa][0]} (${degrees(chart.ayanamsa)})`], ['Dasha balance', `${balance.lord} ${spell(balance.start + balance.years)}`],
    ]);
  },
  panchang({ panchanga: p }) {
    const left = ([name, part]) => `${name} (${(part * 100).toFixed(1)}% left)`;
    const clock = (ms) => (ms ? new Date(ms + current.offset * 36e5).toISOString().slice(11, 19) : 'None on this day');
    return facts([['Tithi', left(p.tithi)], ['Nakshatra', left(p.nakshatra)], ['Hindu day', p.vara], ['Yoga', left(p.yoga)], ['Karana', left(p.karana)], ['Sunrise', clock(p.sunrise)], ['Sunset', clock(p.sunset)]])
      + '<p class="muted">The Hindu day begins at sunrise. What counts as sunrise follows the calculation rules in Settings.</p>';
  },
  ashtakvarga(chart, s) {
    const rows = ashtakavarga(chart.points, s.rules === 'jhora');
    return table(['Sign', ...rows.map((r) => SHORT[r.name]), 'Total'], SIGNS.map((name, i) => [name, ...rows.map((r) => r.signs[i]), `<b>${rows.reduce((sum, r) => sum + r.signs[i], 0)}</b>`]));
  },
  palms() {
    const palm = palmOf(palmHand);
    const written = palm ? PALM_FIELDS.filter(([field]) => palm[field]) : [];
    return `<div class="choice" role="group" aria-label="Hand">${['Left', 'Right'].map((h) => `<button data-act="palm-hand" data-id="${h}" aria-pressed="${h === palmHand}">${h}</button>`).join('')}</div>
      ${palm ? `<p class="muted">Press and hold any part of the palm to mark it, for example a raised area. With a mouse, right-click it.</p><canvas class="palm" width="900" height="1200" role="img" aria-label="Drawing of the ${palmHand.toLowerCase()} palm"></canvas><ol class="spots"></ol>${lineKey(palm)}${facts(written.map(([field, label]) => [label, palm[field]]))}` : `<p class="muted">Nothing saved for the ${palmHand.toLowerCase()} palm yet.</p>`}
      <div class="row"><a class="btn ${palm ? 'line' : ''}" href="#palm/${palmHand}">${palm ? 'Edit' : 'Add'} ${palmHand.toLowerCase()} palm</a>${palm ? '<button class="btn line" data-act="palm-delete">Delete</button>' : ''}</div>`;
  },
  plan: () => '<div id="kept" class="stack"></div>',
  dasha: () => `<label>Dasha system<select data-setting="dasha"></select></label><p class="muted" id="dasha-about"></p><p class="muted">${isSelf() ? 'Press and hold a period to keep it in Plan with a note.' : 'Press and hold a period to give a consultation for it.'} With a mouse, right-click it.</p><div class="dasha"></div>`,
};

const pick = (label, act, options, chosen) => `<div class="choice" role="group" aria-label="${label}">${options.map((x) => `<button data-act="${act}" data-id="${x}" aria-pressed="${x === chosen}">${x[0].toUpperCase()}${x.slice(1)}</button>`).join('')}</div>`;
const travelBox = () => `<div class="travel stack">${pick('Move by', 'transit-unit', ['minute', 'hour', 'day', 'month', 'year'], transitUnit)}
  <div class="when"><button class="btn line" data-step="-1">${ICONS.back}</button>
    <input type="date" id="sky-date" aria-label="Date" min="1600-01-02" max="2399-12-30"><input type="time" id="sky-time" aria-label="Time">
    <button class="btn line next" data-step="1">${ICONS.back}</button></div></div>`;

function spell(years) {
  const months = Math.floor(years * 12);
  return `${Math.floor(months / 12)}Y ${months % 12}M ${Math.floor((years * 12 - months) * 30)}D`;
}
function skyView(chart, s, swe) {
  const sky = castChart(swe, { ...nowIn(current.offset, transitAt ?? new Date()), lat: current.lat, lon: current.lon }, s);
  return `${chartView({ title: `Transits from ${transitFrom}`, about: 'transit', style: s.style, first: signOf(chart.points[transitFrom === 'Moon' ? 2 : 0].lon), points: everyone(sky), signOf: (p) => signOf(p.lon), full: true })}${LEGEND}${degreeGrid(everyone(sky))}`;
}
const wireTransit = (chart, s, swe) => wireTravel(() => transitAt, (at) => {
  transitAt = at;
  $('#sky').innerHTML = skyView(chart, s, swe);
});
// Fills in the date controls. They stay in place while the planets move, so focus and half-typed dates are kept.
// now gives the time shown, or null for the clock; go shows another.
function wireTravel(now, go) {
  const [date, time] = [$('#sky-date'), $('#sky-time')];
  const two = (n) => String(n).padStart(2, '0');
  const showTime = () => {
    const at = new Date(now() ?? Date.now());
    date.value = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
    time.value = `${two(at.getHours())}:${two(at.getMinutes())}`;
  };
  const move = (at) => {
    if (at && (at.getFullYear() < 1600 || at.getFullYear() > 2399)) return toast('Dates from 1600 to 2399 only.');
    go(at && +at);
  };
  showTime();
  for (const input of [date, time]) {
    input.onchange = () => { if (date.value && time.value && date.checkValidity()) move(new Date(`${date.value}T${time.value}`)); };
    input.onblur = showTime;
  }
  for (const b of document.querySelectorAll('[data-step]')) {
    const label = () => b.setAttribute('aria-label', `${b.dataset.step === '1' ? 'Next' : 'Previous'} ${transitUnit}`);
    label();
    b.onclick = () => { move(stepTime(new Date(now() ?? Date.now()), transitUnit, Number(b.dataset.step))); showTime(); };
    b.addEventListener('relabel', label);
  }
  $('#sky-now').onclick = () => { move(null); showTime(); };
}
function nowIn(offset, now = new Date()) {
  const [date, time] = new Date(+now + offset * 36e5).toISOString().split('T');
  return { date, time: time.slice(0, 8), offset };
}

const PALM_FIELDS = [['shape', 'Hand shape'], ['life', 'Life line'], ['head', 'Head line'], ['heart', 'Heart line'], ['fate', 'Fate line'], ['sun', 'Sun line'], ['mercury', 'Mercury line'], ['marriage', 'Marriage lines'], ['mounts', 'Mounts'], ['marks', 'Special marks'], ['note', 'Note']];
const palmOf = (hand) => savedPalms().find((p) => palmFor.id && p.chart === palmFor.id && p.hand === hand);
function lineKey(palm) {
  const used = new Set(readTraces(palm.lines).map(([line]) => line));
  return used.size ? `<p class="legend">${LINES.map(([name, colour], i) => (used.has(i) ? `<span><i style="background:${colour}"></i>${name}</span>` : '')).join('')}</p>` : '';
}
async function showPalm() {
  const palm = palmOf(palmHand);
  if (!palm) return;
  const canvas = $('canvas.palm');
  const [traces, marks] = [readTraces(palm.lines), readMarks(palm.lines)];
  const dots = await unpackDots(palm.drawing);
  wireMarks(canvas, marks, () => {
    paintPalm(canvas, { hand: palm.hand, dots, traces, marks });
    listMarks(marks);
  }, () => {
    try {
      savePalm({ ...palm, lines: JSON.stringify([...traces, ...marks]) });
    } catch (err) {
      console.error(err);
      toast('Not saved: this device has no room left for the app.');
      return;
    }
    sync();
  });
}

const AREAS = ['Mount of Jupiter (below index finger)', 'Mount of Saturn (below middle finger)', 'Mount of Sun (below ring finger)', 'Mount of Mercury (below little finger)', 'Mount of Venus (base of thumb)', 'Upper Mars', 'Lower Mars', 'Mount of Moon (outer edge, near wrist)', 'Rahu (centre of palm)', 'Ketu (above wrist)', 'Thumb', 'Index finger', 'Middle finger', 'Ring finger', 'Little finger', 'Wrist'];
const SIZES = [[12, 'Small'], [22, 'Medium'], [36, 'Large']];
function listMarks(marks) {
  $('.spots').innerHTML = marks.map(([what, , , , area, note], i) => `<li><button type="button" data-mark="${i}"><b>${esc(what)}</b>${[area, note].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</button></li>`).join('');
}

// Lets marks be added and changed by a long press, a right click or their entry in the list. started: the hold is no longer a line.
function wireMarks(canvas, marks, paint, changed = () => {}, started = () => {}) {
  let timer, from;
  const stop = () => clearTimeout(timer);
  const open = (n, fresh) => {
    if ($('#plan').open) return;
    const [what, x, y, r, area, note] = marks[n] ?? fresh;
    const box = $('#plan');
    const options = (list, now) => list.map((v) => `<option ${v === now ? 'selected' : ''}>${esc(v)}</option>`).join('');
    box.innerHTML = `<form method="dialog" class="stack"><h2 id="plan-title">${fresh ? 'Mark this place' : `Mark ${n + 1}`}</h2>
      <label>What is here<select name="what" autofocus>${options(MARKS, what)}</select></label>
      <label>Area (optional)<select name="area"><option value="">Not set</option>${options(AREAS, area)}</select></label>
      <label>Size<select name="size">${SIZES.map(([size, label]) => `<option value="${size}" ${size === r ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label>Note (optional)<textarea name="note" rows="3" maxlength="300">${esc(note)}</textarea></label>
      <div class="row"><button class="btn" value="save">${fresh ? 'Add mark' : 'Save changes'}</button><button class="btn line" value="">Cancel</button>${fresh ? '' : '<button class="btn line" value="remove">Remove</button>'}</div></form>`;
    box.returnValue = '';
    box.onclose = () => {
      const f = box.querySelector('form').elements;
      if (box.returnValue === 'save') marks[fresh ? marks.length : n] = [f.what.value, x, y, Number(f.size.value), f.area.value, f.note.value.trim()];
      else if (box.returnValue === 'remove') marks.splice(n, 1);
      else return;
      paint();
      changed();
    };
    box.showModal();
  };
  const press = (e) => {
    stop();
    started();
    const box = canvas.getBoundingClientRect();
    const [x, y] = [Math.round(((from?.[0] ?? e.clientX) - box.left) / box.width * WIDTH), Math.round(((from?.[1] ?? e.clientY) - box.top) / box.height * HEIGHT)];
    const near = marks.findIndex((m) => Math.hypot(m[1] - x, m[2] - y) < 14);
    if (near >= 0) open(near);
    else if (marks.length >= 40) toast('A palm can hold 40 marks. Remove one to add another.');
    else open(-1, [MARKS[0], x, y, 22, '', '']);
  };
  canvas.addEventListener('pointerdown', (e) => {
    stop();
    if (e.button || !e.isPrimary) return;
    from = [e.clientX, e.clientY];
    timer = setTimeout(() => { navigator.vibrate?.(15); press(e); }, 550);
  });
  canvas.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) stop(); });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, stop);
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); from = null; if (!$('#plan').open) press(e); });
  $('.spots').onclick = (e) => { const b = e.target.closest('[data-mark]'); if (b) open(Number(b.dataset.mark)); };
  paint();
}

function palmForm(hand) {
  const palm = palmOf(hand) ?? {};
  return `<form id="palm" class="palm-edit">
    <div class="stack"><div class="row"><label class="btn line file">Take or choose a photo<input type="file" accept="image/*" id="palm-photo"></label></div>
      <p class="muted">Open the hand with the fingers apart, on a plain background of another colour, in bright even light. Get the whole hand in the picture, as close as you can. The app keeps only a line drawing. The photo is never saved or sent.</p>
      <div id="photo-tools" class="stack" hidden><label>Detail<input type="range" id="palm-detail" min="1" max="10" step="0.5" value="7"></label>
        <label class="check"><input type="checkbox" id="palm-see">Show the photo while tracing</label></div>
      <div class="pens" role="group" aria-label="Line to trace">${LINES.map(([name, colour], i) => `<button type="button" data-pen="${i}" aria-pressed="${!i}"><i style="background:${colour}"></i>${name}</button>`).join('')}</div>
      <canvas class="palm" width="900" height="1200" role="img" aria-label="Drawing of the ${hand.toLowerCase()} palm. Trace lines on it with a finger or mouse."></canvas>
      <p class="muted">Press and hold any part of the palm to mark it, for example a raised area. With a mouse, right-click it.</p>
      <ol class="spots"></ol>
      <div class="row"><button class="btn line small" type="button" id="palm-undo">Undo</button><button class="btn line small" type="button" id="palm-clear">Clear drawing</button></div></div>
    <div class="stack">${PALM_FIELDS.map(([field, label]) => (field === 'shape'
      ? `<label>${label}<select name="shape">${['', 'Earth', 'Air', 'Fire', 'Water'].map((x) => `<option ${x === (palm.shape ?? '') ? 'selected' : ''} value="${x}">${x || 'Not set'}</option>`).join('')}</select></label>`
      : `<label>${label}${field === 'note' ? `<textarea name="note" rows="4" maxlength="5000">${esc(palm.note ?? '')}</textarea>` : `<input name="${field}" maxlength="1000" autocomplete="off" value="${esc(palm[field] ?? '')}">`}</label>`)).join('')}
      <button class="btn big">Save palm</button></div></form>`;
}

async function wirePalm(hand) {
  const form = $('#palm');
  const canvas = $('canvas.palm');
  const saved = palmOf(hand);
  const traces = readTraces(saved?.lines), marks = readMarks(saved?.lines);
  let dots = null, photo = null, map = null, pen = 0, stroke = null, changed = false;
  const paint = () => { paintPalm(canvas, { hand, dots, traces, marks, photo: $('#palm-see').checked ? photo : null }); listMarks(marks); };
  const redraw = () => { dots = drawCreases(map, Number($('#palm-detail').value)); changed = true; paint(); };

  $('#palm-photo').onchange = async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    if ((traces.length || marks.length) && !confirm('Start again with this photo? The lines traced and places marked so far will be removed.')) return;
    let outlined;
    toast('Finding the lines…');
    await new Promise((done) => { setTimeout(done, 60); }); // lets the message show first
    try {
      ({ photo, map, outlined } = await readPhoto(file));
    } catch {
      toast('This picture could not be opened. Try a JPG or PNG photo.');
      return;
    }
    traces.length = marks.length = 0;
    $('#photo-tools').hidden = false;
    redraw();
    toast(outlined ? 'Lines and hand shape found.' : 'Lines found, but not the edge of the hand. For its shape, use a plain background of another colour.');
  };
  $('#palm-detail').oninput = redraw;
  $('#palm-see').onchange = paint;
  form.querySelectorAll('[data-pen]').forEach((b) => {
    b.onclick = () => {
      pen = Number(b.dataset.pen);
      form.querySelectorAll('[data-pen]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    };
  });
  $('#palm-undo').onclick = () => { traces.pop(); paint(); };
  $('#palm-clear').onclick = () => {
    if (!confirm('Remove the drawing, the traced lines and the marks? Your written reading stays.')) return;
    traces.length = marks.length = 0;
    dots = photo = map = null;
    changed = true;
    $('#photo-tools').hidden = true;
    $('#palm-see').checked = false;
    paint();
  };

  const spot = (e) => {
    const box = canvas.getBoundingClientRect();
    return [Math.round(((e.clientX - box.left) / box.width) * 300), Math.round(((e.clientY - box.top) / box.height) * 400)];
  };
  canvas.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    stroke = [pen, ...spot(e)];
    traces.push(stroke);
  };
  canvas.onpointermove = (e) => {
    if (!stroke || !e.isPrimary) return;
    const [x, y] = spot(e);
    if (Math.hypot(x - stroke.at(-2), y - stroke.at(-1)) < 3) return;
    stroke.push(x, y);
    paint();
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    if (stroke && stroke.length < 5) traces.splice(traces.indexOf(stroke), 1); // a tap, not a line
    stroke = null;
    if (JSON.stringify(traces).length > 25000) { traces.pop(); toast('This drawing is full. Undo some lines to add more.'); }
    paint();
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const drawing = changed ? (dots ? await packDots(dots) : '') : saved?.drawing ?? '';
    try {
      if (palmFor.from === 'chart' && !getChart(current.id)) {
        keepCurrent();
        setPalmFor({ id: current.id, name: current.name, from: 'chart' });
      }
      savePalm({ ...Object.fromEntries([...new FormData(form)].filter(([field]) => field).map(([field, value]) => [field, value.trim()])), id: `${palmFor.id}:${hand}`, chart: palmFor.id, name: palmFor.name, hand, drawing, lines: traces.length + marks.length ? JSON.stringify([...traces, ...marks]) : '' });
    } catch (err) {
      console.error(err);
      toast('Not saved: this device has no room left for the app.');
      return;
    }
    navigator.storage?.persist?.();
    palmHand = hand;
    if (palmFor.from === 'chart') tab = 'palms';
    location.hash = palmFor.from === 'chart' ? '#chart' : `#hands/${encodeURIComponent(palmFor.id)}`;
    sync();
    toast(settings().link ? 'Palm saved. Backing up to your sheet.' : 'Palm saved on this device.');
  };

  wireMarks(canvas, marks, paint, undefined, () => {
    if (stroke) traces.splice(traces.indexOf(stroke), 1);
    stroke = null;
  });
  dots = await unpackDots(saved?.drawing);
  if (dots) paint();
}

const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
// Saved periods of one kundli; those that are over come last.
function homeForm() {
  const options = (list, now, none) => `${none ? `<option value="">${none}</option>` : ''}${list.map((v) => `<option ${v === now ? 'selected' : ''}>${esc(v)}</option>`).join('')}`;
  const door = readDoor(readDoors(home).main);
  const stairs = readStairs(home);
  const choices = (list, now, none) => `<option value="">${none}</option>${list.map(([value, label]) => `<option value="${value}" ${value === now ? 'selected' : ''}>${label}</option>`).join('')}`;
  const capital = (t) => [t, t[0].toUpperCase() + t.slice(1)];
  const edge = (wall, parts) => parts.map((n) => `<button type="button" class="edge ${wall}" data-act="door" data-id="${wall} ${n}"></button>`).join('');
  return `<form id="home" class="vastu" novalidate><div class="stack">
      <label>Name<input name="name" value="${esc(home.name)}" autocomplete="off" maxlength="100" placeholder="Flat 302, Green Park"></label>
      <div class="two"><label>What is it<select name="kind">${options(KINDS, home.kind)}</select></label><label>Shape<select name="shape">${options(Object.keys(SHAPES), home.shape, 'Not set')}</select></label></div>
      <section class="box stack"><h2>Directions</h2><p class="muted">Stand in the middle of the home, away from metal and appliances. Hold the phone flat and turn: the direction its top points to is shown here.</p>
        <div class="row"><button type="button" class="btn line small" data-act="compass">Use compass</button><b id="heading" role="status"></b></div></section>
      <div class="two"><label>Main door is on the<select name="wall">${['', 'North', 'East', 'South', 'West'].map((v) => `<option value="${v}" ${v === (door?.name ?? '') ? 'selected' : ''}>${v ? `${v} wall` : 'Not set'}</option>`).join('')}</select></label>
        <label>Part of that wall<select name="part"><option value="">Not sure</option>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option ${n === door?.part ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <p class="muted">For the part, stand inside facing the door. Divide the whole wall of the home into 8 equal parts and count from your left. You can also tap the place on the plan.</p>
      <section class="box stack"><h2>Stairs</h2><label>Where<select name="stairs">${choices(Object.entries(ZONES).map(([z, [label]]) => [z, label]), stairs.zone, 'No stairs')}</select></label>
        <div class="two"><label>Turn going up<select name="turn">${choices(TURNS.map(capital), stairs.turn, 'Not sure')}</select></label><label>Rise towards<select name="rise">${choices(RISES.map(capital), stairs.rise, 'Not sure')}</select></label></div></section></div>
    <div class="stack"><h2>Plan</h2><p class="muted">North is at the top. Tap one of the nine parts and tick what lies there; a large room can be in several. Tap the edge to place a door in that wall.</p>
      <div class="walls">${edge('North', [1, 2, 3, 4, 5, 6, 7, 8])}${edge('West', [8, 7, 6, 5, 4, 3, 2, 1])}
        <div class="plan">${Object.keys(ZONES).map((zone) => `<button type="button" data-act="zone" data-id="${zone}"></button>`).join('')}</div>
        ${edge('East', [1, 2, 3, 4, 5, 6, 7, 8])}${edge('South', [8, 7, 6, 5, 4, 3, 2, 1])}</div>
      <p class="muted">M: main door. D: other door. Dots mark the good places for a door.</p>
      <label>Note<textarea name="note" rows="3" maxlength="5000">${esc(home.note)}</textarea></label></div>
    <div class="stack" id="verdict" aria-live="polite"></div>
    <div class="stack"><p class="bad" role="alert" id="problem"></p><div class="row"><button class="btn">Save</button>${home.id ? '<button type="button" class="btn line" data-act="home-delete">Delete</button>' : ''}</div></div></form>`;
}
function showVerdict() {
  for (const b of document.querySelectorAll('.plan button')) b.innerHTML = `<b>${ZONES[b.dataset.id][0]}</b>${roomsIn(home, b.dataset.id).map((r) => `<span>${esc(r === 'Staircase' ? stairsIn(home, b.dataset.id) : r)}</span>`).join('') || '<span class="muted">Add</span>'}`;
  const { main, others } = readDoors(home);
  for (const b of document.querySelectorAll('.edge')) {
    const { wall, name, part } = readDoor(b.dataset.id);
    const is = b.dataset.id === main ? 'main' : others.includes(b.dataset.id) ? 'other' : '';
    b.dataset.is = is;
    b.textContent = { main: 'M', other: 'D' }[is] ?? (doorMark(wall, part) === 1 ? '•' : '');
    b.setAttribute('aria-label', `${name} wall, part ${part}${is ? `: ${is} door` : ''}`);
  }
  const { score, findings } = judge(home);
  const group = (title, list) => (list.length ? `<h2>${title}</h2><ul class="findings">${list.map((f) => `<li class="box"><b>${esc(f.what)}: ${esc(f.where)}</b><span class="muted">${esc(f.why)}</span>${f.help ? `<span>${esc(f.help)}</span>` : ''}</li>`).join('')}</ul>` : '');
  $('#verdict').innerHTML = score === null ? '<p class="muted">The result appears here as you fill this in.</p>' : `<div class="band row spread"><b>${verdict(score)}</b><b>${score} of 100</b></div>
    ${group('Needs attention', findings.filter((f) => f.mark < 0.5))}${group('Acceptable', findings.filter((f) => f.mark >= 0.5 && f.mark < 0.8))}${group('Well placed', findings.filter((f) => f.mark >= 0.8))}
    <p class="muted">Based on commonly taught vastu rules; schools differ. A kitchen, main bedroom, toilet or cut in a wrong place keeps the result at mixed or below. It judges only what you entered. Ask an engineer before changing walls, wiring or plumbing.</p>`;
}
function wireHome() {
  const f = $('#home').elements;
  $('#home').oninput = (e) => {
    for (const name of ['name', 'kind', 'shape', 'note']) home[name] = f[name].value.trim();
    const main = f.wall.value && [f.wall.value, f.part.value].filter(Boolean).join(' ');
    home.door = writeDoors({ main, others: readDoors(home).others.filter((d) => d !== main) });
    if (e?.target.closest('[name=stairs], [name=turn], [name=rise]')) placeStairs(home, { zone: f.stairs.value, turn: f.turn.value, rise: f.rise.value });
    showVerdict();
  };
  $('#home').onsubmit = (e) => {
    e.preventDefault();
    $('#problem').textContent = home.name ? '' : 'Enter a name.';
    if (!home.name) return f.name.focus();
    home = saveHome({ ...home, score: String(judge(home).score ?? '') });
    navigator.storage?.persist?.();
    history.replaceState(null, '', `#flat/${home.id}`);
    render(true);
    toast(settings().link ? 'Saved. Backing up to your sheet.' : 'Saved on this device.');
    sync();
  };
  showVerdict();
}
function pickRooms(zone) {
  const box = $('#plan');
  const here = roomsIn(home, zone);
  box.innerHTML = `<form method="dialog" class="stack"><h2 id="plan-title">${ZONES[zone][0]}</h2><p class="muted">${ZONES[zone][1]}</p>
    <div>${Object.keys(ROOMS).map((r) => `<label class="check"><input type="checkbox" value="${esc(r)}" ${here.includes(r) ? 'checked' : ''}>${esc(r)}</label>`).join('')}</div>
    <div class="row"><button class="btn" value="save">Done</button><button class="btn line" value="">Cancel</button></div></form>`;
  box.returnValue = '';
  box.onclose = () => {
    if (box.returnValue !== 'save') return;
    const f = $('#home').elements;
    const stairs = stairsIn(home, zone) ?? 'Staircase';
    home[zone] = [...box.querySelectorAll(':checked')].map((x) => (x.value === 'Staircase' ? stairs : x.value)).join(', ');
    // Newly ticked stairs move here, with what is already known about them.
    if (stairsIn(home, zone) && !here.includes('Staircase')) placeStairs(home, { zone, turn: f.turn.value, rise: f.rise.value });
    f.stairs.value = readStairs(home).zone;
    showVerdict();
  };
  box.showModal();
}
function pickDoor(place) {
  const box = $('#plan');
  const doors = readDoors(home);
  const { wall, name, part } = readDoor(place);
  const is = place === doors.main ? 'main' : doors.others.includes(place) ? 'other' : '';
  box.innerHTML = `<form method="dialog" class="stack"><h2 id="plan-title">${name} wall, part ${part}</h2><p class="muted">${{ 1: 'A good place for a door.', 0.5: 'An acceptable place for a door.', 0.1: 'Not a favoured place for a door.' }[doorMark(wall, part)]}</p>
    <div class="row">${is === 'main' ? '' : '<button class="btn" value="main">Main door</button>'}${is === 'other' ? '' : `<button class="btn ${is ? '' : 'line'}" value="other">Other door</button>`}${is ? '<button class="btn line" value="remove">Remove</button>' : ''}<button class="btn line" value="">Cancel</button></div></form>`;
  box.returnValue = '';
  box.onclose = () => {
    if (!box.returnValue) return;
    const others = doors.others.filter((d) => d !== place);
    const main = is === 'main' ? '' : doors.main;
    home.door = writeDoors(box.returnValue === 'main' ? { main: place, others } : { main, others: box.returnValue === 'other' ? [...others, place] : others });
    const now = readDoor(readDoors(home).main);
    const f = $('#home').elements;
    f.wall.value = now?.name ?? '';
    f.part.value = now?.part || '';
    showVerdict();
  };
  box.showModal();
}
async function readCompass() {
  const out = $('#heading');
  const none = 'No compass found here. Use a phone, or the direction shown on a map.';
  const Sensor = window.DeviceOrientationEvent;
  if (Sensor?.requestPermission && await Sensor.requestPermission().catch(() => '') !== 'granted') { out.textContent = 'The phone did not allow it.'; return; }
  const type = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  let found = false;
  const turn = (e) => {
    if (!out.isConnected) return removeEventListener(type, turn);
    const to = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? (360 - e.alpha) % 360 : null);
    if (to === null) return;
    found = true;
    const point = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'][Math.round(to / 45) % 8];
    out.textContent = `${ZONES[point][0]}, ${Math.round(to) % 360}°`;
  };
  addEventListener(type, turn);
  out.textContent = 'Reading…';
  setTimeout(() => { if (!found) { removeEventListener(type, turn); out.textContent = none; } }, 2500);
}

// What really happened is asked only for the user's own kundli, once the period is over. It is kept with the descriptions, which already reach the sheet and the other devices.
const outcomeOf = (id) => descriptions()[`outcome:${id}`]?.text ?? '';
const toCompare = (p) => p.end < today() && Boolean(p.chart) && p.chart === self()?.id;
const folded = new Set(); // plans and consultations whose inner ones are hidden
const foldButton = (id, label) => `<button class="fold" data-act="fold" data-id="${esc(id)}" aria-expanded="${!folded.has(id)}" aria-label="${esc(label)}"></button>`;
function periodList(periods) {
  if (!periods.length) return '<p class="muted">Nothing planned yet. In Dasha, press and hold a period to keep it here with a note.</p>';
  const list = (nodes, above) => `<ul class="list plans">${nodes.map(({ plan: p, inside }) => `<li>${inside.length ? foldButton(p.id, `Plans inside ${p.dasha}`) : ''}<button class="open" data-act="period" data-id="${esc(p.id)}"><span class="who"><b>${esc(above && p.dasha.startsWith(`${above} › `) ? p.dasha.slice(above.length + 3) : p.dasha)}${p.start <= today() && (today() < p.end || p.start === p.end) && p.end >= today() ? ' <span class="pill">Now</span>' : ''}</b><span class="muted">${dateText(p.start)} – ${dateText(p.end)}</span>${p.note ? `<span>${esc(p.note)}</span>` : ''}${toCompare(p) ? `<span class="${outcomeOf(p.id) ? '' : 'accent'}">${outcomeOf(p.id) ? `<b>What happened:</b> ${esc(outcomeOf(p.id))}` : 'Tap to write what happened'}</span>` : ''}${p.moved ? '<span class="bad">Its dates have changed. Open and save it to update them.</span>' : ''}</span></button>${inside.length && !folded.has(p.id) ? list(inside, p.dasha) : ''}</li>`).join('')}</ul>`;
  const count = (nodes) => nodes.reduce((n, { inside }) => n + 1 + count(inside), 0);
  const tree = nest(periods); // a finished plan stays inside the plan that holds it, even one still running
  const over = tree.filter(({ plan }) => plan.end < today());
  const ahead = tree.filter(({ plan }) => plan.end >= today());
  return `${ahead.length ? list(ahead) : ''}${over.length ? `<details class="over" open><summary>Past (${count(over)})</summary>${list(over)}</details>` : ''}`;
}

// Opens the box for saving a period, or for changing one that is saved.
function planPeriod(period) {
  const saved = savedPeriods().find((p) => p.id === period.id);
  const known = period.chart && getChart(period.chart);
  const box = $('#plan');
  const elsewhere = known && !$('.dasha');
  const compare = saved && toCompare(period); // the prediction can then no longer be changed
  box.innerHTML = `<form method="dialog" class="stack"><h2 id="plan-title">${esc(period.dasha)}</h2><p class="muted">${esc(period.name)}, ${dateText(period.start)} – ${dateText(period.end)}</p>
    ${compare ? `<div><p class="muted">What I predicted</p><p class="wrote">${esc(saved.note || 'Nothing was written.')}</p></div><label>What happened<textarea name="outcome" rows="4" maxlength="5000">${esc(outcomeOf(period.id))}</textarea></label>`
    : `<label>Note (optional)<textarea name="note" rows="4" maxlength="5000" placeholder="What do you predict or plan for this time?">${esc(saved?.note ?? '')}</textarea></label>`}
    ${saved || known ? '' : '<p class="muted">This also saves the kundli.</p>'}
    <div class="row"><button class="btn" value="save" autofocus>${saved ? 'Save changes' : 'Save period'}</button><button class="btn line" value="">Cancel</button>${saved ? '<button class="btn line" value="remove">Remove</button>' : ''}${elsewhere ? '<button class="btn line" value="open">Open dasha</button>' : ''}</div></form>`;
  box.returnValue = '';
  box.onclose = () => {
    const act = box.returnValue;
    if (act === 'open') { updateSettings({ dasha: dashaOf(period.dasha)[0] }); show(known); tab = 'dasha'; render(); }
    if (act === 'remove') deletePeriod(saved);
    if (act === 'save') {
      let { id, chart, name, dasha, start, end } = period;
      const fresh = !saved && !known;
      if (fresh) { keepCurrent(); ({ id: chart, name } = current); id = `${chart}:${dasha}`; }
      const text = box.querySelector('textarea').value.trim();
      if (compare) describe(`outcome:${id}`, `What happened in ${dasha}`, text);
      savePeriod({ id, chart, name, dasha, start, end, note: compare ? saved.note : text });
      navigator.storage?.persist?.();
      toast(settings().link ? 'Saved in Plan. Backing up to your sheet.' : 'Saved in Plan on this device.');
      if (fresh) render(true);
    }
    if (act === 'save' || act === 'remove') { refreshKept(); sync(); }
  };
  box.showModal();
}

// The consultations of the kundli on screen, with the dates of their periods as they are now.
const consultations = () => savedPeriods().filter((p) => current.id && p.chart === current.id).map(readConsultation)
  .map((c) => ({ ...c, parts: c.dashas.map((dasha) => ({ dasha, start: c.start, end: c.end, ...datesNow(dasha) })) }));
const partText = (p) => `${p.dasha} (${dateText(p.start)} – ${dateText(p.end)})`;
function consultationList() {
  const list = consultations();
  const phone = phoneOf(current);
  const rows = (nodes) => `<ul class="list given plans">${nodes.map(({ plan: c, inside }) => `<li>${inside.length ? foldButton(c.id, `Consultations inside ${c.heading || c.dashas.join(', ')}`) : ''}<label class="tick"><input type="checkbox" name="consultation" value="${esc(c.id)}" ${ticked.has(c.id) ? 'checked' : ''} aria-label="Choose ${esc(c.heading || c.dashas.join(', ') || dateText(c.given))}"></label>
      <button class="open" data-act="consult-edit" data-id="${esc(c.id)}"><span class="who"><b>${esc(c.heading || c.text.split('\n')[0])}</b>${c.parts.map((p) => `<span class="muted">${esc(partText(p))}</span>`).join('')}<span class="muted">Given ${dateText(c.given)}</span>${c.heading ? `<span>${esc(c.text)}</span>` : ''}</span></button>${inside.length && !folded.has(c.id) ? rows(inside) : ''}</li>`).join('')}</ul>`;
  return `<div class="row spread"><button class="btn" data-act="consult-new">Add consultation</button>${current.id && getChart(current.id) ? `<a href="#edit/${encodeURIComponent(current.id)}">${phone ? esc(phone) : 'Add phone number'}</a>` : ''}</div>
    ${list.length ? `<p class="muted">Tick one or more to send them in one message.</p>${rows(nest(list))}<div id="send"></div>`
    : '<p class="muted">No consultations yet. Add one here, or press and hold a period in Dasha.</p>'}`;
}
// The bar for what is ticked.
function drawSend() {
  if (!$('#send')) return;
  const all = consultations();
  for (const id of ticked) if (!all.some((c) => c.id === id)) ticked.delete(id);
  const list = all.filter((c) => ticked.has(c.id));
  const phone = phoneOf(current);
  const text = (bold) => encodeURIComponent(messageOf(list, datesNow, dateText, bold));
  $('#send').innerHTML = !list.length ? '' : `<p role="status">${list.length} chosen.${phone ? '' : ' No phone number is saved, so you choose whom to send to.'}</p><div class="row">
    <a class="btn small" href="https://wa.me/${dialable(phone)}?text=${text(true)}" target="_blank" rel="noopener">WhatsApp</a><a class="btn line small" href="sms:${phone ? `+${dialable(phone)}` : ''}?body=${text(false)}">Message</a><button class="btn line small" data-act="consult-share">${window.KundliApp?.share || navigator.share ? 'Share' : 'Copy'}</button>
  </div>`;
}

// Opens the box for a consultation. was: the saved record, when one is being changed.
function consult({ was, heading = '', text = '', given = today(), parts = [] }) {
  const box = $('#plan');
  let chosen = parts, path = [];
  box.innerHTML = `<form method="dialog" class="stack"><h2 id="plan-title">${was ? 'Consultation' : 'New consultation'}</h2><p class="muted">For ${esc(current.name)}</p>
    <div id="chosen"></div><details id="more"><summary>Add a time period</summary><div class="stack" id="levels"></div></details>
    <label>Date of consultation<input type="date" name="given" required min="1600-01-01" max="2399-12-31" value="${given}"></label>
    <label>Heading<input name="heading" required maxlength="200" autocomplete="off" value="${esc(heading)}"></label>
    <label>Consultation<textarea name="text" rows="6" required maxlength="5000">${esc(text)}</textarea></label>
    ${current.id && getChart(current.id) ? '' : '<p class="muted">This also saves the kundli.</p>'}
    <div class="row"><button class="btn" value="save">Save</button><button class="btn line" value="" formnovalidate>Cancel</button>${was ? '<button class="btn line" value="remove" formnovalidate>Remove</button>' : ''}</div></form>`;
  const draw = () => {
    $('#chosen').innerHTML = chosen.length ? `<ul class="list">${chosen.map((p, i) => `<li><span class="who">${esc(partText(p))}</span><button type="button" class="btn line small" data-drop="${i}" aria-label="Remove ${esc(p.dasha)}">✕</button></li>`).join('')}</ul>` : '<p class="muted">No time period: this is for its date only.</p>';
    $('#levels').innerHTML = `${LEVELS.slice(0, path.length + 1).map((label, i) => `<label>${label}<select data-level="${i}"><option value="">${i ? `All of ${esc(path[i - 1])}` : 'Choose'}</option>${periodsIn(path.slice(0, i)).map((p) => `<option value="${esc(p.name)}" ${p.name === path[i] ? 'selected' : ''}>${esc(p.name)}, ${dateText(p.start)} – ${dateText(p.end)}</option>`).join('')}</select></label>`).join('')}
      <div><button type="button" class="btn line small" id="add-part" ${path.length ? '' : 'disabled'}>Add this period</button></div>`;
  };
  draw();
  $('#levels').onchange = ({ target: { dataset: { level }, value } }) => { path = path.slice(0, Number(level)).concat(value || []); draw(); $(`[data-level="${level}"]`).focus(); };
  box.querySelector('form').onclick = ({ target }) => {
    if (target.dataset.drop) { chosen = chosen.filter((_, i) => i !== Number(target.dataset.drop)); draw(); }
    if (target.id === 'add-part') {
      const dasha = systemPrefix + path.join(' › ');
      if (!chosen.some((p) => p.dasha === dasha)) chosen = [...chosen, { dasha, ...datesNow(dasha) }].sort((a, b) => (a.start < b.start ? -1 : 1));
      path = path.slice(0, -1); // the next one is often beside it
      draw();
    }
  };
  box.returnValue = '';
  box.onclose = () => {
    const act = box.returnValue;
    if (!act) return;
    const fresh = !(current.id && getChart(current.id));
    if (act === 'remove') deletePeriod(was);
    if (act === 'save') {
      const fields = Object.fromEntries(new FormData(box.querySelector('form')));
      if (fresh) keepCurrent();
      const record = writeConsultation({ chart: current.id, name: current.name, ...fields, parts: chosen }, was);
      if (was && was.id !== record.id) { deletePeriod(was); if (ticked.delete(was.id)) ticked.add(record.id); }
      savePeriod(record);
      navigator.storage?.persist?.();
      toast(settings().link ? 'Saved in Consultations. Backing up to your sheet.' : 'Saved in Consultations on this device.');
    }
    if (fresh) render(true); else refreshKept();
    sync();
  };
  box.showModal();
}

// Fires on a long press, a right click or the menu key.
let datesNow = () => ({}); // set for the kundli on screen, as are the next two
let periodsIn = () => [];
let systemPrefix = '';
let refreshKept = () => {};
function onHold(box, run) {
  let timer, from, held = false;
  const stop = () => clearTimeout(timer);
  const fire = (row) => { stop(); if (!$('#plan').open) run(row); };
  box.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('[data-dasha]');
    if (!row || e.button) return;
    from = [e.clientX, e.clientY];
    held = false;
    stop();
    timer = setTimeout(() => { held = true; navigator.vibrate?.(15); fire(row); }, 550);
  });
  box.addEventListener('pointermove', (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop(); });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(end, stop);
  box.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('[data-dasha]');
    if (!row) return;
    e.preventDefault();
    fire(row);
  });
  // Letting go after a long press must not also open or close the row.
  box.addEventListener('click', (e) => { if (held) { held = false; e.preventDefault(); } }, true);
}

// A saved period of another system starts with its name, as in "Yogini: Siddha (Venus) › Ulka (Saturn)".
function dashaOf(path) {
  const [, system = 'Vimshottari', names] = path.match(/^(?:(\w+): )?(.*)$/);
  return [system.toLowerCase(), names.split(' › ')];
}

// Each level is worked out when it is opened; the periods running today start open.
function fillDashas(chart) {
  const systems = dashaSystems(chart.points);
  const chosen = settings().dasha;
  const isoDay = (years) => new Date(chart.dashaMs(years) + current.offset * 36e5).toISOString().slice(0, 10);
  // The dates of a saved period by the present birth details and settings.
  const datesOf = (dasha) => {
    const [system, names] = dashaOf(dasha);
    let p, list = systems[system]?.periods ?? [];
    for (const name of names) {
      p = list.find((x) => (x.name ?? x.lord) === name);
      if (!p) return {};
      list = systems[system].parts(p);
    }
    return { start: isoDay(p.start), end: isoDay(p.start + p.years) };
  };
  datesNow = datesOf;
  // What is inside a period, given by the names that lead to it.
  periodsIn = (names) => {
    const { periods, parts } = systems[chosen];
    return names.reduce((list, name) => parts(list.find((p) => (p.name ?? p.lord) === name)), periods).map((p) => ({ name: p.name ?? p.lord, start: isoDay(p.start), end: isoDay(p.start + p.years) }));
  };
  systemPrefix = chosen === 'vimshottari' ? '' : `${systems[chosen].label}: `;
  const mine = () => savedPeriods().filter((p) => current.id && p.chart === current.id).map((p) => {
    const dates = datesOf(p.dasha);
    return { ...p, ...dates, moved: Boolean(dates.start) && (dates.start !== p.start || dates.end !== p.end) };
  });
  const mark = () => {
    const names = new Set(mine().flatMap((p) => p.dasha.split(BETWEEN)));
    document.querySelectorAll('.dasha [data-dasha]').forEach((row) => row.classList.toggle('kept', names.has(row.dataset.dasha)));
  };
  refreshKept = () => {
    if ($('#kept')) { $('#kept').innerHTML = isSelf() ? periodList(mine()) : consultationList(); drawSend(); }
    mark();
  };
  if (!$('.dasha')) { refreshKept(); return; } // the Plan tab
  $('[data-setting=dasha]').innerHTML = Object.entries(systems).map(([id, { label }]) => `<option value="${id}" ${id === chosen ? 'selected' : ''}>${label}</option>`).join('');
  $('#dasha-about').textContent = `${systems[chosen].about} Open a period for the ones inside it: antar, pratyantar, sookshma, then prana.`;
  onHold($('.dasha'), ({ dataset: { dasha } }) => (!isSelf() ? consult({ parts: [{ dasha, ...datesOf(dasha) }] }) : planPeriod({ id: `${current.id}:${dasha}`, chart: current.id, name: current.name, dasha, ...datesOf(dasha) })));
  const day = (ms) => new Date(ms + current.offset * 36e5).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const clock = (ms) => new Date(ms + current.offset * 36e5).toISOString().slice(11, 16);
  const DEEPEST = 5; // maha, antar, pratyantar, sookshma, prana
  const fill = (box, periods, depth, above = '') => {
    for (const p of periods) {
      const name = p.name ?? p.lord;
      const path = above + name;
      const start = chart.dashaMs(p.start);
      const end = chart.dashaMs(p.start + p.years);
      const now = start <= Date.now() && Date.now() < end;
      const line = `<b>${name}${now ? ' <span class="pill">Now</span>' : ''}</b><span>${depth < 4 ? `${day(start)} – ${day(end)}` : `<span>${day(start)}, ${clock(start)} –</span> <span>${day(end)}, ${clock(end)}</span>`}</span>`; // the last two are days or hours long
      const item = document.createElement(depth === DEEPEST ? 'div' : 'details');
      if (depth === DEEPEST) {
        item.className = `leaf ${now ? 'now' : ''}`;
        item.tabIndex = 0;
        item.dataset.dasha = path;
        item.innerHTML = line;
      } else {
        item.innerHTML = `<summary class="${now ? 'now' : ''}" data-dasha="${path}">${line}</summary>`;
        const open = () => { if (item.children.length === 1) { fill(item, systems[chosen].parts(p), depth + 1, `${path} › `); mark(); } };
        item.addEventListener('toggle', () => item.open && open());
        if (now) { open(); item.open = true; }
      }
      box.append(item);
    }
  };
  fill($('.dasha'), systems[chosen].periods, 1, systemPrefix);
  refreshKept();
}

function birthForm(r) {
  const field = (name, body) => `<div class="field">${ICONS[name]}<div>${body}</div></div>`;
  return `<form class="fields narrow" id="birth" data-id="${esc(r.id ?? '')}" data-zone="${esc(r.zone)}" novalidate>
    ${field('person', `<div class="stack"><label>Name<input name="name" value="${esc(r.name)}" autocomplete="off" maxlength="100"></label>${window.KundliApp?.pickContact || navigator.contacts?.select ? '<div><button type="button" class="btn line small" data-act="contact">Choose from contacts</button></div>' : ''}<label>Phone (optional)<input type="tel" name="phone" value="${esc(phoneOf(r))}" autocomplete="off" maxlength="30" placeholder="+91 98160 12345"></label></div>`)}
    ${field('date', `<div class="two"><label>Date of birth<input type="date" name="date" value="${esc(r.date)}" min="1600-01-01" max="2399-12-31"></label><label>Time of birth<input type="time" name="time" step="1" value="${esc(r.time)}"></label></div>`)}
    ${field('place', `<div class="stack"><label>City (optional)<input name="city" value="${esc(r.city)}" autocomplete="off" maxlength="100" placeholder="Type to search"></label><div id="cities" aria-live="polite"></div>
      <div class="two"><label>Latitude<input name="lat" value="${esc(r.lat)}" autocomplete="off" placeholder="32N5 or 32.08"></label><label>Longitude<input name="lon" value="${esc(r.lon)}" autocomplete="off" placeholder="76E16 or 76.27"></label></div>
      <label>UTC offset at birth<input name="offset" value="${r.offset === '' ? '' : formatOffset(r.offset)}" autocomplete="off" placeholder="+05:30"></label>
      <p class="muted" id="zone">${esc(r.zone ? `From ${r.zone}. Change it if your records differ.` : 'Filled in from the place and date.')}</p></div>`)}
    ${field('gender', `<fieldset><legend>Gender</legend><div class="choice">${['Male', 'Female', 'Other'].map((g) => `<label><input type="radio" name="gender" value="${g}" ${g === r.gender ? 'checked' : ''}><span>${g}</span></label>`).join('')}</div></fieldset>`)}
    ${r.id ? '' : forSelf ? '<input type="checkbox" name="save" checked hidden><p class="muted">This will be your own kundli, opened from Self in the menu.</p>' : `<label class="check"><input type="checkbox" name="save" ${settings().saveNew ? 'checked' : ''}>Save${settings().link ? ' and back up to my Google Sheet' : ' this kundli'}</label>`}
    <p class="bad" role="alert" id="problem"></p>
    <button class="btn big">${r.id ? 'Save changes' : 'Get horoscope'}</button></form>`;
}

// Lists the cities that match what is typed; chosen gets the one picked.
function wireCities(input, box, chosen) {
  let search = 0;
  input.addEventListener('focus', () => loadCities().catch(() => {}), { once: true });
  input.addEventListener('input', async () => {
    const mine = ++search;
    const found = await findCities(input.value).catch((err) => { box.textContent = err.message; return null; });
    if (!found || mine !== search) return;
    box.replaceChildren(...found.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${c.label} (${coordinate(c.lat, 'N', 'S')}, ${coordinate(c.lon, 'E', 'W')})`;
      b.onclick = () => {
        search++;
        input.value = c.label;
        box.replaceChildren();
        chosen(c);
      };
      return b;
    }));
  });
}

function wireBirthForm(form) {
  const f = form.elements;
  form.dataset.picked = ''; // set when the coordinates came from the city list
  if (draft && document.body.dataset.page === 'new') {
    for (const [name, value] of Object.entries(draft.values)) if (name !== 'save') f[name].value = value;
    f.save.checked = 'save' in draft.values;
    Object.assign(form.dataset, { zone: draft.zone, picked: draft.picked });
  }
  const findOffset = () => {
    const [lat, lon] = [parseCoordinate(f.lat.value), parseCoordinate(f.lon.value)];
    if (!(Math.abs(lat) < 90 && Math.abs(lon) <= 180) || !f.date.value || !f.time.value) return;
    const zone = tzLookup(lat, lon);
    try {
      f.offset.value = formatOffset(zoneOffset(zone, f.date.value, f.time.value));
    } catch {
      return; // a half-typed date, or a zone this browser does not know
    }
    form.dataset.zone = zone;
    const early = f.date.value < '1910' ? ' Before about 1910 many places kept their own local time, so check this.' : '';
    $('#zone').textContent = `From ${zone}, as it was on that date. Change it if your records differ.${early}`;
  };
  for (const name of ['date', 'time', 'lat', 'lon']) f[name].addEventListener('change', findOffset);
  for (const name of ['lat', 'lon']) f[name].addEventListener('input', () => { form.dataset.picked = ''; });
  f.offset.addEventListener('input', () => {
    form.dataset.zone = '';
    $('#zone').textContent = 'Set by you. Changing the date, time or place fills it in again.';
  });
  f.city.addEventListener('input', () => {
    if (!form.dataset.picked) return; // do not leave the old city's coordinates beside a new name
    form.dataset.picked = '';
    f.lat.value = f.lon.value = f.offset.value = form.dataset.zone = '';
  });
  wireCities(f.city, $('#cities'), (c) => {
    f.lat.value = c.lat;
    f.lon.value = c.lon;
    form.dataset.picked = '1';
    findOffset();
    f.offset.focus();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!f.offset.value) findOffset();
    const time = f.time.value.length === 5 ? `${f.time.value}:00` : f.time.value;
    const record = { id: form.dataset.id, name: f.name.value.trim(), gender: f.gender.value, date: f.date.value, time, city: f.city.value.trim(), lat: parseCoordinate(f.lat.value), lon: parseCoordinate(f.lon.value), zone: form.dataset.zone, offset: parseOffset(f.offset.value) };
    const problem = validate(record) || (record.gender ? '' : 'Choose a gender.');
    $('#problem').textContent = problem;
    if (problem) return;
    // Without the tick a new kundli is only shown, and can still be saved from its page.
    const keep = record.id ? Boolean(getChart(record.id)) : f.save.checked || forSelf;
    if (!record.id && !forSelf) updateSettings({ saveNew: keep });
    form.dataset.done = '1';
    const phone = f.phone.value.trim();
    show(keep ? saveChart(record) : { ...record, phone });
    if (keep) setPhone(current, phone);
    if (!record.id && forSelf) setSelf(current.id);
    if (keep) navigator.storage?.persist?.();
    tab = 'lagna';
    location.hash = '#chart';
    if (keep) sync();
  });
}

// A tick marks what already has a description.
function describeOptions() {
  const written = descriptions();
  const group = (label, list) => `<optgroup label="${label}">${list.map(([id, name]) => `<option value="${id}" ${id === describing ? 'selected' : ''}>${name}${written[id]?.text.trim() ? ' ✓' : ''}</option>`).join('')}</optgroup>`;
  return group('Panes', PANES) + group('Shodashvarga charts', CHARTS);
}

function linkSteps() {
  return `<p>Every horoscope, dasha period, palm and vastu check you save, and your descriptions, are copied to a Google Sheet that you own.</p>
    <details><summary><b>First device: set up the sheet</b></summary><ol>
      <li>Create a blank sheet at <a href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a> and give it a name.</li>
      <li>In the sheet, open <b>Extensions › Apps Script</b>.</li>
      <li>Delete the code shown there, then paste this script and save.<br><button class="btn line" type="button" data-act="copy-script">Copy script</button></li>
      <li>Choose <b>Deploy › New deployment</b>, then the type <b>Web app</b>.</li>
      <li>Set <b>Execute as</b> to <b>Me</b> and <b>Who has access</b> to <b>Anyone</b>, then deploy.</li>
      <li>Google asks you to allow it, and warns that the app is not verified because it is your own script. Choose <b>Advanced</b>, then go to the project. It asks for this one sheet only.</li>
      <li>Copy the <b>Web app URL</b> and paste it below.</li></ol></details>
    <p class="muted">On another device, paste the link code from the first one. The script holds a private key, so share neither the script nor the code, and do not give others edit access to the sheet.</p>
    <form class="fields" id="link"><label>Web app URL or link code<input name="code" autocomplete="off" spellcheck="false"></label><p class="bad" role="alert" id="problem"></p><button class="btn">Link sheet</button></form>`;
}
function linkedCard() {
  const waiting = [...savedCharts(), ...(syncState.oldScript ? [] : [...savedPeriods(), ...savedPalms(), ...savedHomes(), ...Object.values(descriptions())])].filter((r) => r.dirty).length;
  const state = syncState.running ? 'Backing up…' : waiting ? `${waiting} waiting to be sent.` : syncState.last ? (syncState.oldScript ? 'Your horoscopes are backed up.' : 'Everything is backed up.') : 'Linked.';
  const update = syncState.oldScript || syncState.noPlans ? `<div class="stack" role="alert"><p class="bad">${syncState.oldScript ? 'Your vastu checks, palms, saved periods or descriptions are not backed up yet.' : 'Your sheet cannot make the My plans tab yet.'} The script in your sheet is an older version. To update it:</p><ol>
    <li>Copy the new script.<br><button class="btn line" data-act="copy-script">Copy script</button></li>
    <li>In your sheet, open <b>Extensions › Apps Script</b>, replace all the code with it and save.</li>
    <li>Choose <b>Deploy › Manage deployments</b>, press the pencil, set <b>Version</b> to <b>New version</b> and deploy. The address stays the same.</li>
    <li>Come back here and press <b>Back up now</b>.</li></ol></div>` : '';
  return `<p>${state}</p>${update}<div class="row"><button class="btn" data-act="sync" ${syncState.running ? 'disabled' : ''}>Back up now</button></div>
    <details><summary>Link another device, or unlink</summary><div class="stack"><p class="muted">Paste the link code into the app on your other device. Treat it like a password: it opens your saved birth details.</p>
      <div class="row"><button class="btn line" data-act="copy-link">Copy link code</button><button class="btn line" data-act="unlink">Unlink</button></div></div></details>`;
}

function readLink(text) {
  const testing = ['localhost', '127.0.0.1'].includes(location.hostname);
  const valid = (url) => (testing && url === `${location.origin}/exec`) || /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+|macros)\/s\/[\w-]+\/exec$/.test(url);
  if (valid(text)) return { url: text, key: settings().scriptKey };
  try {
    const [url, key] = JSON.parse(atob(text));
    if (valid(url) && key) return { url, key };
  } catch { /* not a link code */ }
  return null;
}

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('The browser did not allow copying. Click the page and try again.');
  }
}

const actions = {
  'view-from'(id, el) {
    const box = el.closest('.view');
    const { title } = box.dataset;
    const chart = drawn.get(title);
    if (Number(id) === chart.first) viewedFrom.delete(title); else viewedFrom.set(title, Number(id));
    box.outerHTML = chartView(chart);
    $(`.view[data-title="${title}"] .pick[data-id="${id}"]`).focus({ preventScroll: true });
  },
  self() {
    if (!self()) { location.hash = '#self'; return; }
    show(self());
    tab = 'lagna';
    if (location.hash === '#chart') render(); else location.hash = '#chart';
  },
  'self-is'(id) {
    setSelf(id);
    sync();
    if (location.hash === '#self') actions.self(); else { render(true); toast(`${self().name} now opens from Self in the menu.`); }
  },
  'self-new'() { forSelf = true; location.hash = '#new'; },
  open(id) { show(getChart(id)); tab = 'lagna'; location.hash = '#chart'; },
  'palm-hand'(id) { palmHand = id; render(true).then(() => $(`[data-act="palm-hand"][data-id="${id}"]`)?.focus({ preventScroll: true })); },
  'palm-delete'() {
    if (!confirm(`Delete the ${palmHand.toLowerCase()} palm of ${palmFor.name}?${settings().link ? ' It stays in your sheet, marked Deleted.' : ' There is no backup, so this cannot be undone.'}`)) return;
    deletePalm(palmOf(palmHand));
    render(true);
    sync();
  },
  period(id) {
    const p = savedPeriods().find((x) => x.id === id);
    planPeriod({ ...p, ...datesNow(p.dasha) });
  },
  fold(id) {
    if (!folded.delete(id)) folded.add(id);
    refreshKept();
    $(`.fold[data-id="${CSS.escape(id)}"]`).focus({ preventScroll: true });
  },
  'consult-new': () => consult({}),
  'consult-edit'(id) { consult({ was: savedPeriods().find((p) => p.id === id), ...consultations().find((c) => c.id === id) }); },
  'consult-share'() {
    const text = messageOf(consultations().filter((c) => ticked.has(c.id)), datesNow, dateText);
    if (window.KundliApp?.share) window.KundliApp.share(text);
    else if (navigator.share) navigator.share({ text }).catch(() => {}); // closed without sharing
    else copy(text, 'Copied. Paste it where you want to send it.');
  },
  // The Android app has its own way to open the contacts; browsers on Android have another.
  async contact() {
    const f = $('#birth').elements;
    window.contactPicked = (name, phone) => { if (!f.name.value.trim()) f.name.value = name; f.phone.value = phone; };
    if (window.KundliApp?.pickContact) return window.KundliApp.pickContact();
    const [who] = await navigator.contacts.select(['name', 'tel']).catch(() => []);
    if (who) window.contactPicked(who.name?.[0] ?? '', who.tel?.[0] ?? '');
  },
  delete(id) {
    const r = getChart(id);
    const extra = [[savedPeriods().filter((p) => p.chart === id).length, 'saved period'], [savedPalms().filter((p) => p.chart === id).length, 'palm']].filter(([n]) => n).map(([n, what]) => `${n} ${what}${n > 1 ? 's' : ''}`);
    if (!confirm(`Delete ${[r.name, ...extra].join(' and ')} from this app?${settings().link ? ' It stays in your sheet, marked Deleted.' : ' There is no backup, so this cannot be undone.'}`)) return;
    deleteChart(id);
    setPhone(r, '');
    render();
    sync();
  },
  save() {
    keepCurrent();
    navigator.storage?.persist?.();
    toast(settings().link ? 'Saved. Backing up to your sheet.' : 'Saved on this device. Link a Google Sheet in Settings to back it up.');
    render();
    sync();
  },
  tab(id) {
    const ids = tabsNow().map(([t]) => t);
    slide = Math.sign(ids.indexOf(id) - ids.indexOf(shownTab()));
    tab = id;
    render(true).then(() => $(`[role=tab][data-id="${id}"]`)?.focus({ preventScroll: true }));
  },
  'transit-from'(id) { transitFrom = id; render(true).then(() => $(`[data-act="transit-from"][data-id="${id}"]`)?.focus({ preventScroll: true })); },
  'transit-unit'(id) {
    transitUnit = id;
    document.querySelectorAll('[data-act=transit-unit]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === id));
    document.querySelectorAll('[data-step]').forEach((b) => b.dispatchEvent(new Event('relabel')));
  },
  // Uses the place chosen on that page, or that of the newest kundli, or New Delhi to begin with.
  now() {
    show(moment(herePlace(), null));
    tab = 'lagna';
    location.hash = '#chart';
  },
  here() {
    if (!navigator.geolocation) return toast('This device does not give its location. Search for your city.');
    toast('Finding your location…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      usePlace({ lat: Number(coords.latitude.toFixed(4)), lon: Number(coords.longitude.toFixed(4)) });
      toast('Using your location. It stays on this device.');
    }, () => toast('Your location was not available. Search for your city.'), { timeout: 45000, maximumAge: 6e5 });
  },
  wedding() {
    Object.assign(muhurat, { occasion: 'marriage', who: [...couple], days: 365 });
    location.hash = '#muhurat';
  },
  zone: (id) => pickRooms(id),
  door: (id) => pickDoor(id),
  compass: () => readCompass(),
  'home-delete'() {
    if (!confirm(`Delete the vastu check of ${home.name}?${settings().link ? ' It stays in your sheet, marked Deleted.' : ' There is no backup, so this cannot be undone.'}`)) return;
    deleteHome(savedHomes().find((h) => h.id === home.id));
    location.hash = '#vastu';
    sync();
  },
  sync: () => sync(),
  'copy-script'() {
    // A linked sheet keeps its key, so other devices stay linked when its script is updated.
    if (!settings().scriptKey) updateSettings({ scriptKey: settings().link?.key ?? crypto.randomUUID() + crypto.randomUUID() });
    copy(script.replace('__KEY__', settings().link?.key ?? settings().scriptKey), 'Script copied. Paste it into Apps Script.');
  },
  'copy-link'() {
    const { url, key } = settings().link;
    copy(btoa(JSON.stringify([url, key])), 'Link code copied. Paste it into Settings on your other device.');
  },
  unlink() {
    if (!confirm('Unlink the Google Sheet? Charts stay on this device and in the sheet, but new ones will not be backed up.')) return;
    updateSettings({ link: null });
    Object.assign(syncState, { error: '', problems: [], last: '', oldScript: false, noPlans: false });
    render();
  },
};

function sync() {
  return syncNow(() => {
    // Refresh what shows backup state, but never a form being filled in.
    const page = location.hash.slice(1).split('/')[0] || 'home';
    if (page === 'chart') {
      const saved = current?.id && getChart(current.id);
      if (saved && !syncState.running) {
        const changed = saved.updated !== current.updated;
        show(saved);
        const badge = $('.person .cloud');
        if (changed) render(true); else if (badge) badge.outerHTML = cloud(saved);
        if (!changed) refreshKept();
      }
    } else if (['home', 'vastu'].includes(page) || (page === 'saved' && !$('#search')?.value)) render(true);
    else if (page === 'settings' && settings().link && $('#notice')) {
      // Only these parts, so that writing a description is never interrupted.
      $('#notice').innerHTML = syncNotice();
      $('#backup').innerHTML = linkedCard();
      const box = $('#description');
      if (document.activeElement !== box) box.value = descriptions()[describing]?.text ?? '';
    }
  });
}

let drawing = 0;
// Tabs under the same heading: those of one kundli, and Open kundli with New kundli.
const beside = (a, b) => (a === 'chart' && b === 'chart') || (a !== b && [a, b].every((p) => p === 'saved' || p === 'new'));
let slide = 0; // set by a swipe for the drawing it causes: 1 when the new screen comes in from the right, -1 from the left
async function render(quiet, held) {
  const mine = ++drawing;
  const from = slide;
  slide = 0;
  const [page, id] = (held?.hash ?? (location.hash.slice(1) || 'home')).split('/');
  let title, html, after;
  try {
    [title, html, after] = await (pages[page] ?? pages.home)(id && decodeURIComponent(id));
  } catch (err) {
    console.error(err);
    [title, html] = ['Something went wrong', `<section class="box stack" role="alert"><p class="bad">${esc(err.message)}</p><div><button class="btn" onclick="location.reload()">Reload</button></div></section>`];
  }
  const draw = () => {
    if (mine !== drawing) return; // something newer is being drawn
    const top = ['home', 'saved', 'new', 'settings', 'palmistry', 'vastu', 'match', 'muhurat', 'self'].includes(page) || !pages[page];
    if (document.body.dataset.page === 'new' && $('#birth')) {
      const values = Object.fromEntries(new FormData($('#birth'))), { zone, picked, done } = $('#birth').dataset;
      draft = !done && ['name', 'date', 'time', 'city', 'lat', 'lon'].some((k) => values[k]) ? { values, zone: zone ?? '', picked } : null;
    }
    if (page !== 'new') forSelf = false;
    const strip = from && page === 'chart' && document.body.dataset.page === 'chart' && $('.side .tabs');
    const left = strip?.scrollLeft, down = scrollY;
    document.body.dataset.page = page;
    $('#bar').innerHTML = `${top ? '' : `<button class="icon" id="back" aria-label="Back">${ICONS.back}</button>`}<h1>${esc(title)}</h1>`;
    const place = { new: 'saved', edit: 'saved', chart: current?.live ? 'home' : current?.id && current.id === self()?.id ? 'self' : 'saved', palm: palmFor?.from === 'chart' ? 'saved' : 'home', palmistry: 'home', match: 'home', muhurat: 'home', hands: 'home', vastu: 'home', flat: 'home' }[page] ?? page;
    $('#nav').innerHTML = [['home', 'Home', 'home'], ['saved', 'Kundli', 'kundli'], ['self', 'Self', 'person'], ['settings', 'Settings', 'settings']].map(([to, label, i]) => {
      const here = to === place ? 'aria-current="page"' : '';
      return to === 'self' ? `<button data-act="self" ${here}>${ICONS[i]}${label}</button>` : `<a href="#${to}" ${here}>${ICONS[i]}${label}</a>`;
    }).join('');
    document.title = title === 'LokaYantra' ? title : `${title} · LokaYantra`;
    $('#page').innerHTML = html;
    after?.();
    $('#back')?.addEventListener('click', () => history.back());
    if ($('#birth')) wireBirthForm($('#birth'));
    if (quiet !== true) { $('#page').style.minHeight = ''; scrollTo(0, 0); }
    if (strip) {
      // The tabs stay where they are, and the new one is shown from its top, also when it is short.
      const tabs = $('.side .tabs');
      const stuck = tabs.parentElement.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(tabs).top);
      const to = Math.max(0, Math.min(down, stuck));
      $('#page').style.minHeight = `${to + innerHeight}px`;
      scrollTo(0, to);
      if (held) tabs.scrollLeft = left;
    }
    if (held) held.drawing = mine;
  };
  if (!from || !document.startViewTransition) { draw(); return; }
  Object.assign(document.documentElement.dataset, { slide: from > 0 ? 'left' : 'right', within: beside(document.body.dataset.page, page) ? 'tabs' : 'screens' });
  if (held) document.documentElement.dataset.held = 'yes'; else delete document.documentElement.dataset.held;
  const moving = document.startViewTransition(draw);
  moving.ready.catch(() => {}); // a hidden page or a newer slide skips the movement, not the drawing
  if (held) follow(held, moving);
  await moving.updateCallbackDone;
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act](el.dataset.id, el);
});
document.addEventListener('keydown', (e) => {
  if (!e.target.matches('.pick') || !['Enter', ' '].includes(e.key)) return;
  e.preventDefault();
  actions['view-from'](e.target.dataset.id, e.target);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'description') {
    describe(describing, [...PANES, ...CHARTS].find(([id]) => id === describing)[1], e.target.value);
    $('#described').textContent = 'Saved on this device.';
  }
  if (e.target.id !== 'search') return;
  const text = e.target.value.trim().toLowerCase();
  const found = savedCharts().filter((r) => `${r.name} ${r.city}`.toLowerCase().includes(text));
  $('#found').innerHTML = found.length ? chartList(found) : '<p class="muted">No match.</p>';
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'describing') {
    describing = e.target.value;
    $('#description').value = descriptions()[describing]?.text ?? '';
    $('#described').textContent = 'Saved as you type.';
  }
  if (e.target.id === 'description') {
    $('#describing').innerHTML = describeOptions();
    sync();
  }
  if (e.target.name === 'consultation') {
    if (e.target.checked) ticked.add(e.target.value); else ticked.delete(e.target.value);
    $('#toast').textContent = ''; // it would cover the buttons
    drawSend();
  }
  const { setting } = e.target.dataset;
  if (!setting) return;
  updateSettings({ [setting]: e.target.value });
  if (setting === 'dasha') render(true).then(() => $('[data-setting=dasha]')?.focus({ preventScroll: true }));
  if (setting === 'theme') window.applyTheme();
  if (setting === 'rules') { // each set of rules has its own usual ayanamsa
    const { ayanamsa, about } = RULES[e.target.value];
    updateSettings({ ayanamsa });
    $('[data-setting=ayanamsa]').value = ayanamsa;
    $('#rules-about').textContent = about;
  }
});
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => window.applyTheme());
// A tap on Open kundli, New kundli or the menu slides like a swipe.
document.addEventListener('click', (e) => {
  const to = e.target.closest('.tabs.even a:not([aria-current]), #nav > :not([aria-current])');
  if (!to) return;
  const place = SCREENS.indexOf(document.body.dataset.page), here = $('#nav [aria-current]');
  const before = place >= 0 ? place : SCREENS.indexOf(screenOf(here));
  slide = Math.sign(SCREENS.indexOf(screenOf(to)) - before);
});
// Close an open row menu when something else is clicked.
document.addEventListener('click', (e) => document.querySelectorAll('.menu[open]').forEach((m) => { if (!m.contains(e.target)) m.open = false; }));
wide.addEventListener('change', () => { if (location.hash === '#chart') render(true); });
// A swipe left opens the next chart tab or main screen, a swipe right the one before it.
const SCREENS = ['home', 'saved', 'new', 'self', 'settings'];
const screenOf = (link) => link?.dataset.act ?? link?.hash.slice(1);
// What scrolls sideways under the finger, such as a wide table, scrolls first.
function besideTab(from, step) {
  const field = from.closest('input, textarea, select');
  if ($('dialog[open]') || from.closest('[role=tablist], canvas, input[type=range]') || (field && field === document.activeElement)) return;
  for (let el = from; el && el !== document.body; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
      && (step > 0 ? el.scrollLeft + el.clientWidth < el.scrollWidth - 1 : el.scrollLeft > 1)) return;
  }
  const { page } = document.body.dataset;
  if (page === 'chart') {
    const chosen = $('[role=tab][aria-selected=true]');
    const beside = step > 0 ? chosen?.nextElementSibling : chosen?.previousElementSibling;
    if (beside) return { tab: beside.dataset.id };
    if (!isSelf()) return null;
  }
  // Self is among the main screens: before its first tab and after its last come the screens beside it.
  const screen = SCREENS.indexOf(page === 'chart' ? 'self' : page);
  const to = screen >= 0 && SCREENS[screen + step];
  return to && { screen: to };
}
function go(to, step) {
  if (!to) return;
  slide = step;
  if (to.tab) actions.tab(to.tab); else if (to.screen === 'self') actions.self(); else location.hash = to.screen;
}

// Under a finger the next screen is drawn at once and moves with it, so it can be held in between or sent back.
// The address changes only when it is let go there. The screen it replaces is kept whole until then.
let held = null; // { step, to, hash, at: how far it has come, 0 to 1, goal: where it goes once let go, … }
function remember() {
  const parts = ['#bar', '#nav', '#page'].map((id) => [$(id), [...$(id).childNodes]]);
  const across = [...document.querySelectorAll('#page :is(.tabs, .scroll)')].map((el) => [el, el.scrollLeft]);
  const kept = [drawn, viewedFrom, ticked].map((all) => [all, [...all]]);
  const was = [current, tab, draft, forSelf, palmFor, transitAt, datesNow, periodsIn, systemPrefix, refreshKept];
  const { page } = document.body.dataset, { title } = document, down = scrollY, { minHeight } = $('#page').style;
  return () => {
    [current, tab, draft, forSelf, palmFor, transitAt, datesNow, periodsIn, systemPrefix, refreshKept] = was;
    sessionStorage.setItem('kundli.current', JSON.stringify(current));
    sessionStorage.setItem('kundli.palmFor', JSON.stringify(palmFor));
    for (const [all, items] of kept) { all.clear(); for (const item of items) if (all instanceof Map) all.set(...item); else all.add(item); }
    document.body.dataset.page = page;
    document.title = title;
    for (const [el, nodes] of parts) el.replaceChildren(...nodes);
    $('#page').style.minHeight = minHeight;
    for (const [el, left] of across) el.scrollLeft = left;
    scrollTo(0, down);
  };
}
function hold(to, step) {
  held = { step, to, at: 0, back: remember() };
  if (to.tab) tab = to.tab;
  else if (to.screen === 'self' && self()) { show(self()); tab = 'lagna'; held.hash = 'chart'; } else held.hash = to.screen;
  slide = step;
  render(Boolean(to.tab), held);
  return held;
}
const place = (h) => h.parts?.forEach((a) => { a.currentTime = h.at * a.effect.getComputedTiming().endTime; });
async function follow(h, moving) {
  h.moving = moving;
  // If the browser ends it early, as when the window changes size, the screen goes where it was going.
  moving.finished.catch(() => {}).then(() => conclude(h));
  try { await moving.ready; } catch { return; }
  h.parts = document.getAnimations().filter((a) => a.effect.pseudoElement?.startsWith('::view-transition'));
  h.parts.forEach((a) => a.pause());
  place(h);
  if (h.goal !== undefined) settle(h);
}
function letGo(h, goal) {
  h.goal = goal;
  if (h.parts) settle(h);
}
function settle(h) {
  const from = h.at, far = Math.abs(h.goal - from);
  const time = h.hurry || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 90 + 190 * far;
  let begun;
  const frame = (now) => {
    if (h.over) return;
    begun ??= now;
    const t = time ? Math.min(1, (now - begun) / time) : 1;
    h.at = from + (h.goal - from) * (1 - (1 - t) ** 3);
    place(h);
    if (t < 1) requestAnimationFrame(frame); else conclude(h);
  };
  if (time) requestAnimationFrame(frame); else conclude(h);
}
function conclude(h) {
  if (h.over) return;
  h.over = true;
  if (held === h) held = null;
  if (!h.goal) h.back();
  else if (h.hash) history.pushState(null, '', `#${h.hash}`);
  if (h.drawing !== drawing) render(true); // a backup finished meanwhile and drew over it
  h.moving.skipTransition();
  delete document.documentElement.dataset.held;
  if (!h.goal) return;
  if (h.hash) $('#page').focus({ preventScroll: true });
  else centre($('[role=tab][aria-selected=true]'), 'smooth');
  dispatchEvent(new Event('opened'));
}

let swipe = null;
document.addEventListener('touchstart', (e) => {
  if (e.touches.length > 1) { if (swipe?.held) letGo(swipe.held, 0); swipe = null; return; }
  const [{ clientX: x, clientY: y }] = e.touches;
  // A new swipe does not wait for the one before it to finish moving.
  if (held?.goal !== undefined) { if (held.parts) conclude(held); else held.hurry = true; }
  swipe = { x, y, at: e.timeStamp, last: x, then: e.timeStamp, speed: 0 };
  // Asked at the start, because a table that reaches its end during this swipe has used it up.
  if (!held) look(swipe, document.elementFromPoint(x, y) ?? e.target);
  // Drawing the next screen takes this element off the page, and its touches then no longer reach the document.
  for (const [kind, run] of [['touchmove', drag], ['touchend', drop], ['touchcancel', drop]]) e.target.addEventListener(kind, run, { passive: false });
  const done = (end) => {
    if (end.touches.length) return;
    for (const [kind, run] of [['touchmove', drag], ['touchend', drop], ['touchcancel', drop]]) e.target.removeEventListener(kind, run);
    for (const kind of ['touchend', 'touchcancel']) e.target.removeEventListener(kind, done);
  };
  for (const kind of ['touchend', 'touchcancel']) e.target.addEventListener(kind, done);
}, { passive: true });
document.addEventListener('touchmove', () => {}, { passive: false }); // without this the browser does not wait for drag()
function look(s, from) {
  s.next = besideTab(from, 1);
  s.back = besideTab(from, -1);
}
function drag(e) {
  if (!swipe) return;
  const [{ clientX: x, clientY: y }] = e.touches;
  if (!swipe.moving) {
    const across = x - swipe.x, down = Math.abs(y - swipe.y);
    if (Math.max(Math.abs(across), down) < 8) return;
    if (held) { if (e.cancelable) e.preventDefault(); return; } // the screen before is still being drawn
    if (!('next' in swipe)) look(swipe, $('#page'));
    const to = across < 0 ? swipe.next : swipe.back;
    // A finger that stayed still first is a press and hold.
    if (!to || Math.abs(across) < 1.5 * down || e.timeStamp - swipe.at > 500) { swipe = null; return; }
    Object.assign(swipe, { moving: true, step: across < 0 ? 1 : -1, to });
    if (document.startViewTransition) swipe.held = hold(to, swipe.step);
  }
  if (e.cancelable) e.preventDefault();
  if (e.timeStamp > swipe.then) swipe.speed = (x - swipe.last) / (e.timeStamp - swipe.then); // pixels in a millisecond
  Object.assign(swipe, { last: x, then: e.timeStamp });
  if (!swipe.held || swipe.held.over) return;
  swipe.held.at = Math.min(1, Math.max(0, (swipe.x - x) * swipe.step / innerWidth));
  place(swipe.held);
}
function drop(e) {
  const s = swipe;
  swipe = null;
  if (!s?.moving) return;
  const speed = e.timeStamp - s.then > 100 ? 0 : -s.speed * s.step; // towards the new screen
  const far = (s.x - s.last) * s.step / innerWidth;
  const goal = e.type === 'touchcancel' || far <= 0 ? 0 : Math.abs(speed) > .3 ? Number(speed > 0) : Number(far > .5);
  if (s.held) letGo(s.held, goal); else if (goal) go(s.to, s.step);
}
// The same with two fingers on a touchpad. One gesture sends many events, so it ends with a pause.
let wheel = { at: 0 };
document.addEventListener('wheel', (e) => {
  if (e.timeStamp - wheel.at > 200) wheel = { sum: 0, next: besideTab(e.target, 1), back: besideTab(e.target, -1) };
  wheel.at = e.timeStamp;
  if (e.ctrlKey || Math.abs(e.deltaX) < 2 * Math.abs(e.deltaY)) return;
  wheel.sum += e.deltaX;
  if (Math.abs(wheel.sum) < 80) return;
  if (wheel.sum > 0) go(wheel.next, 1); else go(wheel.back, -1);
  wheel.next = wheel.back = null;
}, { passive: true });
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'link') return;
  e.preventDefault();
  const text = e.target.elements.code.value.trim();
  const link = readLink(text);
  if (!link?.key) {
    $('#problem').textContent = link ? 'Use Copy script on this device first, or paste a link code from the device where you set up the sheet.' : 'That is not a web app URL (it ends in /exec) or a link code.';
    return;
  }
  updateSettings({ link });
  render();
  await sync();
  toast(syncState.error ? 'Linked, but the first backup failed. See the message above.' : 'Sheet linked and backed up.');
});
addEventListener('hashchange', () => render().then(() => $('#page').focus({ preventScroll: true })));
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
render().then(sync);
// Android keeps the app alive for days, so a new version cannot wait for it to close. It takes over on Home, where nothing is being typed.
if (import.meta.env.PROD && navigator.serviceWorker) {
  const worker = navigator.serviceWorker;
  let stale = false;
  const renew = (reg) => {
    if (!['', '#home'].includes(location.hash) || $('dialog[open]') || draft || $('#intro')) return;
    if (stale) location.reload(); else if (worker.controller) reg.waiting?.postMessage('take over');
  };
  worker.register('./sw.js').then((reg) => {
    if (worker.controller) worker.addEventListener('controllerchange', () => { stale = true; renew(reg); });
    reg.addEventListener('updatefound', () => { const next = reg.installing; next.addEventListener('statechange', () => next.state === 'installed' && renew(reg)); });
    addEventListener('hashchange', () => renew(reg));
    addEventListener('opened', () => renew(reg));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { renew(reg); reg.update().catch(() => {}); } });
    renew(reg);
  }).catch(console.error);
}
