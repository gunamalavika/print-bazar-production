import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductStatus } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

export type NavMenuType = 'ALL_PRODUCTS' | 'MEGA_MENU' | 'CATEGORY_LINK' | 'CUSTOM_LINK';
export type NavBadgePreset =
  | 'NONE'
  | 'POPULAR'
  | 'RECOMMENDED'
  | 'NEW_ARRIVAL'
  | 'BEST_SELLER'
  | 'CUSTOM';

export interface NavMenuItemConfig {
  id: string;
  itemType: 'CATEGORY' | 'PRODUCT' | 'CUSTOM';
  categoryId?: string;
  productId?: string;
  customLabel?: string;
  customHref?: string;
  badgePreset?: NavBadgePreset;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  order: number;
  isActive: boolean;
}

export interface NavMenuGroupConfig {
  id: string;
  title: string;
  column: number;
  order: number;
  isActive: boolean;
  items: NavMenuItemConfig[];
}

export interface NavMainMenuConfig {
  id: string;
  name: string;
  type: NavMenuType;
  categoryId?: string;
  url?: string;
  isActive: boolean;
  order: number;
  groups: NavMenuGroupConfig[];
}

export interface NavigationConfigPayload {
  menus: NavMainMenuConfig[];
  updatedAt?: string;
}

export interface ResolvedNavItem {
  id: string;
  itemType: 'CATEGORY' | 'PRODUCT' | 'CUSTOM';
  label: string;
  href: string;
  productId?: string;
  categoryId?: string;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
}

export interface ResolvedNavGroup {
  id: string;
  title: string;
  column: number;
  order: number;
  items: ResolvedNavItem[];
}

export interface ResolvedNavMenu {
  id: string;
  name: string;
  type: NavMenuType;
  href: string;
  categoryId?: string;
  categorySlug?: string;
  groups: ResolvedNavGroup[];
}

export interface ProductNavAssignmentDto {
  menuId: string;
  groupId: string;
  order: number;
  customLabel?: string;
  badgePreset?: NavBadgePreset;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  isActive?: boolean;
}

const BADGE_PRESET_DEFAULTS: Record<
  Exclude<NavBadgePreset, 'NONE' | 'CUSTOM'>,
  { text: string; bg: string; color: string }
> = {
  POPULAR: { text: 'Popular', bg: '#FFED00', color: '#000000' },
  RECOMMENDED: { text: 'Recommended', bg: '#0F172A', color: '#FFFFFF' },
  NEW_ARRIVAL: { text: 'New Arrival', bg: '#10B981', color: '#FFFFFF' },
  BEST_SELLER: { text: 'Best Seller', bg: '#F97316', color: '#FFFFFF' },
};

function resolveBadge(item: NavMenuItemConfig): {
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
} {
  const preset = item.badgePreset || 'NONE';
  if (preset === 'NONE' && !item.badgeText?.trim()) {
    return {};
  }
  if (preset !== 'NONE' && preset !== 'CUSTOM') {
    const def = BADGE_PRESET_DEFAULTS[preset];
    return {
      badgeText: item.badgeText?.trim() || def.text,
      badgeBgColor: item.badgeBgColor || def.bg,
      badgeTextColor: item.badgeTextColor || def.color,
    };
  }
  if (!item.badgeText?.trim()) return {};
  return {
    badgeText: item.badgeText.trim(),
    badgeBgColor: item.badgeBgColor || '#FFED00',
    badgeTextColor: item.badgeTextColor || '#000000',
  };
}

@Injectable()
export class NavigationService {
  constructor(private readonly prisma: PrismaService) {}

  private getConfigFilePath(): string {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    return path.join(uploadDir, 'navigation-config.json');
  }

  private async buildInitialConfigFromDb(): Promise<NavigationConfigPayload> {
    const categories = await this.prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    const products = await this.prisma.product.findMany({
      where: { isActive: true, status: ProductStatus.PUBLISHED },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, slug: true, categoryId: true },
    });

    const rootCategories = categories.filter((c) => !c.parentId);
    const menus: NavMainMenuConfig[] = [
      {
        id: 'menu-all-products',
        name: 'All Products',
        type: 'ALL_PRODUCTS',
        url: '/products',
        isActive: true,
        order: 0,
        groups: [],
      },
    ];

    rootCategories.forEach((rootCat, idx) => {
      const subCats = categories.filter((c) => c.parentId === rootCat.id);
      const rootProds = products.filter((p) => p.categoryId === rootCat.id);
      const groups: NavMenuGroupConfig[] = [];

      if (subCats.length > 0) {
        subCats.forEach((sub, sIdx) => {
          const subProds = products.filter((p) => p.categoryId === sub.id);
          const items: NavMenuItemConfig[] = [
            {
              id: `item-cat-${sub.id}`,
              itemType: 'CATEGORY',
              categoryId: sub.id,
              order: 0,
              isActive: true,
            },
            ...subProds.map((p, pIdx) => ({
              id: `item-prod-${sub.id}-${p.id}`,
              itemType: 'PRODUCT' as const,
              productId: p.id,
              order: pIdx + 1,
              isActive: true,
            })),
          ];
          groups.push({
            id: `grp-${sub.id}`,
            title: sub.name,
            column: (sIdx % 4) + 1,
            order: sIdx,
            isActive: true,
            items,
          });
        });
      }

      if (rootProds.length > 0) {
        groups.push({
          id: `grp-root-${rootCat.id}`,
          title: subCats.length > 0 ? `Popular ${rootCat.name}` : rootCat.name,
          column: (groups.length % 4) + 1,
          order: groups.length,
          isActive: true,
          items: rootProds.map((p, pIdx) => ({
            id: `item-prod-${rootCat.id}-${p.id}`,
            itemType: 'PRODUCT' as const,
            productId: p.id,
            order: pIdx,
            isActive: true,
          })),
        });
      }

      menus.push({
        id: `menu-cat-${rootCat.id}`,
        name: rootCat.name,
        type: groups.length > 0 ? 'MEGA_MENU' : 'CATEGORY_LINK',
        categoryId: rootCat.id,
        url: `/products?category=${rootCat.slug}`,
        isActive: true,
        order: idx + 1,
        groups,
      });
    });

    return {
      menus,
      updatedAt: new Date().toISOString(),
    };
  }

  async getRawConfig(): Promise<NavigationConfigPayload> {
    const filePath = this.getConfigFilePath();
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.menus)) {
          return parsed as NavigationConfigPayload;
        }
      }
    } catch {
      // Fallback to initial seed from DB
    }

    const initial = await this.buildInitialConfigFromDb();
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  async saveRawConfig(payload: NavigationConfigPayload): Promise<NavigationConfigPayload> {
    if (!payload || !Array.isArray(payload.menus)) {
      throw new BadRequestException('Invalid navigation payload: menus array is required.');
    }

    const sanitizedMenus: NavMainMenuConfig[] = payload.menus.map((m, mIdx) => ({
      id: String(m.id || `menu-${Date.now()}-${mIdx}`),
      name: String(m.name || 'Untitled Menu').trim(),
      type: m.type || 'CUSTOM_LINK',
      categoryId: m.categoryId || undefined,
      url: m.url || undefined,
      isActive: m.isActive !== false,
      order: typeof m.order === 'number' ? m.order : mIdx,
      groups: Array.isArray(m.groups)
        ? m.groups.map((g, gIdx) => ({
            id: String(g.id || `grp-${Date.now()}-${gIdx}`),
            title: String(g.title || 'Menu Group').trim(),
            column: Math.min(4, Math.max(1, Number(g.column) || 1)),
            order: typeof g.order === 'number' ? g.order : gIdx,
            isActive: g.isActive !== false,
            items: Array.isArray(g.items)
              ? g.items.map((it, iIdx) => ({
                  id: String(it.id || `item-${Date.now()}-${iIdx}`),
                  itemType: it.itemType || 'CUSTOM',
                  categoryId: it.categoryId || undefined,
                  productId: it.productId || undefined,
                  customLabel: it.customLabel?.trim() || undefined,
                  customHref: it.customHref?.trim() || undefined,
                  badgePreset: it.badgePreset || 'NONE',
                  badgeText: it.badgeText?.trim() || undefined,
                  badgeBgColor: it.badgeBgColor || undefined,
                  badgeTextColor: it.badgeTextColor || undefined,
                  order: typeof it.order === 'number' ? it.order : iIdx,
                  isActive: it.isActive !== false,
                }))
              : [],
          }))
        : [],
    }));

    const next: NavigationConfigPayload = {
      menus: sanitizedMenus,
      updatedAt: new Date().toISOString(),
    };

    fs.writeFileSync(this.getConfigFilePath(), JSON.stringify(next, null, 2), 'utf-8');
    return next;
  }

  async getAdminNavigation() {
    const [config, categories, products] = await Promise.all([
      this.getRawConfig(),
      this.prisma.productCategory.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, parentId: true, isActive: true },
      }),
      this.prisma.product.findMany({
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, sku: true, categoryId: true, status: true, isActive: true },
      }),
    ]);

    return {
      ...config,
      categories,
      products,
    };
  }

  async getPublicNavigation(): Promise<{ menus: ResolvedNavMenu[]; updatedAt?: string }> {
    const [config, categories, products] = await Promise.all([
      this.getRawConfig(),
      this.prisma.productCategory.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, parentId: true },
      }),
      this.prisma.product.findMany({
        where: { isActive: true, status: ProductStatus.PUBLISHED },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, slug: true, categoryId: true },
      }),
    ]);

    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    const productMap = new Map(products.map((p) => [p.id, p]));

    const resolveGroupItems = (items: NavMenuItemConfig[]): ResolvedNavItem[] => {
      const resolved: ResolvedNavItem[] = [];
      const seenProductIds = new Set<string>();
      const seenCategoryIds = new Set<string>();

      const sorted = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      for (const item of sorted) {
        if (item.isActive === false) continue;
        const badge = resolveBadge(item);

        if (item.itemType === 'PRODUCT' && item.productId) {
          if (seenProductIds.has(item.productId)) continue;
          const prod = productMap.get(item.productId);
          if (!prod) continue;
          seenProductIds.add(prod.id);
          resolved.push({
            id: item.id,
            itemType: 'PRODUCT',
            productId: prod.id,
            label: item.customLabel || prod.name,
            href: `/products/${prod.slug}`,
            ...badge,
          });
        } else if (item.itemType === 'CATEGORY' && item.categoryId) {
          if (seenCategoryIds.has(item.categoryId)) continue;
          const cat = categoryMap.get(item.categoryId);
          if (!cat) continue;
          seenCategoryIds.add(cat.id);
          resolved.push({
            id: item.id,
            itemType: 'CATEGORY',
            categoryId: cat.id,
            label: item.customLabel || cat.name,
            href: `/products?category=${encodeURIComponent(cat.slug)}`,
            ...badge,
          });
        } else if (item.itemType === 'CUSTOM' && item.customLabel) {
          resolved.push({
            id: item.id,
            itemType: 'CUSTOM',
            label: item.customLabel,
            href: item.customHref || '/',
            ...badge,
          });
        }
      }
      return resolved;
    };

    const resolvedMenus: ResolvedNavMenu[] = [];
    const sortedMenus = [...config.menus]
      .filter((m) => m.isActive !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    for (const menu of sortedMenus) {
      if (menu.type === 'ALL_PRODUCTS') {
        // 1. Resolve any explicitly configured groups under All Products
        const configuredGroups: ResolvedNavGroup[] = [];
        const coveredProductIds = new Set<string>();

        const sortedGroups = [...(menu.groups || [])]
          .filter((g) => g.isActive !== false)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        for (const grp of sortedGroups) {
          const items = resolveGroupItems(grp.items || []);
          if (items.length === 0) continue;
          items.forEach((it) => {
            if (it.productId) coveredProductIds.add(it.productId);
          });
          configuredGroups.push({
            id: grp.id,
            title: grp.title,
            column: grp.column || 1,
            order: grp.order ?? 0,
            items,
          });
        }

        // 2. Automatically synchronize ALL active & published products grouped by category
        const autoGroups: ResolvedNavGroup[] = [];
        const rootCats = categories.filter((c) => !c.parentId);
        let colIdx = configuredGroups.length;

        for (const rootCat of rootCats) {
          const subCatIds = new Set(
            categories.filter((c) => c.parentId === rootCat.id).map((c) => c.id),
          );
          const catProducts = products.filter(
            (p) =>
              (p.categoryId === rootCat.id || subCatIds.has(p.categoryId)) &&
              !coveredProductIds.has(p.id),
          );

          if (catProducts.length === 0) continue;

          const items: ResolvedNavItem[] = catProducts.map((p) => {
            coveredProductIds.add(p.id);
            return {
              id: `auto-all-${rootCat.id}-${p.id}`,
              itemType: 'PRODUCT',
              productId: p.id,
              label: p.name,
              href: `/products/${p.slug}`,
            };
          });

          autoGroups.push({
            id: `auto-grp-${rootCat.id}`,
            title: rootCat.name,
            column: (colIdx % 4) + 1,
            order: 100 + colIdx,
            items,
          });
          colIdx++;
        }

        // Any remaining active published products whose category is inactive/unassigned
        const remainingProds = products.filter((p) => !coveredProductIds.has(p.id));
        if (remainingProds.length > 0) {
          autoGroups.push({
            id: 'auto-grp-other',
            title: 'More Products',
            column: (colIdx % 4) + 1,
            order: 100 + colIdx,
            items: remainingProds.map((p) => ({
              id: `auto-all-other-${p.id}`,
              itemType: 'PRODUCT',
              productId: p.id,
              label: p.name,
              href: `/products/${p.slug}`,
            })),
          });
        }

        resolvedMenus.push({
          id: menu.id,
          name: menu.name,
          type: 'ALL_PRODUCTS',
          href: menu.url || '/products',
          groups: [...configuredGroups, ...autoGroups],
        });
      } else if (menu.type === 'MEGA_MENU') {
        const resolvedGroups: ResolvedNavGroup[] = [];
        const sortedGroups = [...(menu.groups || [])]
          .filter((g) => g.isActive !== false)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        for (const grp of sortedGroups) {
          const items = resolveGroupItems(grp.items || []);
          if (items.length === 0) continue;
          resolvedGroups.push({
            id: grp.id,
            title: grp.title,
            column: grp.column || 1,
            order: grp.order ?? 0,
            items,
          });
        }

        const linkedCat = menu.categoryId ? categoryMap.get(menu.categoryId) : undefined;
        const href = linkedCat
          ? `/products?category=${encodeURIComponent(linkedCat.slug)}`
          : menu.url || '/products';

        resolvedMenus.push({
          id: menu.id,
          name: menu.name,
          type: 'MEGA_MENU',
          href,
          categoryId: linkedCat?.id,
          categorySlug: linkedCat?.slug,
          groups: resolvedGroups,
        });
      } else if (menu.type === 'CATEGORY_LINK') {
        const linkedCat = menu.categoryId ? categoryMap.get(menu.categoryId) : undefined;
        if (!linkedCat && !menu.url) continue;
        resolvedMenus.push({
          id: menu.id,
          name: menu.name,
          type: 'CATEGORY_LINK',
          href: linkedCat ? `/products?category=${encodeURIComponent(linkedCat.slug)}` : menu.url || '/products',
          categoryId: linkedCat?.id,
          categorySlug: linkedCat?.slug,
          groups: [],
        });
      } else {
        resolvedMenus.push({
          id: menu.id,
          name: menu.name,
          type: 'CUSTOM_LINK',
          href: menu.url || '/',
          groups: [],
        });
      }
    }

    return {
      menus: resolvedMenus,
      updatedAt: config.updatedAt,
    };
  }

  async getProductNavigationAssignments(productId: string) {
    const config = await this.getRawConfig();
    const assignments: ProductNavAssignmentDto[] = [];

    for (const menu of config.menus) {
      for (const grp of menu.groups || []) {
        const match = (grp.items || []).find(
          (it) => it.itemType === 'PRODUCT' && it.productId === productId,
        );
        if (match) {
          assignments.push({
            menuId: menu.id,
            groupId: grp.id,
            order: match.order ?? 0,
            customLabel: match.customLabel,
            badgePreset: match.badgePreset || 'NONE',
            badgeText: match.badgeText,
            badgeBgColor: match.badgeBgColor,
            badgeTextColor: match.badgeTextColor,
            isActive: match.isActive !== false,
          });
        }
      }
    }

    return {
      productId,
      enabledInNavigation: assignments.some((a) => a.isActive !== false),
      assignments,
    };
  }

  async saveProductNavigationAssignments(
    productId: string,
    payload: { enabledInNavigation: boolean; assignments: ProductNavAssignmentDto[] },
  ) {
    const config = await this.getRawConfig();
    const enabled = payload.enabledInNavigation !== false;
    const incoming = Array.isArray(payload.assignments) ? payload.assignments : [];

    // Remove existing product entries for this productId across all groups
    const nextMenus = config.menus.map((menu) => ({
      ...menu,
      groups: (menu.groups || []).map((grp) => ({
        ...grp,
        items: (grp.items || []).filter(
          (it) => !(it.itemType === 'PRODUCT' && it.productId === productId),
        ),
      })),
    }));

    if (enabled && incoming.length > 0) {
      for (const assign of incoming) {
        const targetMenu = nextMenus.find((m) => m.id === assign.menuId);
        if (!targetMenu) continue;
        const targetGroup = (targetMenu.groups || []).find((g) => g.id === assign.groupId);
        if (!targetGroup) continue;

        // Prevent duplicate product in the same group
        const alreadyInGroup = targetGroup.items.some(
          (it) => it.itemType === 'PRODUCT' && it.productId === productId,
        );
        if (alreadyInGroup) continue;

        targetGroup.items.push({
          id: `item-prod-${targetGroup.id}-${productId}`,
          itemType: 'PRODUCT',
          productId,
          customLabel: assign.customLabel?.trim() || undefined,
          badgePreset: assign.badgePreset || 'NONE',
          badgeText: assign.badgeText?.trim() || undefined,
          badgeBgColor: assign.badgeBgColor || undefined,
          badgeTextColor: assign.badgeTextColor || undefined,
          order: typeof assign.order === 'number' ? assign.order : targetGroup.items.length,
          isActive: assign.isActive !== false,
        });
      }
    }

    await this.saveRawConfig({ menus: nextMenus });
    return this.getProductNavigationAssignments(productId);
  }
}
