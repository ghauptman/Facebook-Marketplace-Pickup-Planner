async function lookupPickupLocation(place) {
  const clean = place.trim().replace(/,\s*(?:USA|United States)$/i,'');
  const zipOnly = clean.match(/^(\d{5})(?:-\d{4})?$/);
  const town = clean.split(',').length === 2 && !/^\d/.test(clean) ? parseArea(clean) : null;
  if (town || zipOnly) {
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    const name = town ? `${town.area}, ${town.state}` : zipOnly[1];
    url.search = new URLSearchParams({name,countryCode:'US',count:'20',language:'en'});
    const {results = []} = await fetchLocation(url);
    const normalize = value => (value || '').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
    const matches = town ? results.filter(result =>
      normalize(result.name) === normalize(town.area) &&
      normalize(result.admin1) === normalize(town.state)) : results;
    const points = uniquePoints(matches.map(result => [result.latitude,result.longitude]));
    return points.length === 1 ? points[0] : null;
  }

  if (!/^\d+[a-z]?(?:-\d+)?\s+.*[a-z]/i.test(clean)) return null;
  const url = new URL('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress');
  url.search = new URLSearchParams({address:clean,benchmark:'Public_AR_Current',format:'json'});
  const {result} = await fetchLocation(url);
  const points = uniquePoints((result?.addressMatches || []).map(match =>
    [match.coordinates?.y,match.coordinates?.x]));
  return points.length === 1 ? points[0] : null;
}

function uniquePoints(points) {
  return [...new Map(points.filter(([lat,lon]) =>
    Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
  ).map(point => [point.join(','),point])).values()];
}

async function fetchLocation(url) {
  const response = await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw new Error('Location lookup failed');
  return response.json();
}
