const byId = id => document.getElementById(id);
const selected = new Set();
const maxPickups = 5;
const removing = new Set();
let listings = {};
let comparisonRequest = 0;
let saveQueue = Promise.resolve();
const status = byId('status');
status.textContent = decodeURIComponent(location.hash.slice(1));

function element(tag, content) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  return node;
}

function link(label, url) {
  const node = element('a', label);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener';
  return node;
}

function directions(stops) {
  const url = new URL('https://www.google.com/maps/dir/');
  url.search = new URLSearchParams({api:'1',travelmode:'driving',origin:stops[0],destination:stops.at(-1)});
  if (stops.length > 2) url.searchParams.set('waypoints', stops.slice(1, -1).join('|'));
  return url.href;
}

function label(item) {
  return item.title || 'Listing ' + item.id;
}

function save(update) {
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    const result = await chrome.storage.local.get('listings');
    const latest = result.listings || {};
    update(latest);
    await chrome.storage.local.set({listings:latest});
  });
  saveQueue.catch(error => { status.textContent = 'Could not save: ' + error.message; });
  return saveQueue;
}

function refreshRoute() {
  const count = selected.size;
  byId('route').disabled = count < (byId('start').value.trim() ? 1 : 2) || count > maxPickups;
}

function selectedListings() {
  return groupListings(Object.values(listings))
    .flatMap(([,areas]) => areas.flatMap(area => area.items))
    .filter(item => selected.has(item.id));
}

function refreshComparison() {
  comparisonRequest++;
  const items = selectedListings();
  const list = byId('comparison-list');
  list.replaceChildren(...items.map(item => element('li', `${label(item)} · ${item.place}`)));
  list.hidden = items.length === 0;
  byId('comparison-count').textContent = `${items.length} of ${maxPickups} listings selected`;
  byId('compare').disabled = items.length < 2 || items.length > maxPickups;
  byId('comparison-results').replaceChildren();
}

function straightLineMiles([lat1, lon1], [lat2, lon2]) {
  const radians = degrees => degrees * Math.PI / 180;
  const h = Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) *
    Math.sin(radians(lon2 - lon1) / 2) ** 2;
  return 3958.76 * 2 * Math.asin(Math.sqrt(Math.min(h, 1)));
}

byId('compare').onclick = async () => {
  const items = selectedListings();
  if (items.length < 2 || items.length > maxPickups) return;
  const request = ++comparisonRequest;
  const results = byId('comparison-results');
  const compare = byId('compare');
  compare.disabled = true;
  results.replaceChildren(element('p','Looking up pickup locations…'));
  const lookups = new Map();
  for (const {place} of items) {
    if (!lookups.has(place)) lookups.set(place,lookupPickupLocation(place));
  }
  const found = await Promise.allSettled(items.map(item => lookups.get(item.place)));
  if (request !== comparisonRequest) return;
  compare.disabled = false;
  const points = found.map(entry => entry.status === 'fulfilled' ? entry.value : null);
  const missing = items.filter((_,i) => !points[i]).map(label);
  const table = element('table');
  const header = table.createTHead().insertRow();
  for (const text of ['Listings','Straight-line distance']) {
    const cell = element('th',text);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [i, first] of items.entries()) {
    for (let j = i + 1; j < items.length; j++) {
      const second = items[j];
      const row = body.insertRow();
      row.insertCell().textContent = `${label(first)} ↔ ${label(second)}`;
      row.insertCell().textContent = points[i] && points[j]
        ? `${straightLineMiles(points[i], points[j]).toFixed(1)} mi`
        : 'Location unavailable';
    }
  }
  results.replaceChildren(table);
  if (missing.length) {
    const failed = found.some(entry => entry.status === 'rejected');
    const message = failed
      ? 'Some location lookups failed. Check your connection and try again.'
      : 'Add a full U.S. address or an unambiguous town and state to these listings.';
    results.prepend(element('p',`${message} Missing: ${missing.join(', ')}.`));
  }
};

function render() {
  byId('items').replaceChildren();
  const available = [];
  const sold = [];
  for (const item of Object.values(listings)) {
    if (item.availability === 'Sold') sold.push(item);
    else available.push(item);
  }
  const groups = groupListings(available);
  const count = available.length;
  const unplaced = groups.find(([state]) => state === 'Location unknown')?.[1][0].items.length || 0;
  byId('group-summary').textContent = count
    ? `${count} ${count === 1 ? 'listing' : 'listings'} · ${count - unplaced} grouped · ${unplaced} need a location`
    : sold.length
      ? 'All imported listings are sold.'
      : 'Scan your Marketplace Saved page to see your listings here.';
  for (const [state,areas] of groups) {
    const stateBlock = element('div');
    stateBlock.className = 'state';
    stateBlock.append(element('h3',state));
    for (const {name,items} of areas) {
      const heading = element('h4',name + ' ');
      heading.className = 'area-title';
      const count = element('span',`(${items.length})`);
      count.className = 'group-count';
      heading.append(count);
      stateBlock.append(heading);
      for (const item of items) stateBlock.append(renderListing(item));
    }
    byId('items').append(stateBlock);
  }
  byId('sold-items').replaceChildren(...sold.map(renderListing));
  byId('sold-section').hidden = sold.length === 0;
  refreshRoute();
  refreshComparison();
}

function field(caption, input) {
  const container = element('label',caption);
  container.className = 'field';
  container.append(input);
  return container;
}

function renderListing(item) {
  const row = element('div');
  row.className = 'row';
  const check = element('input');
  check.type = 'checkbox';
  check.setAttribute('aria-label', 'Include ' + label(item));
  check.checked = selected.has(item.id);
  check.disabled = !item.place.trim();
  check.onchange = () => {
    if (check.checked && selected.size >= maxPickups) {
      check.checked = false;
      status.textContent = 'You can select up to five listings. Uncheck one before adding another.';
      return;
    }
    if (check.checked) selected.add(item.id);
    else selected.delete(item.id);
    refreshRoute();
    refreshComparison();
  };
  const title = element('input');
  title.type = 'text';
  title.placeholder = label(item);
  title.value = item.title;
  title.setAttribute('aria-label','Listing title');
  const place = element('input');
  place.type = 'text';
  place.placeholder = 'Town, address, or coordinates';
  place.setAttribute('aria-label','Pickup location');
  place.value = item.place;
  const maps = link('Map', 'https://www.google.com/maps/');
  function updateLocation() {
    maps.href = item.place ? 'https://www.google.com/maps/search/?' +
      new URLSearchParams({api:'1',query:item.place}) : 'https://www.google.com/maps/';
    check.disabled = !item.place;
    if (!item.place) {
      check.checked = false;
      selected.delete(item.id);
    }
    refreshRoute();
  }
  title.oninput = () => {
    const value = title.value.trim();
    item.title = value;
    save(latest => { if (latest[item.id]) latest[item.id].title = value; });
    if (selected.has(item.id)) refreshComparison();
  };
  place.oninput = () => {
    const value = place.value.trim();
    const area = item.area || (parseArea(item.place) ? item.place : '');
    item.area = area;
    item.place = value;
    save(latest => {
      if (latest[item.id]) Object.assign(latest[item.id],{area,place:value});
    });
    updateLocation();
    refreshComparison();
  };
  place.onchange = () => {
    if (!parseArea(item.place) || item.area === item.place) return;
    const area = item.place;
    item.area = area;
    save(latest => { if (latest[item.id]) latest[item.id].area = area; });
    setTimeout(render, 0);
  };
  const remove = element('button',removing.has(item.id) ? 'Removing…' : 'Remove');
  remove.disabled = removing.has(item.id);
  remove.title = 'Unsave on Facebook and remove from the planner';
  remove.onclick = async () => {
    if (removing.has(item.id) || !confirm(`Unsave “${label(item)}” on Facebook Marketplace and remove it from this planner?`)) return;
    removing.add(item.id);
    remove.disabled = true;
    remove.textContent = 'Removing…';
    const report = message => { status.textContent = message; };
    report('Opening the listing on Facebook…');
    try {
      const problem = await unsaveMarketplaceListing(item,report);
      if (problem) {
        report(problem);
        return;
      }
      await save(latest => { delete latest[item.id]; });
      delete listings[item.id];
      selected.delete(item.id);
      report(`“${label(item)}” was removed from Facebook Saved and the planner.`);
    } catch (error) {
      report('Could not finish removing the listing: ' + error.message);
    } finally {
      removing.delete(item.id);
      render();
    }
  };
  updateLocation();
  row.append(check);
  const thumbnail = element('span','No photo');
  thumbnail.className = 'thumbnail';
  if (item.thumbnailUrl) {
    const photo = element('img');
    photo.alt = 'Listing photo';
    photo.loading = 'lazy';
    photo.referrerPolicy = 'no-referrer';
    photo.onerror = () => { thumbnail.textContent = 'No photo'; };
    photo.src = item.thumbnailUrl;
    thumbnail.replaceChildren(photo);
  }
  row.append(thumbnail,link('Listing',item.url),field('Title',title),field('Pickup location',place));
  if (item.availability === 'Sold') row.append(element('span','Status: Sold'));
  row.append(maps,remove);
  return row;
}

byId('route').onclick = () => {
  const origin = byId('start').value.trim();
  const stops = selectedListings().map(item => item.place);
  if (origin) stops.unshift(origin);
  if (stops.length >= 2) window.open(directions(stops),'_blank','noopener');
};
byId('start').oninput = refreshRoute;

chrome.storage.local.get('listings').then(result => {
  listings = result.listings || {};
  render();
}).catch(error => { status.textContent = 'Could not load listings: ' + error.message; });
