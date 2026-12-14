import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, PackageSearch } from 'lucide-react';
import { getTypeBadgeClasses } from '../lib/firestoreService.js';

export const ReportCard = ({ report, compact = false }) => {
  const { t } = useTranslation();
  const [imgError, setImgError] = useState(false);

  const typeLabel =
    report.type === 'LOST'
      ? t('report.lostBadge')
      : report.type === 'FOUND'
      ? t('report.foundBadge')
      : report.type === 'MISSING_PERSON'
      ? t('report.missingBadge')
      : t('report.foundPersonBadge');

  const locationText = report.hideExactLocation
    ? `${report.district}, ${report.province}`
    : [report.localLevel, report.district].filter(Boolean).join(', ');

  return (
    <Link
      to={`/reports/${report.id}`}
      className="group block bg-white rounded-2xl border border-slate-200/90 overflow-hidden hover:border-[#2457C5]/40 transition-colors"
    >
      {!compact && (
        <div className="aspect-[4/3] w-full bg-slate-100 relative overflow-hidden">
          {report.images?.[0] && !imgError ? (
            <img
              src={report.images[0]}
              alt={report.title}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 text-slate-400 p-4 text-center">
              <PackageSearch className="w-9 h-9 mb-2 text-[#2457C5]/40" />
              <span className="text-xs font-medium text-slate-500 line-clamp-1">
                {report.category}
              </span>
            </div>
          )}
        </div>
      )}

      <div className="p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className={`px-2 py-0.5 rounded font-semibold tracking-wide ${getTypeBadgeClasses(report.type)}`}>
            {report.status === 'RETURNED' ? t('report.returnedBadge') : typeLabel}
          </span>
          <span className="font-mono text-slate-400 tabular-nums">{report.reportCode}</span>
        </div>

        <h3 className="mt-2.5 text-base font-semibold text-[#17233D] line-clamp-2 group-hover:text-[#2457C5] transition-colors">
          {report.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>{report.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{report.eventDate}</span>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#13A89E] shrink-0" />
            <span className="truncate">{locationText}</span>
          </span>
          {report.type === 'LOST' && report.rewardType === 'OFFERED' && report.rewardAmount ? (
            <span className="font-mono font-semibold text-[#0F766E] shrink-0 tabular-nums">
              NPR {report.rewardAmount.toLocaleString()}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
};
