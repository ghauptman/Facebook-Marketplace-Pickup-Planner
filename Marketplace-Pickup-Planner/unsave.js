async function unsaveMarketplaceListing(item, onProgress) {
  const facebookOrigin = 'https://www.facebook.com/*';
  const manifest = chrome.runtime.getManifest();
  if (!manifest.optional_host_permissions?.includes(facebookOrigin)) {
    return 'The loaded extension is missing Facebook access. Extract the updated ZIP into the existing extension folder, reload it at chrome://extensions, and reopen the planner.';
  }
  const permitted = await chrome.permissions.request({origins:[facebookOrigin]});
  if (!permitted) return 'Allow Facebook access in Chrome to unsave this listing.';
  const tab = await chrome.tabs.create({url:item.url,active:false});
  try {
    for (let attempt = 0; attempt < 40; attempt++) {
      const current = await chrome.tabs.get(tab.id);
      if (current.status === 'complete') break;
      await new Promise(resolve => setTimeout(resolve,250));
    }
    onProgress('Checking the listing’s save status on Facebook…');
    const [{result}] = await chrome.scripting.executeScript({
      target:{tabId:tab.id},
      func:unsaveOnItemPage,
      args:[item.id]
    });
    if (result === 'unsaved' || result === 'already-unsaved') {
      await chrome.tabs.remove(tab.id).catch(() => {});
      return '';
    }
  } catch {
    // Leave the listing open for manual completion if Facebook changed the page.
  }
  await chrome.tabs.update(tab.id,{active:true}).catch(() => {});
  return 'Could not verify the Facebook change. Check the listing in the Facebook tab, unsave it if needed, then click Remove again here.';
}

async function unsaveOnItemPage(id) {
  const expectedPath = '/marketplace/item/' + id;
  const onListing = () => location.hostname === 'www.facebook.com' &&
    location.pathname.replace(/\/$/,'') === expectedPath;
  const delay = () => new Promise(resolve => setTimeout(resolve,250));
  const controlState = button => {
    const text = (button.getAttribute('aria-label') || button.innerText || '').trim().toLowerCase();
    const pressed = button.getAttribute('aria-pressed');
    if (['unsave','unsave item','remove from saved','remove from saved items','unsave listing'].includes(text)) return 'saved';
    if (['save','save item','save listing'].includes(text)) return pressed === 'true' ? 'saved' : 'unsaved';
    if (text === 'saved' && pressed === 'true') return 'saved';
    return '';
  };
  function controls() {
    const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
    const main = dialog || document.querySelector('main,[role="main"]');
    if (!main) return [];
    return [...main.querySelectorAll('button,[role="button"]')].filter(button =>
      button.getClientRects().length && !button.disabled &&
      button.getAttribute('aria-disabled') !== 'true' &&
      !button.closest('a[href*="/marketplace/item/"]') &&
      controlState(button)
    );
  }

  for (let attempt = 0; attempt < 24 && onListing(); attempt++) {
    const choices = controls();
    if (choices.length === 1) {
      const [button] = choices;
      if (controlState(button) === 'unsaved') return 'already-unsaved';
      const container = button.parentElement;
      button.click();
      for (let check = 0; check < 24 && onListing(); check++) {
        await delay();
        const current = controls();
        if (onListing() && current.length === 1 && controlState(current[0]) === 'unsaved' &&
            (current[0] === button || current[0].parentElement === container)) return 'unsaved';
      }
      return 'unverified';
    }
    await delay();
  }
  return 'unverified';
}
