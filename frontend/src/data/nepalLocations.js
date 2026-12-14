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

export function getDistrictsByProvince(provinceName) {
  const found = NEPAL_PROVINCES.find(
    (p) => p.name.toLowerCase() === provinceName.toLowerCase() || p.nameNe === provinceName
  );
  return found ? found.districts : [];
}

export function getLocalLevelsByDistrict(provinceName, districtName) {
  const districts = getDistrictsByProvince(provinceName);
  const dist = districts.find(
    (d) => d.name.toLowerCase() === districtName.toLowerCase() || d.nameNe === districtName
  );
  return dist ? dist.localLevels : [];
}

export function getDistrictCoordinates(districtName) {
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

export const SAFE_MEETING_HUBS = {
  Kathmandu: ['Kathmandu Metropolitan Ward Office', 'Durbar Marg Police Tourist Desk', 'Ratnapark / Bhrikutimandap Gate', 'Naxal Police Beat'],
  Lalitpur: ['Jawalakhel Police Station Front Desk', 'Pulchowk Labim Mall Courtyard', 'Patan Durbar Square Tourist Help Desk'],
  Bhaktapur: ['Bhaktapur Durbar Square Tourist Police', 'Suryabinayak Chowk Police Post'],
  Kaski: ['Lakeside Tourist Police Office, Pokhara', 'Chipledhunga Police Beat', 'Pokhara Metropolitan Office'],
  Morang: ['Biratnagar Traffic Chowk Police Desk', 'Biratnagar Metropolitan Office'],
  Sunsari: ['Itahari Chowk Police Help Desk', 'Dharan Bhanu Chowk Police Post'],
  Chitwan: ['Narayangadh Pulchowk Police Beat', 'Bharatpur Metropolitan Office'],
  Rupandehi: ['Butwal Traffic Chowk Police Help Desk', 'Bhairahawa Buddha Chowk Police Post'],
  Banke: ['Nepalgunj Dhamboji Chowk Police Post'],
  Kailali: ['Dhangadhi Campus Road Police Beat'],
  Panchthar: ['Phidim Bazaar Police Post / Bus Park Help Desk'],
};
