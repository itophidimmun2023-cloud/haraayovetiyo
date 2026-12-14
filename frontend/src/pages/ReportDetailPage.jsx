import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Flag,
  MapPin,
  MessageSquare,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { SAFE_MEETING_HUBS } from '../data/nepalLocations.js';
import { NepalMapView } from '../components/NepalMapView.jsx';
import {
  createClaimRequest,
  createNotification,
  fetchReportById,
  fetchReportSecret,
  fetchSavedReportIds,
  getOrCreateConversation,
  getTypeBadgeClasses,
  moveLostReportToFound,
  submitReportFlag,
  toggleSavedReport,
} from '../lib/firestoreService.js';

export const ReportDetailPage = ({ onReportsChanged }) => {
  const { t } = useTranslation();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [report, setReport] = useState(null);
  const [secret, setSecret] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);

  const [showClaimModal, setShowClaimModal] = useState(false);
  const [evidenceText, setEvidenceText] = useState('');
  const [maskedSerial, setMaskedSerial] = useState('');
  const [verificationAnswer, setVerificationAnswer] = useState('');
  const [claimSent, setClaimSent] = useState(false);

  const [showFlagModal, setShowFlagModal] = useState(false);
  const [flagReason, setFlagReason] = useState('Suspicious or fraudulent report');
  const [flagDetails, setFlagDetails] = useState('');
  const [statusBanner, setStatusBanner] = useState(
    location.state?.movedFromLostTitle
      ? `Found report published! "${location.state.movedFromLostTitle}" has been automatically moved from Lost to Found.`
      : ''
  );
  const [movingToFound, setMovingToFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchReportById(id)
      .then(async (rep) => {
        setReport(rep);
        if (rep && user && rep.ownerId === user.uid) {
          const sec = await fetchReportSecret(rep.id);
          setSecret(sec);
        }
        if (rep && user) {
          const savedIds = await fetchSavedReportIds(user.uid);
          setIsSaved(savedIds.includes(rep.id));
        }
      })
      .finally(() => setLoading(false));
  }, [id, user?.uid]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-96 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8">
          <h1 className="text-xl font-bold text-[#17233D]">Report not found</h1>
          <Link to="/" className="mt-4 inline-block text-sm font-semibold text-[#2457C5]">
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  const shareUrl = window.location.href;
  const safeHubs = SAFE_MEETING_HUBS[report.district] || [
    `${report.district} District Police Help Desk`,
    `${report.localLevel || report.district} Municipal Ward Office`,
  ];

  const handleStartChat = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const conv = await getOrCreateConversation({
      reportId: report.id,
      reportTitle: report.title,
      currentUid: user.uid,
      currentName: profile?.displayName || user.displayName || 'User',
      otherUid: report.ownerId,
      otherName: report.ownerName,
      isModerated: report.type === 'MISSING_PERSON' || report.type === 'FOUND_PERSON',
    });
    navigate(`/dashboard/chat?conv=${conv.id}`);
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    await createClaimRequest({
      reportId: report.id,
      reportTitle: report.title,
      reportOwnerId: report.ownerId,
      claimantId: user.uid,
      claimantName: profile?.displayName || user.displayName || 'Claimant',
      evidenceText,
      maskedSerial,
      verificationAnswer,
    });
    await createNotification({
      userId: report.ownerId,
      type: 'CLAIM_REQUEST',
      title: `New ownership claim on ${report.reportCode}`,
      titleNe: `${report.reportCode} मा नयाँ स्वामित्व दाबी आयो`,
      body: `${profile?.displayName || user.displayName || 'A user'} submitted verification details.`,
      link: '/dashboard/claims',
    });
    setClaimSent(true);
    setShowClaimModal(false);
    setStatusBanner('Ownership claim submitted privately. The finder will review your evidence.');
  };

  const handleSubmitFlag = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    await submitReportFlag({
      reporterId: user.uid,
      targetType: 'REPORT',
      targetId: report.id,
      reason: flagReason,
      details: flagDetails,
    });
    setShowFlagModal(false);
    setStatusBanner('Report issue flagged for moderator review.');
  };

  const handleMoveOwnLostToFound = async () => {
    if (!user || !report || user.uid !== report.ownerId) return;
    setMovingToFound(true);
    try {
      const updated = await moveLostReportToFound(report);
      setReport(updated);
      onReportsChanged?.();
      setStatusBanner('Moved to Found and removed from Lost listings.');
    } finally {
      setMovingToFound(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {statusBanner && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Main Content */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span className={`px-2.5 py-1 rounded font-semibold ${getTypeBadgeClasses(report.type)}`}>
                  {report.type}
                </span>
                <span className="font-mono text-slate-500 tabular-nums">{report.reportCode}</span>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-600">{report.status}</span>
                {report.type === 'LOST' && report.rewardType && report.rewardType !== 'NONE' && (
                  <span className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold tabular-nums">
                    {report.rewardType === 'OFFERED' && report.rewardAmount
                      ? `Reward: NPR ${Number(report.rewardAmount).toLocaleString()}`
                      : report.rewardType === 'NEGOTIABLE'
                      ? 'Reward: Negotiable'
                      : 'Appreciation Offered'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleSavedReport(user.uid, report.id, isSaved);
                      setIsSaved(!isSaved);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium ${
                      isSaved ? 'border-[#2457C5] text-[#2457C5] bg-[#2457C5]/5' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>{isSaved ? t('report.savedReport') : t('report.saveReport')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowFlagModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-red-600"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{t('report.reportAbuse')}</span>
                </button>
              </div>
            </div>

            <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-[#17233D]">{report.title}</h1>
            <div className="mt-2 text-sm text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{report.itemName}</span>
              <span aria-hidden="true">·</span>
              <span>{report.category}</span>
              {report.subcategory && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{report.subcategory}</span>
                </>
              )}
              {report.brand && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{report.brand}</span>
                </>
              )}
              {report.color && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{report.color}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{report.eventDate}</span>
            </div>

            {report.images && report.images.length > 0 && (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {report.images.map((img, i) => (
                  <div key={img + i} className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img src={img} alt={`${report.title} ${i + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
              {(report.type === 'MISSING_PERSON' || report.type === 'FOUND_PERSON') && (
                <div className="p-4 rounded-xl bg-red-50/70 border border-red-200/80 space-y-2.5 text-sm">
                  <div className="text-xs font-bold uppercase tracking-wider text-red-700">
                    {report.type === 'MISSING_PERSON' ? 'Missing Person Profile' : 'Found Person Profile'}
                    {report.subcategory ? ` · ${report.subcategory}` : ''}
                    {report.isMinor ? ' · Minor (Under 18)' : ''}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#17233D]">
                    {report.personAge && <div><strong>Age:</strong> {report.personAge}</div>}
                    {report.personGender && <div><strong>Gender:</strong> {report.personGender}</div>}
                    {report.personHeight && <div><strong>Height / Build:</strong> {report.personHeight}</div>}
                    {report.relationship && (
                      <div>
                        <strong>{report.type === 'FOUND_PERSON' ? 'Current Care / Custody:' : 'Reporter / Relationship:'}</strong>{' '}
                        {report.relationship}
                      </div>
                    )}
                    {report.personClothing && (
                      <div className="sm:col-span-2"><strong>Clothing:</strong> {report.personClothing}</div>
                    )}
                  </div>
                </div>
              )}

              {report.type === 'FOUND' && report.relationship && (
                <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-xs text-[#17233D]">
                  <strong className="text-[#0F766E]">Safe Custody / Currently Held At:</strong> {report.relationship}
                </div>
              )}

              <h2 className="text-base font-bold text-[#17233D]">Description</h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{report.description}</p>

              {report.identifyingFeatures && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    {report.type === 'MISSING_PERSON' || report.type === 'FOUND_PERSON'
                      ? 'Distinctive Marks / Language Spoken'
                      : 'Identifying Features'}
                  </h3>
                  <p className="mt-1 text-sm text-[#17233D]">{report.identifyingFeatures}</p>
                </div>
              )}

              {report.travelInfo?.mode && (
                <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200/80 text-sm">
                  <div className="text-xs font-semibold text-[#2457C5]">Travel / Route Information</div>
                  <div className="mt-1 text-[#17233D]">
                    {report.travelInfo.mode}: {report.travelInfo.from || '—'} &rarr; {report.travelInfo.to || '—'}
                    {report.travelInfo.vehicleName ? ` (${report.travelInfo.vehicleName})` : ''}
                  </div>
                </div>
              )}
            </div>

            {/* Map Location */}
            <div className="mt-6 pt-6 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[#17233D] flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#13A89E]" />
                  <span>
                    {report.hideExactLocation
                      ? `${report.district}, ${report.province} (Exact location hidden)`
                      : [report.specificLocation, report.localLevel, report.district, report.province].filter(Boolean).join(', ')}
                  </span>
                </h2>
              </div>
              {!report.hideExactLocation && (
                <NepalMapView reports={[report]} heightClass="h-64" />
              )}
            </div>
          </div>

          {/* Safe Return Meeting Spots & Timeline */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-base font-bold text-[#17233D] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
                <span>{t('report.safeMeetingTitle')}</span>
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                {safeHubs.map((hub) => (
                  <li key={hub} className="py-1.5 border-b border-slate-100 last:border-0">
                    {hub}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h3 className="text-base font-bold text-[#17233D]">{t('report.timelineTitle')}</h3>
              <ol className="mt-3 space-y-2.5 text-sm text-slate-600">
                <li className="flex justify-between">
                  <span>Report Created</span>
                  <span className="font-mono text-xs text-slate-500">{report.eventDate}</span>
                </li>
                <li className="flex justify-between">
                  <span>Moderation</span>
                  <span className="font-semibold text-[#13A89E]">{report.moderationStatus}</span>
                </li>
                <li className="flex justify-between">
                  <span>Current Status</span>
                  <span className="font-semibold text-[#2457C5]">{report.status}</span>
                </li>
              </ol>
            </div>
          </div>
        </div>

        {/* Right Action Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="text-xs text-slate-500">
              Posted by <strong className="text-[#17233D]">{report.ownerName}</strong>
            </div>

            {secret && (
              <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-slate-200 text-xs space-y-1">
                <div className="font-semibold text-[#2457C5]">Your Private Contact Vault (Owner Only)</div>
                <div>Phone: {secret.contactPhone || 'Not set'}</div>
                {secret.verificationAnswer && (
                  <div>
                    {report.type === 'LOST' ? 'Private Proof / Serial Note:' : 'Secret Answer:'}{' '}
                    {secret.verificationAnswer}
                  </div>
                )}
                {secret.policeReportRef && (
                  <div>Police / Helpline Ref: {secret.policeReportRef}</div>
                )}
              </div>
            )}

            {user?.uid !== report.ownerId && (
              <>
                <button
                  type="button"
                  onClick={handleStartChat}
                  className="w-full py-3 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{t('report.contactOwner')}</span>
                </button>

                {report.type === 'FOUND' && !claimSent && report.status !== 'RETURNED' && (
                  <button
                    type="button"
                    onClick={() => setShowClaimModal(true)}
                    className="w-full py-3 rounded-xl bg-[#13A89E] text-white text-sm font-semibold hover:bg-[#0f8e85] flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{t('report.claimItem')}</span>
                  </button>
                )}
              </>
            )}

            {report.linkedReportId && (
              <Link
                to={`/reports/${report.linkedReportId}`}
                className="block p-3 rounded-xl bg-teal-50/80 border border-teal-200 text-xs font-semibold text-[#0F766E] hover:bg-teal-100/70"
              >
                View Linked {report.type === 'FOUND' || report.type === 'FOUND_PERSON' ? 'Match / Original Report' : 'Found Report'} &rarr;
              </Link>
            )}

            {user?.uid === report.ownerId && (
              <div className="space-y-2">
                {(report.type === 'LOST' || report.type === 'MISSING_PERSON') && report.status === 'ACTIVE' && (
                  <button
                    type="button"
                    disabled={movingToFound}
                    onClick={handleMoveOwnLostToFound}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#13A89E] text-white text-sm font-semibold hover:bg-[#0f8e85] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{movingToFound ? 'Moving...' : 'Mark Found (Move to Found)'}</span>
                  </button>
                )}
                <Link
                  to={`/report/edit/${report.id}`}
                  className="block w-full py-2.5 text-center rounded-xl border border-slate-200 text-sm font-semibold text-[#17233D] hover:bg-slate-50"
                >
                  Edit This Report
                </Link>
              </div>
            )}

            {/* Share Report */}
            <div className="pt-4 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                <span>{t('report.shareReport')}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${report.title} - ${shareUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                >
                  Facebook
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(shareUrl);
                    setStatusBanner('Share link copied to clipboard.');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                >
                  Copy Link
                </button>
              </div>
            </div>
          </div>

          {report.type === 'FOUND' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
              <h3 className="text-sm font-bold text-[#17233D]">{t('report.qrCodeTitle')}</h3>
              <div className="inline-flex p-3 bg-white rounded-xl border border-slate-200">
                <QRCodeSVG value={shareUrl} size={140} />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{t('report.qrCodeDesc')}</p>
            </div>
          )}

          {(report.type === 'MISSING_PERSON' || report.type === 'FOUND_PERSON') && (
            <div className="bg-red-50 rounded-2xl border border-red-200 p-5 text-xs text-red-900 space-y-2">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                <span>Missing Person Verification Reminder</span>
              </div>
              <p>
                Contact <strong>Nepal Police (100)</strong> or <strong>Child Helpline (1098)</strong> immediately if you have verified sighting information. Never share unverified claims as confirmed facts.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Ownership Verification Claim Modal */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmitClaim}
            className="max-w-md w-full bg-white rounded-2xl p-6 border border-slate-200 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#17233D]">{t('report.verifyOwnershipTitle')}</h3>
            <p className="text-xs text-slate-600">
              Submit private proof that only the real owner would know. Your answer is only visible to the finder.
            </p>
            {report.verificationPrompt && (
              <div className="p-3 rounded-lg bg-[#F7F9FC] border border-slate-200 text-xs">
                <strong>Finder&apos;s Question:</strong> {report.verificationPrompt}
              </div>
            )}
            {report.verificationPrompt && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Your Answer *</label>
                <input
                  required
                  type="text"
                  value={verificationAnswer}
                  onChange={(e) => setVerificationAnswer(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Masked Serial / Last 4 Digits (Optional)
              </label>
              <input
                type="text"
                value={maskedSerial}
                onChange={(e) => setMaskedSerial(e.target.value)}
                placeholder="e.g. ****7842"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Identifying Proof / Details *</label>
              <textarea
                required
                minLength={5}
                maxLength={1500}
                rows={3}
                value={evidenceText}
                onChange={(e) => setEvidenceText(e.target.value)}
                placeholder="Describe hidden marks, receipt info, or exact contents..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#13A89E] text-white text-xs font-semibold"
              >
                Submit Claim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Flag Abuse Modal */}
      {showFlagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmitFlag}
            className="max-w-md w-full bg-white rounded-2xl p-6 border border-slate-200 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-[#17233D]">Report Issue / Abuse</h3>
            <select
              value={flagReason}
              onChange={(e) => setFlagReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option>Suspicious or fraudulent report</option>
              <option>Exposes sensitive personal information</option>
              <option>Impersonation or false missing person claim</option>
              <option>Spam or irrelevant listing</option>
            </select>
            <textarea
              rows={3}
              value={flagDetails}
              onChange={(e) => setFlagDetails(e.target.value)}
              placeholder="Additional details for moderators..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFlagModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold"
              >
                Submit Flag
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
