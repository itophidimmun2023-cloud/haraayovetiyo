import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { doc, getDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lock,
  MapPin,
  PhoneCall,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { DEFAULT_FAQS, EMERGENCY_CONTACTS_NEPAL } from '../data/categoriesAndContent.js';
import { db } from '../lib/firebase.js';
import { submitReportFlag } from '../lib/firestoreService.js';

export const HowItWorksPage = () => {
  const { t, i18n } = useTranslation();
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-[#17233D]">{t('sections.howItWorksTitle')}</h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          {i18n.language === 'ne'
            ? 'हरायो भेटियोले नेपालका ७ प्रदेश, ७७ जिल्ला र ७५३ स्थानीय तहमा सुरक्षित र गोप्य पुनर्मिलन प्रक्रिया प्रदान गर्छ।'
            : 'Haraayo Vetiyo connects finders and owners across Nepal’s 7 provinces, 77 districts, and 753 local levels with privacy-first AI matching.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: t('sections.step1Title'),
            desc: t('sections.step1Desc'),
            icon: MapPin,
          },
          {
            title: t('sections.step2Title'),
            desc: t('sections.step2Desc'),
            icon: Sparkles,
          },
          {
            title: t('sections.step3Title'),
            desc: t('sections.step3Desc'),
            icon: ShieldCheck,
          },
        ].map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#2457C5]/10 text-[#2457C5] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[#17233D]">{step.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold text-[#17233D]">Ready to post a Lost or Found report?</h3>
          <p className="text-sm text-slate-600">Use our Smart Report Assistant to auto-fill details in seconds.</p>
        </div>
        <Link
          to="/report/new"
          className="px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8] shrink-0"
        >
          {t('nav.createReport')}
        </Link>
      </div>
    </div>
  );
};

export const AboutPage = () => {
  const { i18n } = useTranslation();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-sm space-y-5">
        <h1 className="text-3xl font-bold text-[#17233D]">
          {i18n.language === 'ne' ? 'हरायो भेटियो (Haraayo Vetiyo) बारेमा' : 'About Haraayo Vetiyo'}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          {i18n.language === 'ne'
            ? 'हरायो भेटियो नेपालको आधुनिक, द्विभाषी र AI-संचालित हराएको तथा भेटिएको सामग्री र व्यक्ति पुनर्मिलन प्लेटफर्म हो। पूर्वको पाँचथरदेखि पश्चिमको दार्चुलासम्म, सार्वजनिक यातायातमा छुटेका मोबाइल, नागरिकता, राहदानी र अन्य महत्त्वपूर्ण सामानहरू सुरक्षित तरिकाले वास्तविक धनीसम्म पुर्‍याउनु हाम्रो उद्देश्य हो।'
            : 'Haraayo Vetiyo is Nepal’s bilingual, AI-assisted Lost & Found and Missing Person community coordination platform. Whether an item is misplaced on a Kathmandu Sajha bus, a Pokhara lakeside trail, or a Phidim highway microbus, our structured administrative mapping and privacy-first verification help return belongings safely.'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
            <div className="text-2xl font-bold text-[#2457C5] tabular-nums">77</div>
            <div className="text-xs text-slate-600 mt-1">Nepal Districts Covered</div>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
            <div className="text-2xl font-bold text-[#13A89E] tabular-nums">753</div>
            <div className="text-xs text-slate-600 mt-1">Municipalities & Gaupalikas</div>
          </div>
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-slate-200">
            <div className="text-2xl font-bold text-[#17233D]">EN / नेपाली</div>
            <div className="text-xs text-slate-600 mt-1">Full Bilingual Support</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SafetyPage = () => {
  const { i18n } = useTranslation();
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-[#13A89E]" />
          <h1 className="text-2xl sm:text-3xl font-bold text-[#17233D]">
            {i18n.language === 'ne' ? 'सुरक्षा निर्देशिका र आपतकालीन नम्बर' : 'Safety Guidelines & Emergency Desk'}
          </h1>
        </div>
        <ul className="space-y-3 text-sm text-slate-600 list-disc list-inside leading-relaxed">
          <li>Never publish full Citizenship, Passport, Driving License, or IMEI numbers in public descriptions or photos.</li>
          <li>Always ask the claimant to prove ownership through hidden verification details before meeting.</li>
          <li>Meet only during daytime at well-lit public places such as Police Help Desks, Municipal Ward Offices, or crowded transit terminals.</li>
          <li>Do not demand money or withhold a found document for a reward.</li>
          <li>For missing persons or minors, file an official report with Nepal Police (100) or Child Helpline (1098) immediately.</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {EMERGENCY_CONTACTS_NEPAL.map((c) => (
          <div key={c.number} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
            <div>
              <div className="font-bold text-sm text-[#17233D]">
                {i18n.language === 'ne' ? c.nameNe : c.nameEn}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {i18n.language === 'ne' ? c.noteNe : c.noteEn}
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xl font-bold text-[#2457C5] font-mono tabular-nums">
              <PhoneCall className="w-4 h-4" />
              <span>{c.number}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const FAQPage = () => {
  const { i18n } = useTranslation();
  const [faqs, setFaqs] = useState(DEFAULT_FAQS);
  const [openId, setOpenId] = useState(DEFAULT_FAQS[0].id);

  useEffect(() => {
    getDoc(doc(db, 'siteContent', 'faqs'))
      .then((snap) => {
        if (snap.exists()) {
          const items = snap.data()?.data?.items;
          if (Array.isArray(items) && items.length > 0) setFaqs(items);
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="flex items-center gap-3">
        <HelpCircle className="w-6 h-6 text-[#2457C5]" />
        <h1 className="text-2xl sm:text-3xl font-bold text-[#17233D]">
          {i18n.language === 'ne' ? 'बारम्बार सोधिने प्रश्नहरू' : 'Frequently Asked Questions'}
        </h1>
      </div>

      <div className="space-y-3">
        {faqs.map((faq) => {
          const open = openId === faq.id;
          return (
            <div key={faq.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(open ? null : faq.id)}
                className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm text-[#17233D]"
              >
                <span>{i18n.language === 'ne' ? faq.qNe : faq.qEn}</span>
                {open ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
              </button>
              {open && (
                <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                  {i18n.language === 'ne' ? faq.aNe : faq.aEn}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ContactPage = () => {
  const { user } = useAuth();
  const [topic, setTopic] = useState('General Inquiry / Feedback');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError('Please sign in to submit an inquiry or issue report directly to our moderation queue.');
      return;
    }
    try {
      await submitReportFlag({
        reporterId: user.uid,
        targetType: 'REPORT',
        targetId: 'contact_support_desk',
        reason: topic,
        details: details.trim(),
      });
      setSent(true);
      setDetails('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
        <h1 className="text-2xl font-bold text-[#17233D]">Contact & Report an Issue</h1>
        <p className="text-sm text-slate-600">
          Need assistance with a report, verification dispute, or platform bug? Reach our Nepal moderation desk.
        </p>

        {sent ? (
          <div className="p-4 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 flex items-center gap-2 text-sm text-[#0F766E]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Your message has been logged in our moderation & support queue.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Topic</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm bg-white"
              >
                <option>General Inquiry / Feedback</option>
                <option>Report Fraud or Abuse</option>
                <option>Missing Person Urgent Verification</option>
                <option>Technical Bug or Location Correction</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Message / Details</label>
              <textarea
                rows={4}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Include report code (e.g. HV-2026-10001) if applicable..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2457C5] text-white text-sm font-semibold hover:bg-[#1e49a8]"
            >
              <Send className="w-4 h-4" />
              <span>Submit to Support Desk</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const LegalPage = ({ mode }) => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 text-[#2457C5]">
          <Lock className="w-5 h-5" />
          <h1 className="text-2xl font-bold text-[#17233D]">
            {mode === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
          </h1>
        </div>
        {mode === 'privacy' ? (
          <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
            <p>
              Haraayo Vetiyo separates public item descriptions from private personal details (`userPrivate` and `reportSecrets`). Your phone number, email address, and hidden ownership verification answers are never displayed publicly or included in AI matching prompts.
            </p>
            <p>
              You may toggle exact map coordinates off (`Hide Exact Pin`), publish anonymously, and edit or delete your reports at any time from your dashboard.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
            <p>
              By posting on Haraayo Vetiyo, you confirm that all submitted item or missing person information is truthful and does not violate Nepal laws or individual privacy.
            </p>
            <p>
              Rewards are strictly voluntary. Withholding a found document or property in exchange for payment is prohibited and results in immediate account suspension.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
