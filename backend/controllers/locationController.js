import { ALL_NEPAL_LOCATIONS, NEPAL_PROVINCES } from '../data/nepalLocations.js';
import { sanitizeString } from '../utils/sanitize.js';

export function getProvinces(_req, res) {
  res.json(
    NEPAL_PROVINCES.map((p) => ({
      id: p.id,
      name: p.name,
      nameNe: p.nameNe,
      capital: p.capital,
      districtCount: p.districts.length,
    }))
  );
}

export function searchLocations(req, res) {
  const q = sanitizeString(req.query.q, 80).toLowerCase();
  if (!q) {
    res.json(ALL_NEPAL_LOCATIONS.slice(0, 25));
    return;
  }
  const matches = ALL_NEPAL_LOCATIONS.filter(
    (loc) =>
      loc.label.toLowerCase().includes(q) ||
      loc.labelNe.includes(q) ||
      loc.district.toLowerCase().includes(q)
  ).slice(0, 25);
  res.json(matches);
}
