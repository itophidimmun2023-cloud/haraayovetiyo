import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, Search } from 'lucide-react';
import {
  ALL_NEPAL_LOCATIONS,
  NEPAL_PROVINCES,
  getDistrictCoordinates,
  getDistrictsByProvince,
  getLocalLevelsByDistrict,
} from '../data/nepalLocations.js';
import { NepalMapView } from './NepalMapView.jsx';

export const NepalLocationSelector = ({ value, onChange, showMapPicker = true }) => {
  const { t, i18n } = useTranslation();
  const [autoQuery, setAutoQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);

  const districts = useMemo(() => getDistrictsByProvince(value.province), [value.province]);
  const localLevels = useMemo(
    () => getLocalLevelsByDistrict(value.province, value.district),
    [value.province, value.district]
  );

  const selectedLocalMeta = useMemo(
    () => localLevels.find((l) => `${l.name} ${l.type}` === value.localLevel || l.name === value.localLevel),
    [localLevels, value.localLevel]
  );

  const wardNumbers = useMemo(() => {
    const maxW = selectedLocalMeta?.wards || 33;
    return Array.from({ length: maxW }, (_, i) => String(i + 1));
  }, [selectedLocalMeta]);

  const autocompleteHits = useMemo(() => {
    const q = autoQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return ALL_NEPAL_LOCATIONS.filter(
      (loc) =>
        loc.label.toLowerCase().includes(q) ||
        loc.labelNe.includes(q) ||
        loc.district.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [autoQuery]);

  return (
    <div className="space-y-4">
      {/* Autocomplete across all 753 local levels */}
      <div className="relative">
        <label className="block text-xs font-medium text-slate-600 mb-1.5">
          {i18n.language === 'ne'
            ? 'नेपालको ७५३ स्थानीय तहबाट छिटो खोज्नुहोस्'
            : 'Quick Autocomplete (7 Provinces · 77 Districts · 753 Local Levels)'}
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={autoQuery}
            onFocus={() => setShowDropdown(true)}
            onBlur={() => window.setTimeout(() => setShowDropdown(false), 150)}
            onChange={(e) => {
              setAutoQuery(e.target.value);
              setShowDropdown(true);
            }}
            placeholder={
              i18n.language === 'ne'
                ? 'उदाहरण: फिदिम, पोखरा, काठमाडौं...'
                : 'Type municipality or district e.g. Phidim, Pokhara, Kathmandu...'
            }
            className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30 focus:border-[#2457C5]"
          />
        </div>
        {showDropdown && autocompleteHits.length > 0 && (
          <div className="absolute z-30 mt-1 w-full bg-white rounded-xl border border-slate-200 shadow-lg max-h-60 overflow-y-auto">
            {autocompleteHits.map((hit, idx) => (
              <button
                key={`${hit.district}-${hit.localLevel}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange({
                    ...value,
                    province: hit.province,
                    district: hit.district,
                    localLevel: hit.localLevel,
                    ward: '',
                    lat: hit.lat,
                    lng: hit.lng,
                  });
                  setAutoQuery(i18n.language === 'ne' ? hit.labelNe : hit.label);
                  setShowDropdown(false);
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0 flex items-center justify-between"
              >
                <span className="font-medium text-[#17233D]">
                  {i18n.language === 'ne' ? hit.labelNe : hit.label}
                </span>
                <span className="text-xs text-slate-400">{hit.wards} wards</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cascading Nepal Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t('common.province')} *
          </label>
          <select
            value={value.province}
            onChange={(e) =>
              onChange({
                ...value,
                province: e.target.value,
                district: '',
                localLevel: '',
                ward: '',
              })
            }
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
          >
            <option value="">Select Province</option>
            {NEPAL_PROVINCES.map((p) => (
              <option key={p.id} value={p.name}>
                {i18n.language === 'ne' ? p.nameNe : p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t('common.district')} *
          </label>
          <select
            value={value.district}
            disabled={!value.province}
            onChange={(e) => {
              const dist = e.target.value;
              const coords = getDistrictCoordinates(dist);
              onChange({
                ...value,
                district: dist,
                localLevel: '',
                ward: '',
                lat: coords?.lat,
                lng: coords?.lng,
              });
            }}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
          >
            <option value="">Select District</option>
            {districts.map((d) => (
              <option key={d.id} value={d.name}>
                {i18n.language === 'ne' ? d.nameNe : d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t('common.localLevel')}
          </label>
          <select
            value={value.localLevel}
            disabled={!value.district}
            onChange={(e) =>
              onChange({
                ...value,
                localLevel: e.target.value,
                ward: '',
              })
            }
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
          >
            <option value="">Select Municipality / Gaupalika</option>
            {localLevels.map((ll) => {
              const full = `${ll.name} ${ll.type}`;
              return (
                <option key={full} value={full}>
                  {i18n.language === 'ne' ? `${ll.nameNe} (${ll.type})` : full}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {t('common.ward')}
          </label>
          <select
            value={value.ward}
            disabled={!value.district}
            onChange={(e) => onChange({ ...value, ward: e.target.value })}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
          >
            <option value="">Ward</option>
            {wardNumbers.map((w) => (
              <option key={w} value={w}>
                Ward {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Specific Place / Landmark */}
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">
          {i18n.language === 'ne'
            ? 'विशिष्ट स्थान / चिनिने ठाउँ (उदाहरण: बसपार्क, चोक)'
            : 'Specific Location / Landmark (e.g. Phidim Bus Park, Patan Durbar Square)'}
        </label>
        <input
          type="text"
          maxLength={200}
          value={value.specificLocation}
          onChange={(e) => onChange({ ...value, specificLocation: e.target.value })}
          placeholder="Enter local chowk, tole, bus stop, or landmark..."
          className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
        />
      </div>

      {/* Optional Map Pin Selector */}
      {showMapPicker && (
        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-[#13A89E]" />
              Click anywhere on the Nepal map to pin exact coordinates (optional)
            </span>
            {value.lat && value.lng && (
              <span className="font-mono text-xs text-[#2457C5] tabular-nums">
                Pin: {value.lat}, {value.lng}
              </span>
            )}
          </div>
          <NepalMapView
            pickerMode
            heightClass="h-56"
            selectedLat={value.lat}
            selectedLng={value.lng}
            onSelectCoordinates={(lat, lng) => onChange({ ...value, lat, lng })}
          />
        </div>
      )}
    </div>
  );
};
