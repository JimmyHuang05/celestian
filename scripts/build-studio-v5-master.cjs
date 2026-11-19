const fs = require('fs');
const path = require('path');

// 1. Read authoritative sources
const settlementsSource = JSON.parse(fs.readFileSync('d:/Projects/celestian/github/public/mapplus/political-study-v2/settlements-source.json', 'utf8'));
const projectPlacements = JSON.parse(fs.readFileSync('d:/Projects/celestian/output/map-placement-backups/project-placements.json', 'utf8'));
const countriesMeta = JSON.parse(fs.readFileSync('d:/Projects/celestian/github/public/mapplus/political-study-v2/countries.json', 'utf8'));
const territoriesSvg = fs.readFileSync('d:/Projects/celestian/github/public/mapplus/political-study-v2/territories.svg', 'utf8');

// Read city scenes (风物)
const cityScenesRaw = fs.readFileSync('d:/Projects/celestian/github/src/map-ui/city-scenes.js', 'utf8');
const cityScenes = eval('(' + cityScenesRaw.replace('export const cityScenes = ', '').replace(/;\s*$/, '') + ')');

// 2. Build Countries list from territories.svg & countries.json
const metaMap = new Map(countriesMeta.data.map(c => [c.region_id, c]));
const pathRegex = /<path\s+data-region-id="([^"]+)"\s+fill="([^"]+)"\s+fill-rule="([^"]+)"\s+d="([^"]+)"(?:><title>([^<]+)<\/title>)?/g;
let m;
const countries = [];
let countryIndex = 1;
while ((m = pathRegex.exec(territoriesSvg)) !== null) {
  const id = m[1];
  const fill = m[2];
  const d = m[4];
  const title = m[5] || metaMap.get(id)?.title || id;
  const meta = metaMap.get(id);

  countries.push({
    id: countryIndex++,
    regionId: id,
    name: title,
    color: fill || meta?.politicalColor || '#a65e55',
    opacity: 0.28,
    strokeWidth: 1.5,
    path: d,
    description: meta?.description || ''
  });
}
console.log(`Extracted ${countries.length} authoritative countries from territories.svg.`);

// 3. Build POIs (111 Cities + Wonders) from settlements-source.json
// settlements-source has [lat, lng] on [[-1024, 0], [0, 2048]]
// In Studio coords:
// lng = x * (10800 / 2048) = x * 5.2734375
// lat = (1024 - (-y)) / 1024 * 5400 = (1 + y/1024) * 5400
const pois = settlementsSource.map(s => {
  const [sy, sx] = s.position; // sy is negative (-1024..0), sx is positive (0..2048)
  const lng = Math.round((sx * (10800 / 2048)) * 10) / 10;
  const lat = Math.round(((1024 + sy) / 1024 * 5400) * 10) / 10;

  return {
    id: s.id,
    name: s.title,
    foreign_title: s.foreign_title || s.foreignTitle || '',
    country: s.affiliation || '未知归属',
    type: s.type || (s.title.includes('港') ? '主要港口' : s.title.includes('要塞') || s.title.includes('关') ? '军事要塞' : '城邦据点'),
    description: s.description || '',
    lat,
    lng,
    isWonder: false,
    scenes: (cityScenes[s.id] || []).map(sc => ({ ...sc }))
  };
});
console.log(`Converted ${pois.length} cities to Studio 10800x5400 coordinates.`);

// 4. Build Text Markers (27 authoritative water bodies)
// From project-placements.json['celestian-text-placement-v1']
const textPlacements = projectPlacements['celestian-text-placement-v1'] || {};
const textMarkers = [];

for (const [id, item] of Object.entries(textPlacements)) {
  if (!item.position) continue;
  const [ty, tx] = item.position; // ty is negative (-1024..0), tx is positive (0..2048)
  const lng = Math.round((tx * (10800 / 2048)) * 10) / 10;
  const lat = Math.round(((1024 + ty) / 1024 * 5400) * 10) / 10;

  let curve = item.curve;
  // If this is Rolac Sea (place-label-00795), give it explicit generous spread: 1.45
  if (id === 'place-label-00795' || (item.title && item.title.includes('罗拉克'))) {
    curve = {
      enabled: true,
      curvature: 12,
      spread: 1.45
    };
  }

  textMarkers.push({
    id: id,
    text: item.title,
    foreign: item.foreignTitle || item.foreign_title || '',
    kind: 'geography',
    lat,
    lng,
    size: item.size || 28,
    angle: Number.isFinite(item.rotation) ? item.rotation : 0,
    curve: curve,
    color: '#5c4827'
  });
}
console.log(`Converted ${textMarkers.length} text markers to Studio 10800x5400 coordinates.`);

// 5. Assemble master payload
const masterData = {
  version: 5,
  updatedAt: new Date().toISOString(),
  basemap: '/mapplus/natural-ridge-v2/parchment-hydrology.webp?v=4',
  coordinateSystem: '10800x5400-equirectangular-2:1',
  cities: pois.filter(p => !p.isWonder),
  landmarks: pois.filter(p => p.isWonder),
  pois: pois,
  textMarkers: textMarkers,
  countries: countries
};

// Write to public/studio/data/map-data-latest.json
fs.writeFileSync('d:/Projects/celestian/github/public/studio/data/map-data-latest.json', JSON.stringify(masterData, null, 2), 'utf8');
console.log('Saved public/studio/data/map-data-latest.json successfully.');

// Also sync project-placements.json and public/mapplus/placements.json for Rolac Sea spread
if (projectPlacements['celestian-text-placement-v1']['place-label-00795']) {
  projectPlacements['celestian-text-placement-v1']['place-label-00795'].curve = {
    enabled: true,
    curvature: 12,
    spread: 1.45
  };
  fs.writeFileSync('d:/Projects/celestian/output/map-placement-backups/project-placements.json', JSON.stringify(projectPlacements, null, 2), 'utf8');
  console.log('Updated place-label-00795 spread in project-placements.json.');
}

const mapplusPlacementsPath = 'd:/Projects/celestian/github/public/mapplus/placements.json';
if (fs.existsSync(mapplusPlacementsPath)) {
  const mp = JSON.parse(fs.readFileSync(mapplusPlacementsPath, 'utf8'));
  if (mp['celestian-text-placement-v1'] && mp['celestian-text-placement-v1']['place-label-00795']) {
    mp['celestian-text-placement-v1']['place-label-00795'].curve = {
      enabled: true,
      curvature: 12,
      spread: 1.45
    };
    fs.writeFileSync(mapplusPlacementsPath, JSON.stringify(mp, null, 2), 'utf8');
    console.log('Updated place-label-00795 spread in public/mapplus/placements.json.');
  }
}
