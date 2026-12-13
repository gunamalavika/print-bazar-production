'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import {
  CommonDesignBriefForm,
  DesignBriefData,
  validateDesignBrief,
} from '@/components/design/CommonDesignBriefForm';
import { api } from '@/lib/api';
import { RiCheckboxCircleLine, RiLoader4Line } from 'react-icons/ri';

interface HireDesignerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HireDesignerModal({ isOpen, onClose }: HireDesignerModalProps) {
  const [brief, setBrief] = useState<Partial<DesignBriefData>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<{
    enquiryCode: string;
    requestedCompletionDate: string;
  } | null>(null);

  const handleClose = () => {
    setErrors({});
    setSubmitError(null);
    setSubmittedEnquiry(null);
    onClose();
  };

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
      setSubmittedEnquiry({
        enquiryCode: res.enquiryCode,
        requestedCompletionDate: brief.requestedCompletionDate || '',
      });
      setBrief({});
      setErrors({});
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to submit design enquiry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Hire a Designer"
      subtitle="Share your design requirements and our team will get back with a quotation."
      maxWidth="2xl"
      zIndex="z-[220]"
    >
      {submittedEnquiry ? (
        <div className="py-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
            <RiCheckboxCircleLine className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-slate-900">Design Enquiry Submitted</h4>
          <p className="text-[13px] text-slate-600">
            Your enquiry reference ID is{' '}
            <span className="font-bold text-slate-900">{submittedEnquiry.enquiryCode}</span>.
            Our team will review your brief and share a quotation shortly.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2.5 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-[13px] font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 h-11 rounded-[8px] border border-slate-300 text-slate-700 text-[13px] font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 h-11 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting && <RiLoader4Line className="w-4 h-4 animate-spin" />}
              <span>Submit Design Enquiry</span>
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
