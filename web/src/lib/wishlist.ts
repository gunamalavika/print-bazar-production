'use client';

import { useSyncExternalStore, useCallback } from 'react';

const WISHLIST_STORAGE_KEY = 'pb2_wishlist';

// Cached snapshot in memory to maintain reference stability for useSyncExternalStore
let memoryWishlist: string[] = [];
let memoryWishlistRaw: string | null = null;
const listeners = new Set<() => void>();

function readStorage(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY) || '[]';
    if (raw !== memoryWishlistRaw) {
      memoryWishlistRaw = raw;
      const parsed = JSON.parse(raw);
      memoryWishlist = Array.isArray(parsed) ? parsed : [];
    }
    return memoryWishlist;
  } catch {
    return [];
  }
}

export function getStoredWishlist(): string[] {
  return readStorage();
}

function getSnapshot(): string[] {
  return readStorage();
}

const SERVER_SNAPSHOT: string[] = [];

function getServerSnapshot(): string[] {
  return SERVER_SNAPSHOT;
}

function subscribe(callback: () => void) {
  listeners.add(callback);

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === WISHLIST_STORAGE_KEY) {
      memoryWishlistRaw = null; // force reload on external storage event
      callback();
    }
  };

  const handleCustomEvent = () => {
    callback();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener('wishlist-updated', handleCustomEvent);
  }

  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorageEvent);
      window.removeEventListener('wishlist-updated', handleCustomEvent);
    }
  };
}

export function saveWishlist(items: string[]) {
  if (typeof window === 'undefined') return;
  try {
    const raw = JSON.stringify(items);
    memoryWishlistRaw = raw;
    memoryWishlist = items;
    localStorage.setItem(WISHLIST_STORAGE_KEY, raw);

    // Notify all useSyncExternalStore subscribers cleanly
    listeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        console.error('Error notifying wishlist subscriber:', err);
      }
    });

    // Notify other tabs or non-React listeners asynchronously
    window.dispatchEvent(new Event('wishlist-updated'));
  } catch (err) {
    console.error('Failed to save wishlist:', err);
  }
}

export function clearWishlist() {
  saveWishlist([]);
}

export function removeFromWishlist(productId: string, slug?: string) {
  const current = readStorage();
  const pNorm = (productId || '').trim().toLowerCase();
  const sNorm = (slug || '').trim().toLowerCase();
  const next = current.filter((id) => {
    const iNorm = (id || '').trim().toLowerCase();
    if (pNorm && iNorm === pNorm) return false;
    if (sNorm && iNorm === sNorm) return false;
    return true;
  });
  saveWishlist(next);
}

export function useWishlist() {
  const wishlist = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const isWishlisted = useCallback(
    (productId: string, slug?: string) => {
      const pNorm = (productId || '').trim().toLowerCase();
      const sNorm = (slug || '').trim().toLowerCase();
      return wishlist.some((item) => {
        const iNorm = (item || '').trim().toLowerCase();
        return (pNorm && iNorm === pNorm) || (sNorm && iNorm === sNorm);
      });
    },
    [wishlist]
  );

  const toggleWishlist = useCallback(
    (productId: string, slug?: string) => {
      const current = readStorage();
      const pNorm = (productId || '').trim().toLowerCase();
      const sNorm = (slug || '').trim().toLowerCase();
      const hasMatch = current.some((item) => {
        const iNorm = (item || '').trim().toLowerCase();
        return (pNorm && iNorm === pNorm) || (sNorm && iNorm === sNorm);
      });

      let next: string[];
      if (hasMatch) {
        next = current.filter((item) => {
          const iNorm = (item || '').trim().toLowerCase();
          if (pNorm && iNorm === pNorm) return false;
          if (sNorm && iNorm === sNorm) return false;
          return true;
        });
      } else {
        const toAdd = productId || slug;
        next = toAdd ? [...current, toAdd] : current;
      }
      saveWishlist(next);
    },
    []
  );

  const clearWishlistCallback = useCallback(() => {
    saveWishlist([]);
  }, []);

  const removeFromWishlistCallback = useCallback((productId: string, slug?: string) => {
    removeFromWishlist(productId, slug);
  }, []);

  return {
    wishlist,
    isWishlisted,
    toggleWishlist,
    clearWishlist: clearWishlistCallback,
    removeFromWishlist: removeFromWishlistCallback,
    wishlistCount: wishlist.length,
  };
}
