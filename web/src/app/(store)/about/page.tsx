'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  Check,
  Zap,
  ShieldCheck,
  Star,
  Clock,
  Award,
  Truck,
  User,
} from 'lucide-react';
import { api, resolveImageUrl } from '@/lib/api';
import { resolveApiBaseUrl } from '@/lib/env';
import {
  AboutPageConfig,
  DEFAULT_ABOUT_PAGE_CONFIG,
  resolveAboutPageConfig,
} from '@/lib/about-page';

function renderHighlightIcon(icon: string) {
  const cls = 'w-6 h-6 text-[#F4C41C] stroke-[1.8] shrink-0';
  switch (icon) {
    case 'zap':
      return <Zap className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
    case 'award':
      return <Award className={cls} />;
    case 'truck':
      return <Truck className={cls} />;
    default:
      return <Zap className={cls} />;
  }
}

export default function AboutPage() {
  const [config, setConfig] = useState<AboutPageConfig>(DEFAULT_ABOUT_PAGE_CONFIG);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState(
    DEFAULT_ABOUT_PAGE_CONFIG.enquiryForm.categories[0]?.name || 'Designing',
  );
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSiteSettings()
      .then((res: any) => {
        if (res?.aboutPage) {
          const resolved = resolveAboutPageConfig(res.aboutPage);
          setConfig(resolved);
          const firstActiveCat = resolved.enquiryForm.categories.find((c) => c.isActive);
          if (firstActiveCat) setCategory(firstActiveCat.name);
        }
      })
      .catch(() => {});
  }, []);

  if (!config.general.isVisible) {
    return null;
  }

  const activeHighlights = config.highlights.items.filter((h) => h.isActive);
  const activeMembers = config.teams.members.filter((m) => m.isActive);
  const activeEnquiryCategories = config.enquiryForm.categories.filter((c) => c.isActive);

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!name.trim()) {
      setSubmitError('Please enter your name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSubmitError('Please enter a valid email address.');
      return;
    }
    if (!category.trim()) {
      setSubmitError('Please select an enquiry category.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${resolveApiBaseUrl()}/products/about-enquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          category: category.trim(),
          message: message.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to submit enquiry.');
      }
      setSubmitSuccess(config.enquiryForm.successMessage);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to submit enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-sans pb-16 sm:pb-24">
      <div className="store-container pt-5 sm:pt-7">
        {/* 1. Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-500 mb-4">
          <Link href="/" className="hover:text-black transition-colors">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
          <span className="font-semibold text-neutral-900">{config.general.breadcrumbLabel}</span>
        </nav>

        {/* 2. Centered Page Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14 lg:mb-16">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-black tracking-tight">
            {config.general.pageHeading}
          </h1>
          <div className="w-12 h-1 bg-[#F4C41C] rounded-full mx-auto mt-3" />
        </div>

        <div className="space-y-10 sm:space-y-14 lg:space-y-20">
          {/* 4. About Our Company (Image Left, Content Right) */}
          {config.companyIntro.isVisible && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-5">
                <div className="aspect-[4/3] w-full rounded-[12px] overflow-hidden bg-neutral-100">
                  {config.companyIntro.imageUrl ? (
                    <img
                      src={resolveImageUrl(config.companyIntro.imageUrl)}
                      alt={config.companyIntro.imageAlt || config.companyIntro.heading}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                      Company Image
                    </div>
                  )}
                </div>
              </div>
              <div className="lg:col-span-7 space-y-5">
                <h2 className="text-2xl sm:text-[32px] font-bold text-black tracking-tight leading-tight">
                  {config.companyIntro.heading}
                </h2>
                <ul className="space-y-3.5">
                  {config.companyIntro.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-[15px] sm:text-base text-neutral-700 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 text-black stroke-[2.5]" />
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* 5. Creative Solutions (Content Left, Image Right) */}
          {config.creativeSolutions.isVisible && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-5 order-2 lg:order-1">
                <h2 className="text-2xl sm:text-[32px] font-bold text-black tracking-tight leading-tight">
                  {config.creativeSolutions.heading}
                </h2>
                <ul className="space-y-3.5">
                  {config.creativeSolutions.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-[15px] sm:text-base text-neutral-700 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 text-black stroke-[2.5]" />
                      </span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-5 order-1 lg:order-2">
                <div className="aspect-[4/3] w-full rounded-[12px] overflow-hidden bg-neutral-100">
                  {config.creativeSolutions.imageUrl ? (
                    <img
                      src={resolveImageUrl(config.creativeSolutions.imageUrl)}
                      alt={config.creativeSolutions.imageAlt || config.creativeSolutions.heading}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                      Creative Solutions Image
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* 6. Company Highlights */}
          {config.highlights.isVisible && activeHighlights.length > 0 && (
            <section className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-6 sm:p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-0 md:divide-x md:divide-neutral-200">
                {activeHighlights.map((hl) => (
                  <div key={hl.id} className="flex items-start gap-3.5 md:px-6 first:md:pl-0 last:md:pr-0">
                    <div className="w-10 h-10 rounded-xl bg-[#FFF9D6] flex items-center justify-center shrink-0">
                      {renderHighlightIcon(hl.icon)}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-black">{hl.title}</h3>
                      <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{hl.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7. Our Teams */}
          {config.teams.isVisible && activeMembers.length > 0 && (
            <section className="space-y-8">
              <div className="text-center">
                <h2 className="text-2xl sm:text-3xl font-bold text-black tracking-tight">
                  {config.teams.heading}
                </h2>
                <div className="w-10 h-1 bg-[#F4C41C] rounded-full mx-auto mt-2.5" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {activeMembers.map((member) => (
                  <div key={member.id} className="space-y-3">
                    <div className="aspect-[4/5] w-full rounded-[12px] overflow-hidden bg-neutral-100">
                      {member.imageUrl ? (
                        <img
                          src={resolveImageUrl(member.imageUrl)}
                          alt={member.imageAlt || member.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-neutral-300">
                          <User className="w-14 h-14" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-black">{member.name}</h3>
                      <p className="text-sm text-neutral-500">{member.designation}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 8. Expert Support & Enquiry Form */}
          {(config.support.isVisible || config.enquiryForm.isVisible) && (
            <section className="pt-2">
              <div className="grid grid-cols-1 lg:grid-cols-[48fr_52fr] gap-8 lg:gap-12 items-start">
                {config.support.isVisible && (
                  <div className="space-y-4">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 inline-block border-b-2 border-[#F4C41C] pb-0.5">
                      {config.support.smallHeading}
                    </span>
                    <h2 className="text-2xl sm:text-[30px] font-bold text-black tracking-tight leading-tight">
                      {config.support.mainHeading}
                    </h2>
                    <div className="space-y-3 text-[15px] text-neutral-700 leading-relaxed">
                      {config.support.paragraphs.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                    {config.support.stats.length > 0 && (
                      <div className="flex flex-wrap items-center gap-10 pt-2">
                        {config.support.stats.map((st) => (
                          <div key={st.id}>
                            <div className="text-2xl sm:text-3xl font-bold text-black">{st.value}</div>
                            <div className="text-xs sm:text-sm text-neutral-500 mt-0.5">{st.label}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {config.enquiryForm.isVisible && (
                  <div className={config.support.isVisible ? '' : 'lg:col-span-2 max-w-xl mx-auto w-full'}>
                    <form
                      onSubmit={handleEnquirySubmit}
                      className="bg-white border border-neutral-200 rounded-[10px] p-6 sm:p-7 space-y-4"
                    >
                      <h3 className="text-2xl font-bold text-black tracking-tight">
                        {config.enquiryForm.heading}
                      </h3>

                      {submitError && (
                        <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                          {submitError}
                        </div>
                      )}
                      {submitSuccess && (
                        <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                          {submitSuccess}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                          {config.enquiryForm.nameLabel}
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={config.enquiryForm.namePlaceholder}
                          className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black focus:outline-none focus:border-[#F4C41C]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                          {config.enquiryForm.emailLabel}
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={config.enquiryForm.emailPlaceholder}
                          className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black focus:outline-none focus:border-[#F4C41C]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                          {config.enquiryForm.categoryLabel}
                        </label>
                        <select
                          required
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black bg-white focus:outline-none focus:border-[#F4C41C]"
                        >
                          {activeEnquiryCategories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                          {config.enquiryForm.messageLabel}
                        </label>
                        <textarea
                          rows={2}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder={config.enquiryForm.messagePlaceholder}
                          className="w-full p-3 rounded-[8px] border border-neutral-300 text-sm text-black focus:outline-none focus:border-[#F4C41C]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full h-[46px] rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] disabled:opacity-50 text-black font-bold text-sm transition-colors cursor-pointer"
                      >
                        {submitting ? 'Sending...' : config.enquiryForm.submitButtonText}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
