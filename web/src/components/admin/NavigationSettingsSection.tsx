'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  api,
  AdminNavCategoryOption,
  AdminNavProductOption,
  NavBadgePreset,
  NavMainMenuConfig,
  NavMenuGroupConfig,
  NavMenuItemConfig,
  NavMenuType,
} from '@/lib/api';
import {
  Plus,
  Trash2,
  GripVertical,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Columns,
  FolderTree,
  Package,
  Link as LinkIcon,
  Layers,
  Tag,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

const BADGE_PRESETS: Array<{
  value: NavBadgePreset;
  label: string;
  defaultText: string;
  bg: string;
  text: string;
}> = [
  { value: 'NONE', label: 'No Badge', defaultText: '', bg: '#FFED00', text: '#000000' },
  { value: 'POPULAR', label: 'Popular', defaultText: 'Popular', bg: '#FFED00', text: '#000000' },
  { value: 'RECOMMENDED', label: 'Recommended', defaultText: 'Recommended', bg: '#000000', text: '#FFED00' },
  { value: 'NEW_ARRIVAL', label: 'New Arrival', defaultText: 'New Arrival', bg: '#16A34A', text: '#FFFFFF' },
  { value: 'BEST_SELLER', label: 'Best Seller', defaultText: 'Best Seller', bg: '#EA580C', text: '#FFFFFF' },
  { value: 'CUSTOM', label: 'Custom Badge', defaultText: 'Featured', bg: '#2563EB', text: '#FFFFFF' },
];

const MENU_TYPE_OPTIONS: Array<{ value: NavMenuType; label: string; hint: string }> = [
  { value: 'ALL_PRODUCTS', label: 'All Products (Auto-Synced)', hint: 'Automatically lists all active & published products grouped by category' },
  { value: 'MEGA_MENU', label: 'Mega Menu (Multi-Column)', hint: 'Full-width multi-column dropdown with custom groups, categories & products' },
  { value: 'CATEGORY_LINK', label: 'Category Link', hint: 'Direct link to a category page (can also include dropdown groups)' },
  { value: 'CUSTOM_LINK', label: 'Custom Link', hint: 'Direct link to any custom URL path or external page' },
];

function createUid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function NavigationSettingsSection() {
  const [menus, setMenus] = useState<NavMainMenuConfig[]>([]);
  const [categories, setCategories] = useState<AdminNavCategoryOption[]>([]);
  const [products, setProducts] = useState<AdminNavProductOption[]>([]);
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [draggedMenuIndex, setDraggedMenuIndex] = useState<number | null>(null);
  const [draggedItemState, setDraggedItemState] = useState<{ groupId: string; index: number } | null>(null);
  const [searchProductQuery, setSearchProductQuery] = useState('');

  const loadNavigation = async () => {
    try {
      setLoading(true);
      const res = await api.adminGetNavigation();
      const sortedMenus = [...(res.menus || [])].sort((a, b) => a.order - b.order);
      setMenus(sortedMenus);
      setCategories(res.categories || []);
      setProducts(res.products || []);
      if (sortedMenus.length > 0 && (!selectedMenuId || !sortedMenus.some((m) => m.id === selectedMenuId))) {
        setSelectedMenuId(sortedMenus[0].id);
      }
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Failed to load navigation configuration' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNavigation();
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const selectedMenu = useMemo(
    () => menus.find((m) => m.id === selectedMenuId) || null,
    [menus, selectedMenuId],
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories],
  );

  const activeProducts = useMemo(() => {
    const q = searchProductQuery.trim().toLowerCase();
    return products
      .filter((p) => p.isActive && p.status === 'PUBLISHED')
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }, [products, searchProductQuery]);

  const handleSave = async () => {
    try {
      setSaving(true);
      const normalized = menus.map((menu, mIdx) => ({
        ...menu,
        order: mIdx,
        groups: (menu.groups || []).map((grp, gIdx) => ({
          ...grp,
          order: grp.order ?? gIdx,
          items: (grp.items || []).map((item, iIdx) => ({
            ...item,
            order: iIdx,
          })),
        })),
      }));
      const res = await api.adminUpdateNavigation(normalized);
      setMenus([...(res.menus || [])].sort((a, b) => a.order - b.order));
      window.dispatchEvent(new CustomEvent('pb_navigation_updated'));
      showToast('success', 'Header navigation & mega menu saved and published.');
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to save navigation configuration');
    } finally {
      setSaving(false);
    }
  };

  // Main Menu Handlers
  const addMainMenu = () => {
    const newMenu: NavMainMenuConfig = {
      id: createUid('menu'),
      name: 'New Menu',
      type: 'MEGA_MENU',
      isActive: true,
      order: menus.length,
      groups: [],
    };
    setMenus((prev) => [...prev, newMenu]);
    setSelectedMenuId(newMenu.id);
  };

  const updateMenu = (menuId: string, patch: Partial<NavMainMenuConfig>) => {
    setMenus((prev) => prev.map((m) => (m.id === menuId ? { ...m, ...patch } : m)));
  };

  const deleteMenu = (menuId: string) => {
    setMenus((prev) => {
      const next = prev.filter((m) => m.id !== menuId).map((m, idx) => ({ ...m, order: idx }));
      if (selectedMenuId === menuId) {
        setSelectedMenuId(next[0]?.id || null);
      }
      return next;
    });
  };

  const moveMainMenu = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= menus.length) return;
    const copy = [...menus];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setMenus(copy.map((m, i) => ({ ...m, order: i })));
  };

  const handleMenuDrop = (targetIndex: number) => {
    if (draggedMenuIndex === null || draggedMenuIndex === targetIndex) {
      setDraggedMenuIndex(null);
      return;
    }
    const copy = [...menus];
    const [removed] = copy.splice(draggedMenuIndex, 1);
    copy.splice(targetIndex, 0, removed);
    setMenus(copy.map((m, i) => ({ ...m, order: i })));
    setDraggedMenuIndex(null);
  };

  // Group Handlers
  const addGroup = (menuId: string, column = 1) => {
    const targetMenu = menus.find((m) => m.id === menuId);
    const nextOrder = targetMenu ? targetMenu.groups.length : 0;
    const newGroup: NavMenuGroupConfig = {
      id: createUid('grp'),
      title: 'New Menu Group',
      column,
      order: nextOrder,
      isActive: true,
      items: [],
    };
    setMenus((prev) =>
      prev.map((m) => (m.id === menuId ? { ...m, groups: [...m.groups, newGroup] } : m)),
    );
  };

  const updateGroup = (menuId: string, groupId: string, patch: Partial<NavMenuGroupConfig>) => {
    setMenus((prev) =>
      prev.map((m) =>
        m.id === menuId
          ? {
              ...m,
              groups: m.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)),
            }
          : m,
      ),
    );
  };

  const deleteGroup = (menuId: string, groupId: string) => {
    setMenus((prev) =>
      prev.map((m) =>
        m.id === menuId
          ? { ...m, groups: m.groups.filter((g) => g.id !== groupId) }
          : m,
      ),
    );
  };

  // Group Item Handlers
  const addItemToGroup = (
    menuId: string,
    groupId: string,
    itemType: 'CATEGORY' | 'PRODUCT' | 'CUSTOM',
  ) => {
    const newItem: NavMenuItemConfig = {
      id: createUid('item'),
      itemType,
      categoryId: itemType === 'CATEGORY' ? activeCategories[0]?.id : undefined,
      productId: itemType === 'PRODUCT' ? activeProducts[0]?.id : undefined,
      customLabel: itemType === 'CUSTOM' ? 'Custom Link' : undefined,
      customHref: itemType === 'CUSTOM' ? '/products' : undefined,
      badgePreset: 'NONE',
      order: 0,
      isActive: true,
    };

    setMenus((prev) =>
      prev.map((m) => {
        if (m.id !== menuId) return m;
        return {
          ...m,
          groups: m.groups.map((g) => {
            if (g.id !== groupId) return g;
            const nextItems = [...g.items, { ...newItem, order: g.items.length }];
            return { ...g, items: nextItems };
          }),
        };
      }),
    );
  };

  const updateItemInGroup = (
    menuId: string,
    groupId: string,
    itemId: string,
    patch: Partial<NavMenuItemConfig>,
  ) => {
    setMenus((prev) =>
      prev.map((m) =>
        m.id === menuId
          ? {
              ...m,
              groups: m.groups.map((g) =>
                g.id === groupId
                  ? {
                      ...g,
                      items: g.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
                    }
                  : g,
              ),
            }
          : m,
      ),
    );
  };

  const deleteItemFromGroup = (menuId: string, groupId: string, itemId: string) => {
    setMenus((prev) =>
      prev.map((m) =>
        m.id === menuId
          ? {
              ...m,
              groups: m.groups.map((g) =>
                g.id === groupId
                  ? {
                      ...g,
                      items: g.items
                        .filter((it) => it.id !== itemId)
                        .map((it, idx) => ({ ...it, order: idx })),
                    }
                  : g,
              ),
            }
          : m,
      ),
    );
  };

  const moveItemInGroup = (
    menuId: string,
    groupId: string,
    fromIdx: number,
    toIdx: number,
  ) => {
    setMenus((prev) =>
      prev.map((m) => {
        if (m.id !== menuId) return m;
        return {
          ...m,
          groups: m.groups.map((g) => {
            if (g.id !== groupId) return g;
            if (toIdx < 0 || toIdx >= g.items.length) return g;
            const copy = [...g.items];
            const [moved] = copy.splice(fromIdx, 1);
            copy.splice(toIdx, 0, moved);
            return { ...g, items: copy.map((it, i) => ({ ...it, order: i })) };
          }),
        };
      }),
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-12 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-black mr-2" />
        <span className="text-sm font-medium text-gray-600">Loading navigation configuration...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-black" />
            Navigation & Mega Menu Management
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Configure global header menus, multi-column mega menu groups, badges, and product placements. Changes reflect immediately on desktop and mobile.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={loadNavigation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FFED00] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#e5d500] disabled:opacity-60 transition-colors shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save & Publish Navigation'}
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium border ${
            toast.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Main Menus List (Drag & Drop Reorder) */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Main Navigation Menus</h3>
              <p className="text-[11px] text-gray-500">Drag rows or use arrows to reorder</p>
            </div>
            <button
              type="button"
              onClick={addMainMenu}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-black text-white text-xs font-semibold hover:bg-gray-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Menu
            </button>
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {menus.length === 0 && (
              <div className="text-center py-8 text-xs text-gray-400">
                No main menus configured. Click &quot;Add Menu&quot; to create one.
              </div>
            )}
            {menus.map((menu, index) => {
              const isSelected = menu.id === selectedMenuId;
              return (
                <div
                  key={menu.id}
                  draggable
                  onDragStart={() => setDraggedMenuIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleMenuDrop(index)}
                  onClick={() => setSelectedMenuId(menu.id)}
                  className={`group rounded-xl border p-3 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-black bg-[#FFED00]/15 shadow-sm'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  } ${!menu.isActive ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-4 h-4 text-gray-400 shrink-0 cursor-grab" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-gray-900 truncate">{menu.name}</div>
                        <div className="text-[11px] text-gray-500 flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                            {menu.type.replace('_', ' ')}
                          </span>
                          <span>• {menu.groups?.length || 0} groups</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveMainMenu(index, -1)}
                        disabled={index === 0}
                        className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMainMenu(index, 1)}
                        disabled={index === menus.length - 1}
                        className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMenu(menu.id, { isActive: !menu.isActive })}
                        className={`p-1 rounded ${menu.isActive ? 'text-emerald-600 hover:bg-emerald-50' : 'text-gray-400 hover:bg-gray-100'}`}
                        title={menu.isActive ? 'Disable Menu' : 'Enable Menu'}
                      >
                        {menu.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMenu(menu.id)}
                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                        title="Delete Menu"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Menu Configuration + Mega Menu Groups */}
        <div className="lg:col-span-8 space-y-6">
          {!selectedMenu ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center text-sm text-gray-500">
              Select a main menu on the left or create a new one to configure its settings and mega menu groups.
            </div>
          ) : (
            <>
              {/* Main Menu Details Card */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h3 className="text-sm font-bold text-gray-900">
                    Configure Menu: <span className="text-black underline decoration-[#FFED00] decoration-2">{selectedMenu.name}</span>
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedMenu.isActive}
                      onChange={(e) => updateMenu(selectedMenu.id, { isActive: e.target.checked })}
                      className="rounded border-gray-300 text-black focus:ring-black"
                    />
                    Active & Published
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Menu Name *</label>
                    <input
                      type="text"
                      value={selectedMenu.name}
                      onChange={(e) => updateMenu(selectedMenu.id, { name: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
                      placeholder="e.g. All Products, Business Cards, Marketing"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Menu Type</label>
                    <select
                      value={selectedMenu.type}
                      onChange={(e) => updateMenu(selectedMenu.id, { type: e.target.value as NavMenuType })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black bg-white"
                    >
                      {MENU_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-500 mt-1">
                      {MENU_TYPE_OPTIONS.find((o) => o.value === selectedMenu.type)?.hint}
                    </p>
                  </div>

                  {(selectedMenu.type === 'CATEGORY_LINK' || selectedMenu.type === 'MEGA_MENU') && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Linked Category {selectedMenu.type === 'MEGA_MENU' ? '(Optional)' : '*'}
                      </label>
                      <select
                        value={selectedMenu.categoryId || ''}
                        onChange={(e) => updateMenu(selectedMenu.id, { categoryId: e.target.value || undefined })}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black bg-white"
                      >
                        <option value="">-- Select Category --</option>
                        {activeCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name} (/{cat.slug})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Destination URL {selectedMenu.type === 'CUSTOM_LINK' ? '*' : '(Optional Override)'}
                    </label>
                    <input
                      type="text"
                      value={selectedMenu.url || ''}
                      onChange={(e) => updateMenu(selectedMenu.id, { url: e.target.value || undefined })}
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-black"
                      placeholder={selectedMenu.type === 'ALL_PRODUCTS' ? '/products' : '/products?category=...'}
                    />
                  </div>
                </div>
              </div>

              {/* Sub Menu / Mega Menu Groups Section */}
              <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gray-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Columns className="w-4 h-4 text-black" />
                      Sub Menu & Mega Menu Groups
                    </h3>
                    <p className="text-xs text-gray-500">
                      {selectedMenu.type === 'ALL_PRODUCTS'
                        ? 'All Products automatically syncs active/published products by category. You can also add featured custom groups below.'
                        : 'Organize dropdown links into columns (1–4). Empty or disabled groups are hidden on the storefront.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={searchProductQuery}
                      onChange={(e) => setSearchProductQuery(e.target.value)}
                      placeholder="Filter product picker..."
                      className="px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-black w-44"
                    />
                    <button
                      type="button"
                      onClick={() => addGroup(selectedMenu.id, 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFED00] text-black text-xs font-bold hover:bg-[#e5d500] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Group
                    </button>
                  </div>
                </div>

                {selectedMenu.groups.length === 0 ? (
                  <div className="border border-dashed border-gray-300 rounded-xl p-8 text-center text-xs text-gray-500">
                    No custom groups in this menu yet. Click &quot;Add Group&quot; to create a column group.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[...selectedMenu.groups]
                      .sort((a, b) => a.column - b.column || a.order - b.order)
                      .map((group) => (
                        <div
                          key={group.id}
                          className={`rounded-xl border p-4 space-y-3 ${
                            group.isActive ? 'border-gray-200 bg-gray-50/50' : 'border-gray-200 bg-gray-100/70 opacity-70'
                          }`}
                        >
                          {/* Group Header Controls */}
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
                              <input
                                type="text"
                                value={group.title}
                                onChange={(e) =>
                                  updateGroup(selectedMenu.id, group.id, { title: e.target.value })
                                }
                                className="px-3 py-1.5 text-sm font-bold text-gray-900 bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-black min-w-[180px]"
                                placeholder="Group Heading"
                              />

                              <div className="inline-flex items-center gap-1 bg-white border border-gray-300 rounded-lg px-2 py-1">
                                <span className="text-[11px] font-semibold text-gray-500">Col:</span>
                                <button
                                  type="button"
                                  disabled={group.column <= 1}
                                  onClick={() =>
                                    updateGroup(selectedMenu.id, group.id, {
                                      column: Math.max(1, group.column - 1),
                                    })
                                  }
                                  className="p-0.5 text-gray-500 hover:text-black disabled:opacity-30"
                                  title="Move Left Column"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                                <select
                                  value={group.column}
                                  onChange={(e) =>
                                    updateGroup(selectedMenu.id, group.id, {
                                      column: Number(e.target.value),
                                    })
                                  }
                                  className="text-xs font-bold text-gray-900 bg-transparent focus:outline-none"
                                >
                                  <option value={1}>1</option>
                                  <option value={2}>2</option>
                                  <option value={3}>3</option>
                                  <option value={4}>4</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={group.column >= 4}
                                  onClick={() =>
                                    updateGroup(selectedMenu.id, group.id, {
                                      column: Math.min(4, group.column + 1),
                                    })
                                  }
                                  className="p-0.5 text-gray-500 hover:text-black disabled:opacity-30"
                                  title="Move Right Column"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="inline-flex items-center gap-1 bg-white border border-gray-300 rounded-lg px-2 py-1">
                                <span className="text-[11px] font-semibold text-gray-500">Order:</span>
                                <input
                                  type="number"
                                  value={group.order}
                                  onChange={(e) =>
                                    updateGroup(selectedMenu.id, group.id, {
                                      order: Number(e.target.value) || 0,
                                    })
                                  }
                                  className="w-12 text-xs font-bold text-gray-900 focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateGroup(selectedMenu.id, group.id, { isActive: !group.isActive })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                  group.isActive
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-white text-gray-500 border-gray-300'
                                }`}
                              >
                                {group.isActive ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                {group.isActive ? 'Enabled' : 'Disabled'}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteGroup(selectedMenu.id, group.id)}
                                className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                                title="Delete Group"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Group Items */}
                          <div className="space-y-2">
                            {group.items.map((item, itemIdx) => {
                              const presetMeta = BADGE_PRESETS.find((b) => b.value === (item.badgePreset || 'NONE'));
                              return (
                                <div
                                  key={item.id}
                                  draggable
                                  onDragStart={() => setDraggedItemState({ groupId: group.id, index: itemIdx })}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={() => {
                                    if (
                                      draggedItemState &&
                                      draggedItemState.groupId === group.id &&
                                      draggedItemState.index !== itemIdx
                                    ) {
                                      moveItemInGroup(
                                        selectedMenu.id,
                                        group.id,
                                        draggedItemState.index,
                                        itemIdx,
                                      );
                                    }
                                    setDraggedItemState(null);
                                  }}
                                  className={`bg-white border rounded-lg p-2.5 flex flex-col gap-2 ${
                                    item.isActive ? 'border-gray-200' : 'border-gray-200 opacity-55'
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <GripVertical className="w-4 h-4 text-gray-400 cursor-grab shrink-0" />

                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-gray-100 text-gray-700 shrink-0">
                                      {item.itemType === 'CATEGORY' && <FolderTree className="w-3 h-3" />}
                                      {item.itemType === 'PRODUCT' && <Package className="w-3 h-3" />}
                                      {item.itemType === 'CUSTOM' && <LinkIcon className="w-3 h-3" />}
                                      {item.itemType}
                                    </span>

                                    {item.itemType === 'CATEGORY' && (
                                      <select
                                        value={item.categoryId || ''}
                                        onChange={(e) =>
                                          updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                            categoryId: e.target.value,
                                          })
                                        }
                                        className="flex-1 min-w-[180px] px-2.5 py-1 text-xs border border-gray-300 rounded-lg bg-white"
                                      >
                                        <option value="">-- Select Category --</option>
                                        {activeCategories.map((c) => (
                                          <option key={c.id} value={c.id}>
                                            {c.name}
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {item.itemType === 'PRODUCT' && (
                                      <select
                                        value={item.productId || ''}
                                        onChange={(e) =>
                                          updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                            productId: e.target.value,
                                          })
                                        }
                                        className="flex-1 min-w-[200px] px-2.5 py-1 text-xs border border-gray-300 rounded-lg bg-white"
                                      >
                                        <option value="">-- Select Product --</option>
                                        {activeProducts.map((p) => (
                                          <option key={p.id} value={p.id}>
                                            {p.name} ({p.sku})
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {item.itemType === 'CUSTOM' && (
                                      <input
                                        type="text"
                                        value={item.customHref || ''}
                                        onChange={(e) =>
                                          updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                            customHref: e.target.value,
                                          })
                                        }
                                        placeholder="URL e.g. /products?category=..."
                                        className="flex-1 min-w-[160px] px-2.5 py-1 text-xs border border-gray-300 rounded-lg"
                                      />
                                    )}

                                    <input
                                      type="text"
                                      value={item.customLabel || ''}
                                      onChange={(e) =>
                                        updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                          customLabel: e.target.value || undefined,
                                        })
                                      }
                                      placeholder="Custom Display Label (optional)"
                                      className="w-44 px-2.5 py-1 text-xs border border-gray-300 rounded-lg"
                                    />

                                    <div className="flex items-center gap-1 ml-auto">
                                      <button
                                        type="button"
                                        disabled={itemIdx === 0}
                                        onClick={() =>
                                          moveItemInGroup(selectedMenu.id, group.id, itemIdx, itemIdx - 1)
                                        }
                                        className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                                        title="Move Up"
                                      >
                                        <ChevronUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={itemIdx === group.items.length - 1}
                                        onClick={() =>
                                          moveItemInGroup(selectedMenu.id, group.id, itemIdx, itemIdx + 1)
                                        }
                                        className="p-1 text-gray-400 hover:text-black disabled:opacity-30"
                                        title="Move Down"
                                      >
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                            isActive: !item.isActive,
                                          })
                                        }
                                        className={`p-1 rounded ${
                                          item.isActive ? 'text-emerald-600' : 'text-gray-400'
                                        }`}
                                        title={item.isActive ? 'Disable Item' : 'Enable Item'}
                                      >
                                        {item.isActive ? (
                                          <Eye className="w-3.5 h-3.5" />
                                        ) : (
                                          <EyeOff className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          deleteItemFromGroup(selectedMenu.id, group.id, item.id)
                                        }
                                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                                        title="Remove Item"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Optional Badge Row */}
                                  <div className="flex flex-wrap items-center gap-2 pl-6 pt-1 border-t border-gray-100">
                                    <Tag className="w-3 h-3 text-gray-400" />
                                    <select
                                      value={item.badgePreset || 'NONE'}
                                      onChange={(e) => {
                                        const nextPreset = e.target.value as NavBadgePreset;
                                        const found = BADGE_PRESETS.find((b) => b.value === nextPreset);
                                        updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                          badgePreset: nextPreset,
                                          badgeText:
                                            nextPreset === 'NONE'
                                              ? undefined
                                              : item.badgeText || found?.defaultText,
                                          badgeBgColor: item.badgeBgColor || found?.bg,
                                          badgeTextColor: item.badgeTextColor || found?.text,
                                        });
                                      }}
                                      className="px-2 py-0.5 text-[11px] border border-gray-200 rounded bg-gray-50"
                                    >
                                      {BADGE_PRESETS.map((b) => (
                                        <option key={b.value} value={b.value}>
                                          {b.label}
                                        </option>
                                      ))}
                                    </select>

                                    {(item.badgePreset && item.badgePreset !== 'NONE') && (
                                      <>
                                        <input
                                          type="text"
                                          value={item.badgeText || presetMeta?.defaultText || ''}
                                          onChange={(e) =>
                                            updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                              badgeText: e.target.value,
                                            })
                                          }
                                          placeholder="Badge text"
                                          className="w-28 px-2 py-0.5 text-[11px] border border-gray-200 rounded"
                                        />
                                        <label className="inline-flex items-center gap-1 text-[10px] text-gray-500">
                                          BG
                                          <input
                                            type="color"
                                            value={item.badgeBgColor || presetMeta?.bg || '#FFED00'}
                                            onChange={(e) =>
                                              updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                                badgeBgColor: e.target.value,
                                              })
                                            }
                                            className="w-5 h-5 rounded border-0 p-0 cursor-pointer"
                                          />
                                        </label>
                                        <label className="inline-flex items-center gap-1 text-[10px] text-gray-500">
                                          Text
                                          <input
                                            type="color"
                                            value={item.badgeTextColor || presetMeta?.text || '#000000'}
                                            onChange={(e) =>
                                              updateItemInGroup(selectedMenu.id, group.id, item.id, {
                                                badgeTextColor: e.target.value,
                                              })
                                            }
                                            className="w-5 h-5 rounded border-0 p-0 cursor-pointer"
                                          />
                                        </label>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Add Item Buttons */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => addItemToGroup(selectedMenu.id, group.id, 'PRODUCT')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:border-black hover:text-black"
                            >
                              <Plus className="w-3 h-3" />
                              Assign Product
                            </button>
                            <button
                              type="button"
                              onClick={() => addItemToGroup(selectedMenu.id, group.id, 'CATEGORY')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:border-black hover:text-black"
                            >
                              <Plus className="w-3 h-3" />
                              Assign Category
                            </button>
                            <button
                              type="button"
                              onClick={() => addItemToGroup(selectedMenu.id, group.id, 'CUSTOM')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-gray-300 text-xs font-semibold text-gray-700 hover:border-black hover:text-black"
                            >
                              <Plus className="w-3 h-3" />
                              Add Custom Link
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
