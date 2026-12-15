importScripts('areas.js');

chrome.action.onClicked.addListener(async tab => {
  let message = 'Open your Marketplace Saved tab, then click the extension again to import listings.';
  if (/^https:\/\/(?:www\.|m\.)?facebook\.com\/marketplace\/(?:you\/saved|saved)(?:[/?#]|$)/i.test(tab.url || '')) {
    try {
      const [{result}] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:scanSaved,args:[[...states].flat().map(value => value.toLowerCase())]});
      const {listings = {}} = await chrome.storage.local.get('listings');
      const syncedListings = result.incomplete ? {...listings} : {};
      for (const listing of result.items) {
        const previous = listings[listing.id];
        syncedListings[listing.id] = {...previous, ...listing, title:previous?.title || listing.title, place:previous?.place || listing.place, thumbnailUrl:listing.thumbnailUrl || previous?.thumbnailUrl || ''};
      }
      await chrome.storage.local.set({listings:syncedListings});
      const count = result.items.length;
      if (result.incomplete) {
        message = `Found ${count} listings. ${result.incomplete} Previously imported listings were kept. Load any remaining items and scan again.`;
      } else {
        const removed = Object.keys(listings).length -
          result.items.filter(item => Object.hasOwn(listings,item.id)).length;
        message = `Synced ${count} saved listings. Removed ${removed} old planner entries.`;
      }
    } catch (error) {
      message = 'Scan failed: ' + error.message;
    }
  }
  await chrome.tabs.create({url:chrome.runtime.getURL('planner.html#' + encodeURIComponent(message))});
});

async function scanSaved(stateNames) {
  const startingPath = location.pathname;
  const selector = 'a[href*="/marketplace/item/"]';
  const locationLine = value => {
    const match = value.match(/^([\p{L}][\p{L}\d\s.'’–-]*),\s*([a-z. ]+?)(?:\s+\d{5}(?:-\d{4})?)?$/iu);
    return match && stateNames.includes(match[2].replace(/\./g,'').trim().toLowerCase());
  };
  const textLines = node => (node.innerText || '').split('\n').map(line => line.trim()).filter(Boolean);
  const statusLabels = new Map([
    ['active', 'Active'], ['available', 'Active'], ['in stock', 'Active'],
    ['pending', 'Pending'], ['sold', 'Sold']
  ]);
  const readStatus = lines => {
    const matches = new Set(lines.map(line => statusLabels.get(line.toLowerCase())).filter(Boolean));
    return matches.size === 1 ? [...matches][0] : '';
  };
  const readThumbnail = node => {
    for (const image of node.querySelectorAll('img')) {
      const source = image.currentSrc || image.src;
      if (/^https:\/\/(?:[a-z0-9-]+\.)*(?:fbcdn\.net|fbsbx\.com|facebook\.com)\//i.test(source)) return source;
    }
    return '';
  };
  const items = new Map();
  const root = document.scrollingElement;
  let scroller = root;
  const findScroller = anchor => {
    for (let node = anchor?.parentElement; node && node !== root; node = node.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight + 20) return node;
    }
    return root;
  };
  scroller = findScroller(document.querySelector(selector));
  scroller.scrollTop = 0;
  await new Promise(resolve => setTimeout(resolve, 500));
  let stable = 0;
  const started = Date.now();
  while (Date.now() - started < 45000 && stable < 5) {
    const before = items.size;
    const anchors = [...document.querySelectorAll(selector)];
    for (const anchor of anchors) {
      const id = new URL(anchor.href, location.href).pathname.match(/^\/marketplace\/item\/(\d+)\/?$/)?.[1];
      if (!id) continue;
      const lines = textLines(anchor);
      let place = lines.find(locationLine) || '';
      let availability = readStatus(lines);
      let thumbnailUrl = readThumbnail(anchor);
      for (let card = anchor.parentElement, depth = 0; (!place || !availability || !thumbnailUrl) && card && card !== root && depth < 4; card = card.parentElement, depth++) {
        const links = [...card.querySelectorAll(selector)];
        if (links.some(link => new URL(link.href,location.href).pathname.replace(/\/$/,'') !== '/marketplace/item/' + id)) break;
        const cardLines = textLines(card);
        const nearbyLocations = new Set(cardLines.filter(locationLine));
        if (nearbyLocations.size > 1) break;
        place ||= [...nearbyLocations][0] || '';
        availability ||= readStatus(cardLines);
        thumbnailUrl ||= readThumbnail(card);
      }
      const title = lines.find(line => line !== place && !statusLabels.has(line.toLowerCase()) && !/^(?:\$|US\$|free$)/i.test(line));
      const previous = items.get(id);
      items.set(id, {id,title:previous?.title || title || '',place:previous?.place || place,availability:availability || previous?.availability || '',thumbnailUrl:previous?.thumbnailUrl || thumbnailUrl,url:'https://www.facebook.com/marketplace/item/' + id + '/'});
    }
    if (anchors.length) scroller = findScroller(anchors[0]);
    const top = scroller.scrollTop;
    scroller.scrollTop += Math.max(300, Math.floor(scroller.clientHeight * 0.8));
    stable = scroller.scrollTop === top && items.size === before ? stable + 1 : 0;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (location.pathname !== startingPath) throw new Error('The Saved page changed during the scan.');
  const main = document.querySelector('main,[role="main"]') || document.body;
  const loadMore = [...main.querySelectorAll('button,[role="button"],a')].some(control =>
    control.getClientRects().length &&
    /^(?:load more|show more|see more|view more)(?: (?:saved )?(?:items|listings))?$/i.test(
      (control.getAttribute('aria-label') || control.innerText || '').trim()
    )
  );
  const empty = /^(?:you (?:have no|haven['’]t saved any) saved (?:items|listings)|you haven['’]t saved (?:any (?:items|listings)|anything)(?: yet)?|no saved (?:items|listings)(?: yet)?)\.?$/im.test(main.innerText || '');
  let incomplete = '';
  if (stable < 5) incomplete = 'The scan reached its time limit.';
  else if (loadMore) incomplete = 'Facebook has a button to show more items.';
  else if (!items.size && !empty) incomplete = 'The scanner could not confirm that the Saved page is empty.';
  return {items:[...items.values()],incomplete};
}
