import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, LayoutGrid, List, Map as MapIcon, Plus, Search } from 'lucide-react';
import { NEPAL_PROVINCES, getDistrictsByProvince, getLocalLevelsByDistrict } from '../data/nepalLocations.js';
import { NepalMapView } from '../components/NepalMapView.jsx';
import { ReportCard } from '../components/ReportCard.jsx';
import { getTypeBadgeClasses } from '../lib/firestoreService.js';

export const BrowseReportsPage = ({
  reports,
  categories,
  loading,
  fixedType,
  titleOverride,
}) => {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const createReportTo = fixedType === 'FOUND'
    ? '/report/new?type=FOUND'
    : fixedType === 'MISSING_OR_FOUND_PERSON'
    ? '/report/new?type=MISSING_PERSON'
    : '/report/new?type=LOST';

  const [queryText, setQueryText] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(queryText);
  const [typeFilter, setTypeFilter] = useState(fixedType || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState(searchParams.get('district') || '');
  const [localLevelFilter, setLocalLevelFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [rewardOnly, setRewardOnly] = useState(false);
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(queryText), 250);
    return () => clearTimeout(timer);
  }, [queryText]);

  useEffect(() => {
    setPage(1);
    if (fixedType) setTypeFilter(fixedType);
  }, [fixedType]);

  const districts = useMemo(
    () => (provinceFilter ? getDistrictsByProvince(provinceFilter) : NEPAL_PROVINCES.flatMap((p) => p.districts)),
    [provinceFilter]
  );

  const localLevels = useMemo(
    () =>
      provinceFilter && districtFilter
        ? getLocalLevelsByDistrict(provinceFilter, districtFilter)
        : [],
    [provinceFilter, districtFilter]
  );

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const reportIds = new Set(reports.map((r) => r.id));
    const activeTypeFilter = fixedType || typeFilter;
    const list = reports.filter((r) => {
      if (fixedType === 'MISSING_OR_FOUND_PERSON') {
        if (r.type !== 'MISSING_PERSON' && r.type !== 'FOUND_PERSON') return false;
        if (r.type === 'MISSING_PERSON' && r.status !== 'ACTIVE') return false;
      } else if (activeTypeFilter !== 'ALL' && r.type !== activeTypeFilter) {
        return false;
      }
      if (activeTypeFilter === 'LOST' && r.status !== 'ACTIVE') {
        return false;
      }
      if (
        activeTypeFilter === 'FOUND' &&
        (r.status === 'MATCHED' || r.status === 'RETURNED') &&
        r.linkedReportId &&
        reportIds.has(r.linkedReportId)
      ) {
        return false;
      }
      if (categoryFilter && r.category !== categoryFilter) return false;
      if (provinceFilter && r.province !== provinceFilter) return false;
      if (districtFilter && r.district.toLowerCase() !== districtFilter.toLowerCase()) return false;
      if (localLevelFilter && !(r.localLevel || '').toLowerCase().includes(localLevelFilter.toLowerCase())) {
        return false;
      }
      if (dateFrom && r.eventDate < dateFrom) return false;
      if (dateTo && r.eventDate > dateTo) return false;
      if (rewardOnly && r.rewardType !== 'OFFERED') return false;

      if (q) {
        const hay = [
          r.reportCode,
          r.title,
          r.itemName,
          r.category,
          r.brand,
          r.color,
          r.description,
          r.province,
          r.district,
          r.localLevel,
          r.specificLocation,
          r.travelInfo?.from,
          r.travelInfo?.to,
          r.travelInfo?.vehicleName,
          r.travelInfo?.flightNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'reward') {
      return [...list].sort((a, b) => (b.rewardAmount || 0) - (a.rewardAmount || 0));
    }
    return list;
  }, [
    reports,
    fixedType,
    typeFilter,
    categoryFilter,
    provinceFilter,
    districtFilter,
    localLevelFilter,
    dateFrom,
    dateTo,
    rewardOnly,
    debouncedQuery,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#17233D]">
            {titleOverride ||
              (fixedType === 'LOST'
                ? t('nav.lost')
                : fixedType === 'FOUND'
                ? t('nav.found')
                : fixedType === 'MISSING_OR_FOUND_PERSON'
                ? t('nav.missing')
                : 'Search All Reports')}
          </h1>
          <p className="mt-1 text-sm text-slate-600 tabular-nums">
            {filtered.length} approved reports across Nepal
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'grid' ? 'bg-[#2457C5] text-white' : 'text-slate-600 hover:text-[#17233D]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{t('common.gridView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'list' ? 'bg-[#2457C5] text-white' : 'text-slate-600 hover:text-[#17233D]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{t('common.listView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                viewMode === 'map' ? 'bg-[#2457C5] text-white' : 'text-slate-600 hover:text-[#17233D]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{t('common.mapView')}</span>
            </button>
          </div>

          <Link
            to={createReportTo}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2457C5] text-white text-xs font-semibold hover:bg-[#1e49a8] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('nav.createReport')}</span>
          </Link>
        </div>
      </div>

      {fixedType === 'MISSING_OR_FOUND_PERSON' && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-red-900 leading-relaxed">
              <strong>Official Police Notice:</strong> This section requires moderator verification before public listing. Always report missing persons immediately to <strong>Nepal Police (100)</strong> or <strong>Child Helpline (1098)</strong>.
            </p>
          </div>
          <Link
            to="/report/new?type=MISSING_PERSON"
            className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            File Missing Person Report
          </Link>
        </div>
      )}

      {/* Search & Advanced Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => {
                setQueryText(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, report ID, bus/flight route, color, landmark..."
              className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
            />
          </div>

          {!fixedType && (
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="ALL">All Types (Lost &amp; Found)</option>
              <option value="LOST">Lost Items</option>
              <option value="FOUND">Found Items</option>
              <option value="MISSING_PERSON">Missing Persons</option>
              <option value="FOUND_PERSON">Found Persons</option>
            </select>
          )}

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
          >
            <option value="">{t('common.allCategories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.nameEn}>
                {i18n.language === 'ne' ? c.nameNe : c.nameEn}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setDistrictFilter('');
              setLocalLevelFilter('');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="">All 7 Provinces</option>
            {NEPAL_PROVINCES.map((p) => (
              <option key={p.id} value={p.name}>
                {i18n.language === 'ne' ? p.nameNe : p.name}
              </option>
            ))}
          </select>

          <select
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setLocalLevelFilter('');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          >
            <option value="">All 77 Districts</option>
            {districts.map((d) => (
              <option key={d.id} value={d.name}>
                {i18n.language === 'ne' ? d.nameNe : d.name}
              </option>
            ))}
          </select>

          <select
            value={localLevelFilter}
            disabled={!districtFilter || localLevels.length === 0}
            onChange={(e) => {
              setLocalLevelFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white disabled:bg-slate-50"
          >
            <option value="">All Local Levels</option>
            {localLevels.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.type})
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="Date from"
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="Date to"
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
          />

          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={rewardOnly}
                onChange={(e) => setRewardOnly(e.target.checked)}
                className="rounded border-slate-300 text-[#2457C5]"
              />
              <span>Reward</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent font-medium text-[#17233D] focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="reward">Highest Reward</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Area */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <h3 className="text-lg font-semibold text-[#17233D]">{t('common.empty')}</h3>
          <p className="mt-2 text-sm text-slate-600">
            Try clearing filters or submit a new report so our AI matching engine can watch for matches.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setQueryText('');
                setCategoryFilter('');
                setProvinceFilter('');
                setDistrictFilter('');
                setLocalLevelFilter('');
                setDateFrom('');
                setDateTo('');
                setRewardOnly(false);
              }}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700"
            >
              Reset Filters
            </button>
            <Link
              to={createReportTo}
              className="px-4 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold"
            >
              {t('nav.createReport')}
            </Link>
          </div>
        </div>
      ) : viewMode === 'map' ? (
        <NepalMapView reports={filtered} heightClass="h-[380px] sm:h-[520px]" />
      ) : viewMode === 'list' ? (
        <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
          {paged.map((r) => (
            <Link
              key={r.id}
              to={`/reports/${r.id}`}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className={`px-2 py-0.5 rounded font-semibold ${getTypeBadgeClasses(r.type)}`}>
                    {r.type}
                  </span>
                  <span className="font-mono text-slate-400 tabular-nums">{r.reportCode}</span>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600">{r.category}</span>
                </div>
                <h3 className="text-base font-semibold text-[#17233D]">{r.title}</h3>
                <p className="text-xs text-slate-500">
                  {r.hideExactLocation ? `${r.district}, ${r.province}` : `${r.localLevel || ''}, ${r.district}, ${r.province}`} · {r.eventDate}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#2457C5] whitespace-nowrap">
                {t('report.viewDetails')} &rarr;
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {paged.map((r) => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && viewMode !== 'map' && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs text-slate-600 font-mono tabular-nums px-2">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};
