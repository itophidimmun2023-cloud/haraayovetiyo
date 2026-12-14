import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BrainCircuit,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { NEPAL_PROVINCES } from '../data/nepalLocations.js';
import { ReportCard } from '../components/ReportCard.jsx';

export const HomePage = ({ reports, stories, loading }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('');

  const allDistricts = useMemo(
    () =>
      NEPAL_PROVINCES.flatMap((p) => p.districts)
        .map((d) => d.name)
        .sort((a, b) => a.localeCompare(b)),
    []
  );

  const { lostVisible, foundVisible, stats } = useMemo(() => {
    const idsInReports = new Set(reports.map((r) => r.id));
    const lostActive = reports.filter((r) => r.type === 'LOST' && r.status === 'ACTIVE');
    const foundList = reports.filter((r) => {
      if (r.type !== 'FOUND') return false;
      if ((r.status === 'MATCHED' || r.status === 'RETURNED') && r.linkedReportId && idsInReports.has(r.linkedReportId)) {
        return false;
      }
      return true;
    });
    const reunionCount = reports.filter((r) => r.status === 'RETURNED' || r.status === 'MATCHED').length;
    const activeMembers = new Set(reports.map((r) => r.ownerId)).size;
    return {
      lostVisible: lostActive,
      foundVisible: foundList,
      stats: {
        lostCount: lostActive.length,
        foundCount: foundList.length,
        reunionCount,
        activeMembers,
      },
    };
  }, [reports]);

  const recentLost = useMemo(() => lostVisible.slice(0, 4), [lostVisible]);
  const recentFound = useMemo(() => foundVisible.slice(0, 4), [foundVisible]);
  const handleHeroSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchText.trim()) params.set('q', searchText.trim());
    if (selectedDistrict) params.set('district', selectedDistrict);
    navigate(`/search?${params.toString()}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="lg:col-span-7 flex flex-col justify-center"
            >
              <p className="text-xs font-semibold tracking-wide text-[#13A89E] mb-3">
                {i18n.language === 'ne'
                  ? 'नेपालको AI आधारित हराएको र भेटिएको प्लेटफर्म'
                  : 'Nepal Community Lost & Found Network · 77 Districts'}
              </p>
              <h1
                className="font-bold tracking-tight text-[#17233D] leading-[1.12] max-w-2xl"
                style={{ fontSize: 'clamp(2.15rem, 4vw, 3.35rem)', textWrap: 'balance' }}
              >
                {t('hero.headline')}
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                {t('hero.subtitle')}
              </p>

              {/* Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-7 p-2 bg-[#F7F9FC] rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder={t('hero.searchPlaceholder')}
                    className="w-full pl-10 pr-3 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#17233D] focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
                  />
                </div>
                <div className="relative sm:w-48">
                  <MapPin className="w-4 h-4 text-[#13A89E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedDistrict}
                    onChange={(e) => setSelectedDistrict(e.target.value)}
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-white border border-slate-200 text-sm text-[#17233D] focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
                  >
                    <option value="">{t('hero.allLocations')}</option>
                    {allDistricts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] transition-colors whitespace-nowrap shrink-0"
                >
                  {t('hero.searchBtn')}
                </button>
              </form>

              {/* Primary Dual Actions */}
              <div className="mt-5 grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <Link
                  to="/report/new?type=LOST"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FFB454] text-[#17233D] text-sm font-bold hover:bg-[#f5a53d] transition-colors whitespace-nowrap"
                >
                  <span>{t('hero.lostBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/report/new?type=FOUND"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#13A89E] text-white text-sm font-bold hover:bg-[#0f8e85] transition-colors whitespace-nowrap"
                >
                  <span>{t('hero.foundBtn')}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/find-ai-match"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-[#2457C5] hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <BrainCircuit className="w-4 h-4" />
                  <span>{t('nav.aiMatch')}</span>
                </Link>
              </div>
            </motion.div>

            {/* Right Editorial Hero Illustration */}
            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_reunion_nepal_1797260076138.jpg"
                  alt="Community members in Nepal reuniting with a lost smartphone and wallet"
                  referrerPolicy="no-referrer"
                  className="w-full h-full min-h-[260px] object-cover"
                />
              </div>
            </div>
          </div>

          {/* Live Platform Statistics Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-slate-100">
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <div className="text-2xl sm:text-3xl font-bold text-[#17233D] font-mono tabular-nums">
                {loading ? '—' : stats.lostCount}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600">{t('stats.lostReports')}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <div className="text-2xl sm:text-3xl font-bold text-[#13A89E] font-mono tabular-nums">
                {loading ? '—' : stats.foundCount}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600">{t('stats.foundReports')}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <div className="text-2xl sm:text-3xl font-bold text-[#2457C5] font-mono tabular-nums">
                {loading ? '—' : stats.reunionCount}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600">{t('stats.reunions')}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/70">
              <div className="text-2xl sm:text-3xl font-bold text-[#17233D] font-mono tabular-nums">
                {loading ? '—' : stats.activeMembers}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-600">{t('stats.members')}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Recently Lost Items */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold text-[#17233D]">{t('sections.recentlyLost')}</h2>
          <Link to="/lost" className="text-sm font-semibold text-[#2457C5] hover:underline whitespace-nowrap">
            {t('sections.viewAll')} &rarr;
          </Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : recentLost.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentLost.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-600">No lost item reports published yet.</p>
            <Link
              to="/report/new?type=LOST"
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold"
            >
              {t('hero.lostBtn')}
            </Link>
          </div>
        )}
      </section>

      {/* Recently Found Items */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold text-[#17233D]">{t('sections.recentlyFound')}</h2>
          <Link to="/found" className="text-sm font-semibold text-[#13A89E] hover:underline whitespace-nowrap">
            {t('sections.viewAll')} &rarr;
          </Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : recentFound.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentFound.map((r) => (
              <ReportCard key={r.id} report={r} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-600">No found item reports published yet.</p>
            <Link
              to="/report/new?type=FOUND"
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#13A89E] text-white text-xs font-semibold"
            >
              {t('hero.foundBtn')}
            </Link>
          </div>
        )}
      </section>

      {/* Community Success Stories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-[#17233D]">{t('sections.storiesTitle')}</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
            <span>Shared with user permission</span>
          </span>
        </div>

        {stories.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {stories.map((st) => (
              <article
                key={st.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
              >
                {st.imageUrl && (
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={st.imageUrl}
                      alt={st.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500">
                    {st.authorName} · {st.location || 'Nepal'}
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#17233D]">
                    {i18n.language === 'ne' && st.titleNe ? st.titleNe : st.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {i18n.language === 'ne' && st.storyNe ? st.storyNe : st.story}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <p className="text-sm text-slate-600">
              Reunion stories shared with community member consent will appear here once published.
            </p>
            <Link
              to="/dashboard"
              className="mt-3 inline-block text-sm font-semibold text-[#2457C5] hover:underline"
            >
              Share your reunion story from your Dashboard &rarr;
            </Link>
          </div>
        )}
      </section>
    </div>
  );
};
