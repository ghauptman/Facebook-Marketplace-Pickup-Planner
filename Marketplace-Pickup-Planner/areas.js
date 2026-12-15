const states = new Map([
  ['AL','Alabama'], ['AK','Alaska'], ['AZ','Arizona'], ['AR','Arkansas'],
  ['CA','California'], ['CO','Colorado'], ['CT','Connecticut'], ['DE','Delaware'],
  ['DC','District of Columbia'], ['FL','Florida'], ['GA','Georgia'], ['HI','Hawaii'],
  ['ID','Idaho'], ['IL','Illinois'], ['IN','Indiana'], ['IA','Iowa'], ['KS','Kansas'],
  ['KY','Kentucky'], ['LA','Louisiana'], ['ME','Maine'], ['MD','Maryland'],
  ['MA','Massachusetts'], ['MI','Michigan'], ['MN','Minnesota'], ['MS','Mississippi'],
  ['MO','Missouri'], ['MT','Montana'], ['NE','Nebraska'], ['NV','Nevada'],
  ['NH','New Hampshire'], ['NJ','New Jersey'], ['NM','New Mexico'], ['NY','New York'],
  ['NC','North Carolina'], ['ND','North Dakota'], ['OH','Ohio'], ['OK','Oklahoma'],
  ['OR','Oregon'], ['PA','Pennsylvania'], ['RI','Rhode Island'], ['SC','South Carolina'],
  ['SD','South Dakota'], ['TN','Tennessee'], ['TX','Texas'], ['UT','Utah'],
  ['VT','Vermont'], ['VA','Virginia'], ['WA','Washington'], ['WV','West Virginia'],
  ['WI','Wisconsin'], ['WY','Wyoming']
]);

function parseArea(value, stateEntries = [...states]) {
  const match = value.trim().match(/^(.+),\s*([a-z. ]+?)(?:\s+\d{5}(?:-\d{4})?)?$/i);
  if (!match) return null;
  const suffix = match[2].replace(/\./g,'').trim().toLowerCase();
  const state = stateEntries.find(([code, name]) => [code.toLowerCase(),name.toLowerCase()].includes(suffix));
  const area = match[1].split(',').at(-1).trim().replace(/\s+/g,' ');
  return state && area ? {state:state[1],area} : null;
}

function groupListings(listings) {
  const groups = new Map();
  for (const item of listings) {
    const location = parseArea(item.area || item.place || '');
    const state = location?.state || 'Location unknown';
    const area = location?.area || 'Needs town or area and state';
    if (!groups.has(state)) groups.set(state,new Map());
    const areas = groups.get(state);
    const key = area.toLowerCase();
    if (!areas.has(key)) areas.set(key,{name:area,items:[]});
    areas.get(key).items.push(item);
  }
  return [...groups].sort(([a],[b]) => {
    if (a === 'Location unknown') return 1;
    if (b === 'Location unknown') return -1;
    return a.localeCompare(b);
  }).map(([state,areas]) => [state,[...areas.values()].sort((a,b) => a.name.localeCompare(b.name))]);
}
