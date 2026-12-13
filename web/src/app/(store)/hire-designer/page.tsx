'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CommonDesignBriefForm,
  DesignBriefData,
  validateDesignBrief,
} from '@/components/design/CommonDesignBriefForm';
import { api } from '@/lib/api';
import { RiCheckboxCircleLine, RiLoader4Line } from 'react-icons/ri';

export default function HireDesignerPage() {
  const [brief, setBrief] = useState<Partial<DesignBriefData>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { isValid, errors: nextErrors } = validateDesignBrief(brief);
    if (!isValid) {
      setErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.submitDesignEnquiry(brief);
      setSubmittedCode(res.enquiryCode);
      setBrief({});
      setErrors({});
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit design enquiry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] bg-white py-8 sm:py-12">
      <div className="store-container max-w-2xl mx-auto">
        <div className="space-y-2 mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Hire a Designer</h1>
          <p className="text-[13px] text-slate-600">
            Share your design requirements and our team will review and share a quotation.
          </p>
        </div>

        {submittedCode ? (
          <div className="p-6 rounded-xl border border-slate-200 bg-white text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <RiCheckboxCircleLine className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Design Enquiry Submitted</h2>
            <p className="text-[13px] text-slate-600">
              Enquiry ID: <span className="font-bold text-slate-900">{submittedCode}</span>
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSubmittedCode(null)}
                className="px-4 py-2 rounded-[8px] border border-slate-300 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Submit Another
              </button>
              <Link
                href="/"
                className="px-5 py-2 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-[13px] font-semibold"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="p-5 sm:p-6 rounded-xl border border-slate-200 bg-white space-y-4"
          >
            <CommonDesignBriefForm
              value={brief}
              onChange={(next) => {
                setBrief(next);
                if (Object.keys(errors).length > 0) {
                  setErrors(validateDesignBrief(next).errors);
                }
              }}
              errors={errors}
            />

            {submitError && (
              <p className="text-[13px] text-rose-600 font-medium">{submitError}</p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <RiLoader4Line className="w-4 h-4 animate-spin" />}
              <span>Submit Design Enquiry</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
