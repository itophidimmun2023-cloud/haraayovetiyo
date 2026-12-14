import { PROVINCES_1_TO_3 } from './nepalProvinces1to3.js';
import { PROVINCES_4_TO_7 } from './nepalProvinces4to7.js';

export const NEPAL_PROVINCES = [...PROVINCES_1_TO_3, ...PROVINCES_4_TO_7];

export const ALL_NEPAL_LOCATIONS = NEPAL_PROVINCES.flatMap((prov) =>
  prov.districts.flatMap((dist) =>
    dist.localLevels.map((ll) => ({
      label: `${ll.name} (${ll.type}), ${dist.name}, ${prov.name}`,
      labelNe: `${ll.nameNe}, ${dist.nameNe}, ${prov.nameNe}`,
      province: prov.name,
      provinceNe: prov.nameNe,
      district: dist.name,
      districtNe: dist.nameNe,
      localLevel: `${ll.name} ${ll.type}`,
      localLevelNe: ll.nameNe,
      type: ll.type,
      wards: ll.wards,
      lat: dist.lat,
      lng: dist.lng,
    }))
  )
);

export function getDistrictCoordinates(districtName) {
  if (!districtName) return null;
  for (const prov of NEPAL_PROVINCES) {
    const dist = prov.districts.find(
      (d) => d.name.toLowerCase() === districtName.toLowerCase() || d.nameNe === districtName
    );
    if (dist) return { lat: dist.lat, lng: dist.lng };
  }
  return null;
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
