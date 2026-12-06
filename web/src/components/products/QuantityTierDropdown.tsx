'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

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
  excludesGst?: boolean;
}

function formatUnitPrice(val: number): string {
  if (!Number.isFinite(val) || val < 0) return '0.00';
  return val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatQtyLabel(tier: QuantityTierDropdownOption): string {
  if (tier.isRange) {
    return `${tier.minQty.toLocaleString('en-IN')}–${tier.maxQty.toLocaleString('en-IN')} pcs`;
  }
  return `${tier.quantity.toLocaleString('en-IN')} pcs`;
}

export function QuantityTierDropdown({
  tiers,
  selectedQuantity,
  onSelectQuantity,
  excludesGst = true,
}: QuantityTierDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedIndex = tiers.findIndex((t) =>
    t.isRange
      ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
      : selectedQuantity === t.quantity,
  );
  const activeTier = tiers[selectedIndex >= 0 ? selectedIndex : 0];

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1 < tiers.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : tiers.length - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0 && tiers[focusedIndex]) {
        e.preventDefault();
        onSelectQuantity(tiers[focusedIndex].quantity);
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, focusedIndex, tiers, onSelectQuantity]);

  if (!activeTier) return null;

  const renderBadge = (tier: QuantityTierDropdownOption) => {
    if (tier.isBase) {
      return (
        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200 whitespace-nowrap">
          Base
        </span>
      );
    }
    if (tier.savingsPercent > 0) {
      return (
        <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-[#FFED00]/35 text-neutral-950 border border-[#FFED00] whitespace-nowrap">
          Save {tier.savingsPercent}%
        </span>
      );
    }
    return <span className="inline-block w-10" aria-hidden="true" />;
  };

  return (
    <div ref={containerRef} className="relative w-full font-sans">
      {/* Collapsed Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select order quantity"
        onClick={() => {
          setIsOpen((prev) => !prev);
          setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
        }}
        className={`w-full min-h-[48px] px-3 sm:px-4 py-2.5 bg-white border rounded-xl shadow-2xs flex items-center justify-between gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFED00] ${
          isOpen ? 'border-black' : 'border-neutral-300 hover:border-neutral-400'
        }`}
      >
        <div className="grid grid-cols-[1fr_auto_auto] sm:grid-cols-3 items-center gap-2 sm:gap-3 flex-1 min-w-0 text-left">
          <span className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
            {formatQtyLabel(activeTier)}
          </span>
          <span className="text-xs sm:text-[13px] font-medium text-neutral-600 font-mono whitespace-nowrap sm:text-center">
            ₹{formatUnitPrice(activeTier.unroundedUnitPrice)}/unit
          </span>
          <div className="flex justify-end">{renderBadge(activeTier)}</div>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-neutral-600 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Expanded Dropdown List */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-neutral-200 rounded-xl shadow-lg overflow-hidden">
          {excludesGst && (
            <div className="px-3 sm:px-4 py-2 bg-neutral-50 border-b border-neutral-100 text-[11px] font-medium text-neutral-500">
              Tier prices exclude GST
            </div>
          )}

          <ul
            role="listbox"
            aria-label="Available quantity tiers"
            className="max-h-72 overflow-y-auto divide-y divide-neutral-100"
          >
            {tiers.map((tier, idx) => {
              const isSelected = tier.isRange
                ? selectedQuantity >= tier.minQty && selectedQuantity <= tier.maxQty
                : selectedQuantity === tier.quantity;
              const isFocused = focusedIndex === idx;

              return (
                <li
                  key={`qty-opt-${tier.minQty}-${tier.maxQty}-${idx}`}
                  role="option"
                  aria-selected={isSelected}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectQuantity(tier.quantity);
                      setIsOpen(false);
                      triggerRef.current?.focus();
                    }}
                    onMouseEnter={() => setFocusedIndex(idx)}
                    className={`w-full min-h-[44px] px-3 sm:px-4 py-2.5 grid grid-cols-[1fr_auto_auto] sm:grid-cols-3 items-center gap-2 sm:gap-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FFED00]/20'
                        : isFocused
                        ? 'bg-neutral-50'
                        : 'bg-white hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className={`text-xs sm:text-sm truncate ${
                        isSelected ? 'font-bold text-black' : 'font-semibold text-neutral-900'
                      }`}
                    >
                      {formatQtyLabel(tier)}
                    </span>

                    <span className="text-xs sm:text-[13px] font-medium text-neutral-600 font-mono whitespace-nowrap sm:text-center">
                      ₹{formatUnitPrice(tier.unroundedUnitPrice)}/unit
                    </span>

                    <div className="flex justify-end">{renderBadge(tier)}</div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
