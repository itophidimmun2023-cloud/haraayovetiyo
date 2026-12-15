import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PhoneCall } from 'lucide-react';
import { LogoMark } from './LogoMark.jsx';

export const Footer = () => {
  const { t, i18n } = useTranslation();

  return (
    <footer className="bg-white border-t border-slate-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-3 text-center md:text-left">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <LogoMark className="w-8 h-8" />
              <span className="text-lg font-bold text-[#17233D]">
                {i18n.language === 'ne' ? 'हरायो भेटियो' : 'Haraayo Vetiyo'}
              </span>
            </Link>
            <p className="text-sm text-slate-600 leading-relaxed">{t('tagline')}</p>
            <div className="pt-2 flex items-center justify-center gap-2 text-xs text-slate-500 md:justify-start">
              <PhoneCall className="w-3.5 h-3.5 text-[#13A89E]" />
              <span>Nepal Police: 100 · Child Helpline: 1098</span>
            </div>
          </div>

          <div className="text-center md:text-left">
            <h4 className="text-sm font-semibold text-[#17233D] mb-3">Platform</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/lost" className="hover:text-[#2457C5]">{t('nav.lost')}</Link></li>
              <li><Link to="/found" className="hover:text-[#2457C5]">{t('nav.found')}</Link></li>
              <li><Link to="/find-ai-match" className="hover:text-[#2457C5]">{t('nav.aiMatch')}</Link></li>
              <li><Link to="/missing-people" className="hover:text-[#2457C5]">{t('nav.missing')}</Link></li>
            </ul>
          </div>

          <div className="text-center md:text-left">
            <h4 className="text-sm font-semibold text-[#17233D] mb-3">Guidance</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/how-it-works" className="hover:text-[#2457C5]">{t('footer.howItWorks')}</Link></li>
              <li><Link to="/safety" className="hover:text-[#2457C5]">{t('footer.safety')}</Link></li>
              <li><Link to="/faq" className="hover:text-[#2457C5]">{t('footer.faq')}</Link></li>
              <li><Link to="/about" className="hover:text-[#2457C5]">{t('footer.about')}</Link></li>
            </ul>
          </div>

          <div className="text-center md:text-left">
            <h4 className="text-sm font-semibold text-[#17233D] mb-3">Legal &amp; Support</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/privacy" className="hover:text-[#2457C5]">{t('footer.privacy')}</Link></li>
              <li><Link to="/terms" className="hover:text-[#2457C5]">{t('footer.terms')}</Link></li>
              <li><Link to="/contact" className="hover:text-[#2457C5]">{t('footer.contact')}</Link></li>
              <li><Link to="/contact?issue=1" className="hover:text-[#2457C5]">{t('footer.reportIssue')}</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-center text-xs text-slate-500">
          <p className="text-center">{t('footer.copyright')}</p>
          <div className="flex flex-wrap items-center justify-center gap-4 text-center">
            <span>English / नेपाली Unicode</span>
            <span aria-hidden="true">·</span>
            <span>All 77 Districts of Nepal</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
