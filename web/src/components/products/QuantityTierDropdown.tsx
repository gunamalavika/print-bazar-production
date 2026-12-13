'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { RiWhatsappLine } from 'react-icons/ri';

export interface QuantityTierDropdownOption {
  quantity: number;
  minQty: number;
  maxQty: number;
  isRange: boolean;
  label: string;
  totalPrice: number;
  unroundedUnitPrice: number;
  isBase: boolean;
  savingsPercent: number;
}

interface QuantityTierDropdownProps {
  tiers: QuantityTierDropdownOption[];
  selectedQuantity: number;
  onSelectQuantity: (qty: number) => void;
  minQty?: number;
  maxQty?: number;
  isSingleMode?: boolean;
  validationError?: string | null;
  isExceedingMax?: boolean;
  onContactSales?: () => void;
  excludesGst?: boolean;
}

function formatMoney(val: number): string {
  if (!Number.isFinite(val) || val < 0) return '0.00';
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatQtyCell(tier: QuantityTierDropdownOption): string {
  if (tier.isRange && tier.minQty !== tier.maxQty) {
    return `${tier.minQty.toLocaleString('en-IN')}–${tier.maxQty.toLocaleString('en-IN')}`;
  }
  return tier.quantity.toLocaleString('en-IN');
}

export function QuantityTierDropdown({
  tiers,
  selectedQuantity,
  onSelectQuantity,
  minQty = 1,
  isSingleMode = false,
  validationError = null,
  isExceedingMax = false,
  onContactSales,
}: QuantityTierDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [inputValue, setInputValue] = useState<string>(String(selectedQuantity));
  const [isTyping, setIsTyping] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isTyping) {
      setInputValue(String(selectedQuantity));
    }
  }, [selectedQuantity, isTyping]);

  const filteredTiers = useMemo(() => {
    const q = inputValue.trim();
    if (!isTyping || !q) return tiers;
    const matches = tiers.filter((t) => {
      const qtyStr = String(t.quantity);
      const minStr = String(t.minQty);
      const maxStr = String(t.maxQty);
      return qtyStr.includes(q) || minStr.includes(q) || maxStr.includes(q);
    });
    return matches.length > 0 ? matches : tiers;
  }, [tiers, inputValue, isTyping]);

  const selectedIndex = filteredTiers.findIndex((t) =>
    t.isRange
      ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
      : selectedQuantity === t.quantity,
  );

  const updateDropdownDirection = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUpward(spaceBelow < 260 && spaceAbove > spaceBelow);
  };

  useEffect(() => {
    if (!isOpen) return;
    updateDropdownDirection();
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setIsTyping(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsTyping(false);
        inputRef.current?.blur();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1 < filteredTiers.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredTiers.length - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && filteredTiers[focusedIndex]) {
        e.preventDefault();
        const chosen = filteredTiers[focusedIndex];
        setIsTyping(false);
        setInputValue(String(chosen.quantity));
        onSelectQuantity(chosen.quantity);
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, focusedIndex, filteredTiers, onSelectQuantity]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9]/g, '');
    setIsTyping(true);
    setInputValue(raw);
    if (!isOpen) {
      updateDropdownDirection();
      setIsOpen(true);
    }
    if (raw === '') return;
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      onSelectQuantity(parsed);
    }
  };

  const handleSelectTier = (tier: QuantityTierDropdownOption) => {
    setIsTyping(false);
    setInputValue(String(tier.quantity));
    onSelectQuantity(tier.quantity);
    setIsOpen(false);
  };

  const activeTier = tiers.find((t) =>
    t.isRange
      ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
      : selectedQuantity === t.quantity,
  );

  return (
    <div ref={containerRef} className="relative w-full font-sans space-y-2">
      {/* Editable Quantity Input + Dropdown Toggle */}
      <div
        className={`w-full min-h-[44px] px-3 sm:px-3.5 bg-white border-[1.5px] rounded-lg flex items-center justify-between gap-2 transition-colors ${
          isExceedingMax || validationError
            ? 'border-amber-500'
            : isOpen
            ? 'border-[#F4C41C]'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          aria-label="Order quantity"
          aria-expanded={isOpen}
          value={inputValue}
          onFocus={() => {
            updateDropdownDirection();
            setIsOpen(true);
            setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
          }}
          onChange={handleInputChange}
          onBlur={() => {
            setTimeout(() => setIsTyping(false), 150);
          }}
          placeholder={`Min ${minQty}`}
          className="w-full py-2 text-[13px] font-semibold text-slate-900 bg-transparent focus:outline-none"
        />

        {!isExceedingMax && !validationError && activeTier && (
          <span className="text-[13px] font-medium text-slate-600 whitespace-nowrap shrink-0">
            ₹{formatMoney(activeTier.totalPrice)}
          </span>
        )}

        <button
          type="button"
          aria-label="Toggle quantity options"
          onClick={() => {
            if (!isOpen) updateDropdownDirection();
            setIsOpen((prev) => !prev);
            setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
          }}
          className="p-1 text-slate-600 hover:text-slate-900 shrink-0 cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* 3-Column Scrollable Dropdown */}
      {isOpen && filteredTiers.length > 0 && (
        <div
          className={`absolute left-0 right-0 z-50 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden ${
            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          }`}
        >
          <ul
            role="listbox"
            aria-label="Available quantities"
            className="max-h-64 overflow-y-auto p-1 space-y-0.5"
          >
            {filteredTiers.map((tier, idx) => {
              const isSelected =
                !isExceedingMax &&
                (tier.isRange
                  ? selectedQuantity >= tier.minQty && selectedQuantity <= tier.maxQty
                  : selectedQuantity === tier.quantity);
              const isFocused = focusedIndex === idx;

              return (
                <li
                  key={`qty-opt-${tier.minQty}-${tier.maxQty}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectTier(tier);
                    }}
                    onMouseEnter={() => setFocusedIndex(idx)}
                    className={`w-full px-3 py-2 rounded-md grid grid-cols-3 items-center gap-2 text-[13px] transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FFF9E0] border-[1.5px] border-[#F4C41C] text-slate-900 font-semibold'
                        : isFocused
                        ? 'bg-slate-50 border-[1.5px] border-transparent text-slate-800'
                        : 'bg-white hover:bg-slate-50 border-[1.5px] border-transparent text-slate-800'
                    }`}
                  >
                    <span className="text-left truncate">{formatQtyCell(tier)}</span>
                    <span className="text-center font-medium whitespace-nowrap">
                      ₹{formatMoney(tier.totalPrice)}
                    </span>
                    <span className="text-right text-slate-600 whitespace-nowrap">
                      ₹{formatMoney(tier.unroundedUnitPrice)} each
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Single Quantity Exceeding Maximum -> WhatsApp Quotation */}
      {isSingleMode && isExceedingMax && (
        <div className="p-3 rounded-lg border border-[#F4C41C] bg-[#FFF9E0] space-y-2.5">
          <p className="text-[13px] font-medium text-slate-900">
            Continue to get a quotation from our sales team.
          </p>
          {onContactSales && (
            <button
              type="button"
              onClick={onContactSales}
              className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] text-black text-[13px] font-bold inline-flex items-center justify-center gap-2 border border-black/10 cursor-pointer transition-colors"
            >
              <RiWhatsappLine className="w-4 h-4 shrink-0" />
              <span>Contact Sales Team</span>
            </button>
          )}
        </div>
      )}

      {/* Validation Error (Below Min or Invalid Bulk Increment/Tier) */}
      {!isExceedingMax && validationError && (
        <p className="text-[13px] font-medium text-rose-600">{validationError}</p>
      )}
    </div>
  );
}
