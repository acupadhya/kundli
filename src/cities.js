const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const countries = new Intl.DisplayNames(['en'], { type: 'region' });

let loading;
export function loadCities() {
  loading ??= fetch('./cities.tsv').then(async (r) => {
    if (!r.ok) throw new Error('The city list did not load.');
    const [first, ...lines] = (await r.text()).split('\n');
    const states = JSON.parse(first);
    return lines.map((line) => {
      const [name, state, country, lat, lon] = line.split('\t');
      return { name, state: states[`${country}.${state}`], country, lat: +lat, lon: +lon, find: plain(name) };
    });
  });
  loading.catch(() => { loading = undefined; });
  return loading;
}

// Names that begin with the text: exact names first, then by population, which is the order of the list.
export async function findCities(text, limit = 10) {
  const wanted = plain(text.split(',')[0].trim());
  if (wanted.length < 2) return [];
  const exact = [];
  const longer = [];
  for (const c of await loadCities()) if (c.find.startsWith(wanted)) (c.find === wanted ? exact : longer).push(c);
  return [...exact, ...longer].slice(0, limit).map((c) => ({ ...c, label: [c.name, c.state, countries.of(c.country)].filter(Boolean).join(', ') }));
}
