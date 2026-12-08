'use client';

import React, { useMemo } from 'react';
import {
  NavBadgePreset,
  NavMainMenuConfig,
  ProductNavAssignmentDto,
} from '@/lib/api';
import {
  Plus,
  Trash2,
  Layers,
  Tag,
  Columns,
  Info,
} from 'lucide-react';

const BADGE_PRESETS: Array<{
  value: NavBadgePreset;
  label: string;
  defaultText: string;
  bg: string;
  text: string;
}> = [
  { value: 'NONE', label: 'No Badge', defaultText: '', bg: '#F4C41C', text: '#000000' },
  { value: 'POPULAR', label: 'Popular', defaultText: 'Popular', bg: '#F4C41C', text: '#000000' },
  { value: 'RECOMMENDED', label: 'Recommended', defaultText: 'Recommended', bg: '#000000', text: '#F4C41C' },
  { value: 'NEW_ARRIVAL', label: 'New Arrival', defaultText: 'New Arrival', bg: '#16A34A', text: '#FFFFFF' },
  { value: 'BEST_SELLER', label: 'Best Seller', defaultText: 'Best Seller', bg: '#EA580C', text: '#FFFFFF' },
  { value: 'CUSTOM', label: 'Custom Badge', defaultText: 'Featured', bg: '#2563EB', text: '#FFFFFF' },
];

export interface StudioTabNavigationProps {
  productName: string;
  menus: NavMainMenuConfig[];
  enabledInNavigation: boolean;
  setEnabledInNavigation: (val: boolean) => void;
  assignments: ProductNavAssignmentDto[];
  setAssignments: React.Dispatch<React.SetStateAction<ProductNavAssignmentDto[]>>;
  onChange: () => void;
}

export function StudioTabNavigation({
  productName,
  menus,
  enabledInNavigation,
  setEnabledInNavigation,
  assignments,
  setAssignments,
  onChange,
}: StudioTabNavigationProps) {
  const menusWithGroups = useMemo(
    () => menus.filter((m) => (m.groups || []).length > 0),
    [menus],
  );

  const selectedMenuIds = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.menuId))),
    [assignments],
  );

  const toggleMainMenu = (menu: NavMainMenuConfig) => {
    const exists = assignments.some((a) => a.menuId === menu.id);
    if (exists) {
      setAssignments((prev) => prev.filter((a) => a.menuId !== menu.id));
    } else {
      const firstGroup = (menu.groups || [])[0];
      if (!firstGroup) return;
      setAssignments((prev) => [
        ...prev,
        {
          menuId: menu.id,
          groupId: firstGroup.id,
          order: 0,
          badgePreset: 'NONE',
          isActive: true,
        },
      ]);
    }
    onChange();
  };

  const addAssignmentRow = () => {
    const defaultMenu = menusWithGroups[0];
    const defaultGroup = defaultMenu?.groups?.[0];
    if (!defaultMenu || !defaultGroup) return;
    setAssignments((prev) => [
      ...prev,
      {
        menuId: defaultMenu.id,
        groupId: defaultGroup.id,
        order: prev.length,
        badgePreset: 'NONE',
        isActive: true,
      },
    ]);
    onChange();
  };

  const updateAssignment = (index: number, patch: Partial<ProductNavAssignmentDto>) => {
    setAssignments((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
    onChange();
  };

  const removeAssignment = (index: number) => {
    setAssignments((prev) => prev.filter((_, idx) => idx !== index));
    onChange();
  };

  return (
    <div className="space-y-6">
      {/* Header & Global Toggle */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-black" />
            Navigation &amp; Mega Menu Assignment
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Assign this product to one or more header mega menus, groups, and optional highlight badges.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={enabledInNavigation}
            onChange={(e) => {
              setEnabledInNavigation(e.target.checked);
              onChange();
            }}
            className="rounded border-slate-300 text-black focus:ring-black"
          />
          <span className="text-xs sm:text-sm font-bold text-slate-900">
            Display in Navigation
          </span>
        </label>
      </div>

      {/* Automatic All Products Notice */}
      <div className="bg-[#FFED00]/15 border border-[#FFED00] rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-slate-800">
        <Info className="w-4 h-4 text-black shrink-0 mt-0.5" />
        <div>
          <strong>All Products Synchronization:</strong> All active and <strong>PUBLISHED</strong> products automatically appear under the <strong>All Products</strong> mega menu under their assigned category, even if no additional menu placements are configured below.
        </div>
      </div>

      {menusWithGroups.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
          No Mega Menu groups exist yet. Create main menus and submenu groups in{' '}
          <span className="font-semibold text-slate-900">Site Settings &rarr; Navigation &amp; Mega Menu</span> first.
        </div>
      ) : (
        <>
          {/* Quick Multi-Select Main Menus */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Main Menu Multi-Select</h3>
                <p className="text-xs text-slate-500">
                  Toggle main menus to quickly assign or remove this product from their mega menus.
                </p>
              </div>
              <button
                type="button"
                onClick={addAssignmentRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Placement
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {menusWithGroups.map((menu) => {
                const checked = selectedMenuIds.includes(menu.id);
                return (
                  <button
                    key={menu.id}
                    type="button"
                    onClick={() => toggleMainMenu(menu)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      checked
                        ? 'bg-[#FFED00] text-black border-black'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {menu.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detailed Assignments */}
          <div className="space-y-4">
            {assignments.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
                No optional mega menu placements configured. Select a Main Menu above or click &quot;Add Placement&quot;.
              </div>
            ) : (
              assignments.map((row, idx) => {
                const selectedMenu = menusWithGroups.find((m) => m.id === row.menuId) || menusWithGroups[0];
                const availableGroups = selectedMenu?.groups || [];
                const selectedGroup = availableGroups.find((g) => g.id === row.groupId) || availableGroups[0];
                const badgePresetMeta = BADGE_PRESETS.find((b) => b.value === (row.badgePreset || 'NONE'));

                return (
                  <div
                    key={`${row.menuId}-${row.groupId}-${idx}`}
                    className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Placement #{idx + 1}
                        </span>
                        {selectedGroup && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            <Columns className="w-3 h-3" />
                            Menu Column {selectedGroup.column} (Inherited)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAssignment(idx)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {/* Main Menu */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Main Menu
                        </label>
                        <select
                          value={row.menuId}
                          onChange={(e) => {
                            const nextMenu = menusWithGroups.find((m) => m.id === e.target.value);
                            const nextGroup = nextMenu?.groups?.[0];
                            updateAssignment(idx, {
                              menuId: e.target.value,
                              groupId: nextGroup?.id || '',
                            });
                          }}
                          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
                        >
                          {menusWithGroups.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Sub Menu / Mega Menu Group */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Sub Menu / Mega Menu Group
                        </label>
                        <select
                          value={row.groupId}
                          onChange={(e) => updateAssignment(idx, { groupId: e.target.value })}
                          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white"
                        >
                          {availableGroups.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title} (Col {g.column})
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Display Order */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Display Order
                        </label>
                        <input
                          type="number"
                          value={row.order}
                          onChange={(e) =>
                            updateAssignment(idx, { order: Number(e.target.value) || 0 })
                          }
                          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                        />
                      </div>

                      {/* Menu Display Name */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Menu Display Name
                        </label>
                        <input
                          type="text"
                          value={row.customLabel || ''}
                          onChange={(e) =>
                            updateAssignment(idx, { customLabel: e.target.value || undefined })
                          }
                          placeholder={productName || 'Product Name (default)'}
                          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    {/* Menu Badge Config */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <Tag className="w-3.5 h-3.5" />
                        Menu Badge:
                      </div>
                      <select
                        value={row.badgePreset || 'NONE'}
                        onChange={(e) => {
                          const nextPreset = e.target.value as NavBadgePreset;
                          const found = BADGE_PRESETS.find((b) => b.value === nextPreset);
                          updateAssignment(idx, {
                            badgePreset: nextPreset,
                            badgeText:
                              nextPreset === 'NONE'
                                ? undefined
                                : row.badgeText || found?.defaultText,
                            badgeBgColor: row.badgeBgColor || found?.bg,
                            badgeTextColor: row.badgeTextColor || found?.text,
                          });
                        }}
                        className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50"
                      >
                        {BADGE_PRESETS.map((b) => (
                          <option key={b.value} value={b.value}>
                            {b.label}
                          </option>
                        ))}
                      </select>

                      {row.badgePreset && row.badgePreset !== 'NONE' && (
                        <>
                          <input
                            type="text"
                            value={row.badgeText || badgePresetMeta?.defaultText || ''}
                            onChange={(e) => updateAssignment(idx, { badgeText: e.target.value })}
                            placeholder="Badge label"
                            className="w-36 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                            BG
                            <input
                              type="color"
                              value={row.badgeBgColor || badgePresetMeta?.bg || '#FFED00'}
                              onChange={(e) =>
                                updateAssignment(idx, { badgeBgColor: e.target.value })
                              }
                              className="w-6 h-6 rounded border-0 p-0 cursor-pointer"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1 text-xs text-slate-600">
                            Text
                            <input
                              type="color"
                              value={row.badgeTextColor || badgePresetMeta?.text || '#000000'}
                              onChange={(e) =>
                                updateAssignment(idx, { badgeTextColor: e.target.value })
                              }
                              className="w-6 h-6 rounded border-0 p-0 cursor-pointer"
                            />
                          </label>
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide"
                            style={{
                              backgroundColor: row.badgeBgColor || badgePresetMeta?.bg || '#FFED00',
                              color: row.badgeTextColor || badgePresetMeta?.text || '#000000',
                            }}
                          >
                            {row.badgeText || badgePresetMeta?.defaultText}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
