import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flag,
  MapPin,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { apiUrl } from '../lib/api.js';
import {
  createNotification,
  fetchApprovedReports,
  fetchUserMatches,
  fetchUserReports,
  getTypeBadgeClasses,
  linkAndMoveMatchedLostReport,
  moveLostReportToFound,
  saveAIMatchResult,
  submitReportFlag,
  updateMatchStatus,
} from '../lib/firestoreService.js';

export const FindAIMatchPage = ({ onReportsChanged }) => {
  const { t, i18n } = useTranslation();
  const { user, getIdToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [allReports, setAllReports] = useState([]);
  const [myReports, setMyReports] = useState([]);
  const [savedMatches, setSavedMatches] = useState([]);
  const [selectedReportId, setSelectedReportId] = useState(searchParams.get('reportId') || '');

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const [liveResults, setLiveResults] = useState([]);
  const [hasScanned, setHasScanned] = useState(false);
  const [actionToast, setActionToast] = useState('');

  useEffect(() => {
    fetchApprovedReports(120).then((approved) => {
      setAllReports(approved);
      if (!selectedReportId && approved.length > 0) {
        setSelectedReportId(approved[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (!user?.uid) {
      setMyReports([]);
      setSavedMatches([]);
      return;
    }
    Promise.all([fetchUserReports(user.uid), fetchUserMatches(user.uid)]).then(([mine, matches]) => {
      setMyReports(mine);
      setSavedMatches(matches);
      if (mine.length > 0 && !searchParams.get('reportId')) {
        setSelectedReportId(mine[0].id);
      }
    });
  }, [user?.uid]);

  const selectableReports = React.useMemo(() => {
    const map = new Map();
    for (const r of myReports) map.set(r.id, r);
    for (const r of allReports) map.set(r.id, r);
    return Array.from(map.values()).filter((r) => r.status !== 'RETURNED' && r.status !== 'CLOSED');
  }, [myReports, allReports]);

  const reportById = React.useMemo(() => {
    const map = new Map();
    for (const r of selectableReports) map.set(r.id, r);
    for (const r of allReports) map.set(r.id, r);
    for (const r of myReports) map.set(r.id, r);
    return map;
  }, [selectableReports, allReports, myReports]);

  const selectedReport = reportById.get(selectedReportId) || null;

  const handleRunScan = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedReport) return;

    setScanning(true);
    setScanError('');
    setHasScanned(true);

    try {
      const token = await getIdToken();
      if (!token) {
        navigate('/login');
        return;
      }

      const payloadReport = {
        id: selectedReport.id,
        reportCode: selectedReport.reportCode,
        ownerId: selectedReport.ownerId,
        type: selectedReport.type,
        status: selectedReport.status,
        title: selectedReport.title,
        itemName: selectedReport.itemName,
        category: selectedReport.category,
        subcategory: selectedReport.subcategory,
        brand: selectedReport.brand,
        color: selectedReport.color,
        identifyingFeatures: selectedReport.identifyingFeatures,
        description: selectedReport.description,
        images: selectedReport.images,
        province: selectedReport.province,
        district: selectedReport.district,
        localLevel: selectedReport.localLevel,
        specificLocation: selectedReport.specificLocation,
        lat: selectedReport.lat,
        lng: selectedReport.lng,
        travelInfo: selectedReport.travelInfo,
        eventDate: selectedReport.eventDate,
      };

      const candidatePayload = allReports.map((r) => ({
        id: r.id,
        reportCode: r.reportCode,
        ownerId: r.ownerId,
        type: r.type,
        status: r.status,
        title: r.title,
        itemName: r.itemName,
        category: r.category,
        subcategory: r.subcategory,
        brand: r.brand,
        color: r.color,
        identifyingFeatures: r.identifyingFeatures,
        description: r.description,
        images: r.images,
        province: r.province,
        district: r.district,
        localLevel: r.localLevel,
        specificLocation: r.specificLocation,
        lat: r.lat,
        lng: r.lng,
        travelInfo: r.travelInfo,
        eventDate: r.eventDate,
      }));

      const resp = await fetch(apiUrl('/api/ai/match'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ report: payloadReport, candidates: candidatePayload }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI Match request failed');
      }

      const matches = [];
      for (const m of data.matches || []) {
        let savedId;
        if (m.lostOwnerId === user.uid || m.foundOwnerId === user.uid) {
          savedId = await saveAIMatchResult({
            lostReportId: m.lostReportId,
            foundReportId: m.foundReportId,
            lostOwnerId: m.lostOwnerId,
            foundOwnerId: m.foundOwnerId,
            score: m.score,
            matchLevel: m.matchLevel,
            breakdown: m.breakdown,
            explanation: m.explanation,
            explanationNe: m.explanationNe,
            status: 'PENDING',
          }).catch(() => undefined);

          if (m.matchLevel === 'STRONG') {
            const otherUid = m.lostOwnerId === user.uid ? m.foundOwnerId : m.lostOwnerId;
            if (otherUid !== user.uid) {
              await createNotification({
                userId: otherUid,
                type: 'AI_MATCH',
                title: `Strong AI Match (${m.score}%) Found`,
                titleNe: `उच्च AI मिलान (${m.score}%) भेटियो`,
                body: `An item matching "${selectedReport.title}" was detected by Haraayo Vetiyo AI.`,
                bodyNe: `"${selectedReport.title}" सँग मिल्दोजुल्दो सामान फेला परेको छ।`,
                link: '/find-ai-match',
              }).catch(() => undefined);
            }
          }
        }
        matches.push({ ...m, savedId, status: 'PENDING' });
      }
      setLiveResults(matches);
      if (user?.uid) {
        fetchUserMatches(user.uid).then(setSavedMatches).catch(() => undefined);
      }
    } catch (err) {
      setScanError(
        err instanceof TypeError && /fetch/i.test(err.message)
          ? 'Unable to reach the AI backend. Set VITE_BACKEND_URL to your deployed backend URL when building the frontend, and allow this website in the backend FRONTEND_URL setting.'
          : err instanceof Error
          ? err.message
          : 'Unable to complete AI match scan'
      );
    } finally {
      setScanning(false);
    }
  };

  const handleFeedback = async (item, status) => {
    if (!user) return;
    let matchId = item.savedId;
    if (!matchId && (item.lostOwnerId === user.uid || item.foundOwnerId === user.uid)) {
      matchId = await saveAIMatchResult({
        lostReportId: item.lostReportId,
        foundReportId: item.foundReportId,
        lostOwnerId: item.lostOwnerId,
        foundOwnerId: item.foundOwnerId,
        score: item.score,
        matchLevel: item.matchLevel,
        breakdown: item.breakdown,
        explanation: item.explanation,
        explanationNe: item.explanationNe,
        status,
      });
    } else if (matchId) {
      await updateMatchStatus(matchId, status);
    }

    if (status === 'CONFIRMED') {
      const lostRep = reportById.get(item.lostReportId);
      const foundRep = reportById.get(item.foundReportId);
      if (lostRep && (lostRep.type === 'LOST' || lostRep.type === 'MISSING_PERSON') && lostRep.status === 'ACTIVE') {
        if (foundRep && foundRep.ownerId === user.uid) {
          await linkAndMoveMatchedLostReport(foundRep, lostRep).catch(() => undefined);
          onReportsChanged?.();
        } else if (lostRep.ownerId === user.uid) {
          await moveLostReportToFound(lostRep, {
            linkedReportId: item.foundReportId,
            status: 'MATCHED',
          }).catch(() => undefined);
          onReportsChanged?.();
        }
      }
    }

    if (status === 'FLAGGED_INCORRECT') {
      await submitReportFlag({
        reporterId: user.uid,
        targetType: 'AI_MATCH',
        targetId: matchId || `${item.lostReportId}_${item.foundReportId}`,
        reason: 'User marked AI match suggestion as incorrect',
      }).catch(() => undefined);
    }

    setLiveResults((prev) =>
      prev.map((r) =>
        r.lostReportId === item.lostReportId && r.foundReportId === item.foundReportId
          ? { ...r, status, savedId: matchId }
          : r
      )
    );
    setActionToast(
      status === 'CONFIRMED'
        ? 'Match confirmed! The lost item has been moved to Found and removed from Lost.'
        : status === 'REJECTED'
        ? 'Marked as not a match.'
        : 'Flagged incorrect match for AI calibration.'
    );
    setTimeout(() => setActionToast(''), 4000);
  };

  const levelStyles = (level) => {
    if (level === 'STRONG') return 'bg-[#13A89E]/15 text-[#0F766E]';
    if (level === 'POSSIBLE') return 'bg-[#FFB454]/20 text-[#B45309]';
    return 'bg-slate-100 text-slate-600';
  };

  const levelLabel = (level) => {
    if (level === 'STRONG') return t('aiPage.strong');
    if (level === 'POSSIBLE') return t('aiPage.possible');
    return t('aiPage.low');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2457C5] mb-2">
              <Sparkles className="w-4 h-4" />
              <span>Gemini Multimodal + Geo + Date Matching</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#17233D] tracking-tight">
              {t('aiPage.title')}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t('aiPage.subtitle')}</p>
          </div>
          <Link
            to="/report/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-[#17233D] hover:bg-slate-50 shrink-0"
          >
            <span>{t('nav.createReport')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Selector & Scan Control */}
        <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-8">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              {i18n.language === 'ne'
                ? 'मिलान खोज्नका लागि रिपोर्ट छान्नुहोस्'
                : 'Select Source Report (Yours or Any Active Public Report)'}
            </label>
            <select
              value={selectedReportId}
              onChange={(e) => setSelectedReportId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F7F9FC] text-sm text-[#17233D] focus:outline-none focus:ring-2 focus:ring-[#2457C5]/30"
            >
              {selectableReports.map((r) => (
                <option key={r.id} value={r.id}>
                  [{r.type}] {r.title} — {r.district} ({r.eventDate})
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-4 flex gap-3">
            <button
              type="button"
              onClick={handleRunScan}
              disabled={scanning || !selectedReport}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] disabled:opacity-50 transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>{scanning ? t('aiPage.scanning') : t('aiPage.runMatch')}</span>
            </button>
          </div>
        </div>

        {!user && (
          <div className="mt-4 p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span>Sign in to run live multimodal AI match scans and receive automatic match alerts.</span>
            <Link to="/login" className="font-semibold text-[#2457C5] hover:underline">
              {t('nav.login')} →
            </Link>
          </div>
        )}

        {selectedReport && (
          <div className="mt-4 p-4 rounded-xl bg-[#F7F9FC] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {selectedReport.images?.[0] && (
                <img
                  src={selectedReport.images[0]}
                  alt={selectedReport.title}
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                  referrerPolicy="no-referrer"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className={`px-2 py-0.5 rounded font-semibold ${getTypeBadgeClasses(selectedReport.type)}`}>
                    {selectedReport.type}
                  </span>
                  <span className="font-mono text-slate-400">{selectedReport.reportCode}</span>
                </div>
                <p className="font-semibold text-sm text-[#17233D] truncate mt-0.5">{selectedReport.title}</p>
                <p className="text-xs text-slate-500">
                  {selectedReport.localLevel ? `${selectedReport.localLevel}, ` : ''}
                  {selectedReport.district}, {selectedReport.province} · {selectedReport.eventDate}
                </p>
              </div>
            </div>
            <Link
              to={`/reports/${selectedReport.id}`}
              className="text-xs font-semibold text-[#2457C5] hover:underline shrink-0"
            >
              {t('report.viewDetails')}
            </Link>
          </div>
        )}
      </div>

      {/* Disclaimer */}
      <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-4 flex items-start gap-3 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
        <p>{t('sections.aiDisclaimer')}</p>
      </div>

      {actionToast && (
        <div className="rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 px-4 py-3 text-sm text-[#0F766E] font-medium">
          {actionToast}
        </div>
      )}

      {scanError && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          {scanError}
        </div>
      )}

      {/* Live Scan Results */}
      {hasScanned && !scanning && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#17233D]">
            {i18n.language === 'ne' ? 'AI मिलान नतिजाहरू' : `AI Match Results (${liveResults.length})`}
          </h2>
          {liveResults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
              {i18n.language === 'ne'
                ? 'अहिलेको लागि उच्च मिल्दोजुल्दो विपरीत रिपोर्ट भेटिएन। नयाँ रिपोर्ट थपिँदा हामी तपाईंलाई सूचना दिनेछौं।'
                : 'No opposite-type matches scored above threshold right now. You will receive an automatic notification when a matching report is posted.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5">
              {liveResults.map((item) => {
                const candidateId =
                  selectedReport?.id === item.lostReportId ? item.foundReportId : item.lostReportId;
                const candidate = reportById.get(candidateId);
                const canReview =
                  user && (item.lostOwnerId === user.uid || item.foundOwnerId === user.uid);

                return (
                  <div
                    key={`${item.lostReportId}-${item.foundReportId}`}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="flex items-start gap-4">
                        {candidate?.images?.[0] && (
                          <img
                            src={candidate.images[0]}
                            alt={candidate.title}
                            className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {candidate && (
                              <span className={`px-2 py-0.5 rounded font-semibold ${getTypeBadgeClasses(candidate.type)}`}>
                                {candidate.type}
                              </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded font-semibold ${levelStyles(item.matchLevel)}`}>
                              {levelLabel(item.matchLevel)}
                            </span>
                            {item.distanceKm !== null && (
                              <span className="inline-flex items-center gap-1 text-slate-500 tabular-nums">
                                <MapPin className="w-3.5 h-3.5 text-[#13A89E]" />
                                ~{item.distanceKm} km apart
                              </span>
                            )}
                            {item.daysDiff !== null && (
                              <span className="text-slate-500 tabular-nums">
                                · {item.daysDiff} day(s) difference
                              </span>
                            )}
                          </div>

                          <h3 className="text-lg font-bold text-[#17233D] mt-1.5">
                            {candidate?.title || candidateId}
                          </h3>
                          {candidate && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {candidate.localLevel ? `${candidate.localLevel}, ` : ''}
                              {candidate.district}, {candidate.province} · {candidate.eventDate}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="text-left md:text-right shrink-0">
                        <div className="text-3xl font-bold text-[#2457C5] tabular-nums">
                          {item.score}%
                        </div>
                        <div className="text-xs text-slate-500">Match Confidence</div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F7F9FC] border border-slate-200/80 p-4">
                      <div className="text-xs font-semibold text-[#2457C5] mb-1">
                        {t('aiPage.whyMatch')}
                      </div>
                      <p className="text-sm text-[#17233D] leading-relaxed">
                        {i18n.language === 'ne' ? item.explanationNe : item.explanation}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                      {Object.entries(item.breakdown).map(([key, val]) => (
                        <div key={key} className="rounded-lg border border-slate-200 p-2.5 bg-white">
                          <div className="text-[11px] uppercase tracking-wide text-slate-500">{key}</div>
                          <div className="mt-1 flex items-center justify-between">
                            <span className="text-sm font-bold text-[#17233D] tabular-nums">{val}%</span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#13A89E]"
                              style={{ width: `${Math.min(100, val)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        {canReview && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleFeedback(item, 'CONFIRMED')}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                                item.status === 'CONFIRMED'
                                  ? 'bg-[#13A89E] text-white border-[#13A89E]'
                                  : 'border-slate-200 text-[#17233D] hover:bg-slate-50'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('aiPage.confirmMatch')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFeedback(item, 'REJECTED')}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                                item.status === 'REJECTED'
                                  ? 'bg-slate-800 text-white border-slate-800'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>{t('aiPage.rejectMatch')}</span>
                            </button>
                          </>
                        )}
                        {user && (
                          <button
                            type="button"
                            onClick={() => handleFeedback(item, 'FLAGGED_INCORRECT')}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Flag className="w-3.5 h-3.5" />
                            <span>{t('aiPage.flagIncorrect')}</span>
                          </button>
                        )}
                      </div>

                      <Link
                        to={`/reports/${candidateId}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2457C5] text-white text-xs font-semibold hover:bg-[#1e49a8]"
                      >
                        <span>{t('report.viewDetails')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {user && savedMatches.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="text-lg font-bold text-[#17233D]">
            {i18n.language === 'ne' ? 'तपाईंका सुरक्षित AI मिलानहरू' : 'Your Saved AI Matches'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedMatches.map((m) => {
              const lost = reportById.get(m.lostReportId);
              const found = reportById.get(m.foundReportId);
              return (
                <div
                  key={m.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${levelStyles(m.matchLevel)}`}>
                        {m.score}% · {m.status}
                      </span>
                      <p className="mt-2 text-sm font-semibold text-[#17233D]">
                        {lost?.title || m.lostReportId}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        ↔ {found?.title || m.foundReportId}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {i18n.language === 'ne' ? m.explanationNe || m.explanation : m.explanation}
                  </p>
                  <div className="flex items-center gap-3 text-xs font-semibold text-[#2457C5]">
                    <Link to={`/reports/${m.lostReportId}`} className="hover:underline">
                      Lost Report
                    </Link>
                    <span className="text-slate-300">·</span>
                    <Link to={`/reports/${m.foundReportId}`} className="hover:underline">
                      Found Report
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
