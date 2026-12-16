'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CreditCard,
  Building,
  Truck,
  Store,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowRight,
  Printer,
  ChevronRight,
  ShoppingBag,
  MapPin,
  Phone,
  Mail,
  Clock,
  Navigation,
} from 'lucide-react';
import {
  RiLoader4Line,
  RiLock2Line,
  RiShieldCheckLine,
  RiAlertLine,
  RiUser3Line,
  RiShoppingBag3Line,
  RiSparklingFill,
  RiCheckboxCircleLine,
  RiPaletteLine,
  RiMagicLine,
  RiFileList3Line,
  RiInformationLine,
  RiCheckLine,
} from 'react-icons/ri';
import { formatCurrency, getEstimatedDeliveryText } from '@/lib/utils';
import {
  api,
  ShippingTaxCalculationResult,
  CustomerAddress,
  getCustomerAddresses,
  createCustomerAddress,
} from '@/lib/api';
import { validateDesignBrief } from '@/components/design/CommonDesignBriefForm';
import { useAuth } from '@/lib/auth-context';
import { CustomerAuthModal } from '@/components/auth/CustomerAuthModal';
import { Button, Input, Badge } from '@/components/ui';

export interface CheckoutCartItem {
  cartItemId?: string;
  productId?: string;
  productName: string;
  jobName?: string | null;
  sku: string;
  quantity: number;
  paymentMode?: 'FULL' | 'SPLIT_50';
  advanceAmount?: number;
  balanceAmount?: number;
  fieldValues?: Record<string, any>;
  specificationsSnapshot?: Record<string, any>;
  specifications?: Record<string, any>;
  options?: any[];
  selectedOptionsSummary?: Array<{
    fieldLabel?: string;
    optionLabel?: string;
    value?: string;
    optionName?: string;
    valueName?: string;
    priceModifier?: number;
  }>;
  variantLines?: Array<{
    combination: Record<string, string>;
    quantity: number;
    unitPrice?: number;
    lineSubtotal?: number;
  }>;
  quote?: {
    subtotal?: number;
    totalTax?: number;
    estimatedShipping?: number;
    grandTotal?: number;
    unitPrice?: number;
    variantLines?: any[];
    productionDays?: number;
  };
  artworkFile?: any;
  artworkFiles?: any;
  artworkUrl?: string;
  artworkStorageKey?: string;
  artworkConfig?: any;
  artworkRequired?: boolean;
  referenceImage?: any;
  referenceImageUrl?: string;
  selectedDesignService?: boolean;
  hasDesignService?: boolean;
  designBrief?: any;
  designNotes?: string;
  customerNotes?: string;
  totalPrice?: number;
  subtotal?: number;
  unitPrice?: number;
  designServiceFee?: number;
  artworkFee?: number;
  personalization?: any;
  productionDays?: number;
  shippingPincode?: string;
  shippingFee?: number;
  shippingSnapshot?: any;
}

/**
 * Extracts human-readable specifications and choices from a cart item
 */
function getItemSpecifications(item: CheckoutCartItem): Array<{ label: string; value: string }> {
  const specs: Array<{ label: string; value: string }> = [];

  // 1. Try selectedOptionsSummary (clean user-visible summary from product configurator)
  if (item.selectedOptionsSummary && Array.isArray(item.selectedOptionsSummary)) {
    for (const opt of item.selectedOptionsSummary) {
      const lbl = opt.fieldLabel || opt.optionName || '';
      const rawVal = opt.optionLabel || opt.value || opt.valueName || '';
      if (lbl && rawVal) {
        specs.push({
          label: lbl,
          value: String(rawVal),
        });
      }
    }
  }

  // 2. If empty, fallback to specificationsSnapshot or specifications
  if (specs.length === 0) {
    const rawObj = item.specificationsSnapshot || item.specifications || item.fieldValues || {};
    for (const [k, v] of Object.entries(rawObj)) {
      if (v === undefined || v === null || v === '') continue;
      if (['productId', 'id', '_id', 'quote', 'artworkFiles', 'artworkFile', 'artworkConfig', 'personalization'].includes(k)) continue;
      if (typeof v === 'object') continue;
      specs.push({
        label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        value: String(v),
      });
    }
  }

  return specs;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();

  const [cartItems, setCartItems] = useState<CheckoutCartItem[]>([]);
  // Backward-compatible reference to primary item
  const cart = cartItems[0] || null;

  const [paymentMode, setPaymentMode] = useState<'FULL' | 'SPLIT_50'>('FULL');

  const [customerDetails, setCustomerDetails] = useState({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    gstin: '',
  });

  const [deliveryMethod, setDeliveryMethod] = useState<'COURIER' | 'STORE_PICKUP'>('COURIER');

  const [shippingAddress, setShippingAddress] = useState({
    contactName: '',
    phone: '',
    street: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isBusinessDetailsOpen, setIsBusinessDetailsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Authoritative Server Shipping & Tax Quote State
  const [shippingTaxQuote, setShippingTaxQuote] = useState<ShippingTaxCalculationResult | null>(null);
  const [enterpriseShippingQuote, setEnterpriseShippingQuote] = useState<any | null>(null);
  const [selectedShippingServiceId, setSelectedShippingServiceId] = useState<string>('');
  const [isCalculatingQuote, setIsCalculatingQuote] = useState(false);

  // Load complete cart from sessionStorage or fallback to localStorage
  useEffect(() => {
    let itemsList: CheckoutCartItem[] = [];
    let initialMode: 'FULL' | 'SPLIT_50' | null = null;
    let initialPincode = '';

    const rawActive = sessionStorage.getItem('pb2_active_cart');
    if (rawActive) {
      try {
        const parsed = JSON.parse(rawActive);
        if (parsed) {
          if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            itemsList = parsed.items;
          } else if (Array.isArray(parsed) && parsed.length > 0) {
            itemsList = parsed;
          } else if (parsed.productId || parsed.productName) {
            itemsList = [parsed];
          }
          if (parsed.paymentMode === 'SPLIT_50' || parsed.paymentMode === 'FULL') {
            initialMode = parsed.paymentMode;
          }
          if (parsed.shippingPincode) {
            initialPincode = parsed.shippingPincode;
          }
        }
      } catch (e) {
        console.error('Error parsing pb2_active_cart:', e);
      }
    }

    if (itemsList.length === 0) {
      const rawStored = localStorage.getItem('pb2_cart');
      if (rawStored) {
        try {
          const storedList = JSON.parse(rawStored);
          if (Array.isArray(storedList) && storedList.length > 0) {
            itemsList = storedList;
          }
        } catch (e) {
          console.error('Error parsing pb2_cart:', e);
        }
      }
    }

    if (itemsList.length > 0) {
      setCartItems(itemsList);
      const initialDeliv = itemsList[0]?.shippingSnapshot?.deliveryMethod === 'STORE_PICKUP' ? 'STORE_PICKUP' : 'COURIER';
      setDeliveryMethod(initialDeliv);
      if (initialDeliv === 'STORE_PICKUP' && (initialMode === 'SPLIT_50' || itemsList.some((it) => it.paymentMode === 'SPLIT_50'))) {
        setPaymentMode('SPLIT_50');
      } else {
        setPaymentMode('FULL');
      }
      if (!initialPincode) {
        initialPincode = itemsList[0]?.shippingPincode || (typeof window !== 'undefined' ? localStorage.getItem('pb2_user_pincode') || '' : '') || '';
      }
      if (initialPincode) {
        setShippingAddress((prev) => ({ ...prev, postalCode: prev.postalCode || initialPincode }));
      }
    }
  }, []);

  // When Doorstep Courier Delivery is selected, only 100% Full Settlement is allowed
  useEffect(() => {
    if (deliveryMethod === 'COURIER' && paymentMode !== 'FULL') {
      setPaymentMode('FULL');
    }
  }, [deliveryMethod, paymentMode]);

  // Saved Addresses State
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState<string | null>(null);
  const [saveNewAddressForFuture, setSaveNewAddressForFuture] = useState<boolean>(false);
  const [storePickupInfo, setStorePickupInfo] = useState<any>(null);

  useEffect(() => {
    api
      .getSiteSettings()
      .then((res: any) => {
        if (res?.storePickup) {
          setStorePickupInfo(res.storePickup);
        }
      })
      .catch(() => {});
  }, []);

  // Pre-fill user data & saved addresses
  useEffect(() => {
    if (user) {
      setCustomerDetails((prev) => ({
        ...prev,
        fullName: user.fullName || prev.fullName,
        email: user.email || prev.email,
        phone: user.phone || prev.phone,
      }));
      setShippingAddress((prev) => ({
        ...prev,
        contactName: user.fullName || prev.contactName,
        phone: user.phone || prev.phone,
      }));
      getCustomerAddresses()
        .then((list) => {
          const shippingList = (Array.isArray(list) ? list : []).filter(
            (a) => a.type === 'SHIPPING' || !a.type,
          );
          setSavedAddresses(shippingList);
          const defaultAddr = shippingList.find((a) => a.isDefault) || shippingList[0];
          if (defaultAddr) {
            setSelectedSavedAddressId(defaultAddr.id);
            setShippingAddress({
              contactName: defaultAddr.contactName,
              phone: defaultAddr.phone,
              street: defaultAddr.street,
              city: defaultAddr.city,
              state: defaultAddr.state,
              postalCode: defaultAddr.postalCode,
              country: defaultAddr.country || 'India',
            });
          }
        })
        .catch(() => {
          setSavedAddresses([]);
        });
    }
  }, [user]);

  // Aggregate detailed price components across all cart items
  const totalPrintBase = useMemo(() => {
    return cartItems.reduce((acc, it) => {
      if (it.totalPrice && Number(it.totalPrice) > 0) {
        return acc + Number(it.totalPrice);
      }
      const uP = Number(it.unitPrice || it.quote?.unitPrice || 0);
      const q = Number(it.quantity) || 1;
      if (uP > 0) return acc + Math.round(uP * q * 100) / 100;
      const sub = Number(it.subtotal ?? it.quote?.subtotal ?? 0);
      const dFee = it.hasDesignService ? Number(it.designServiceFee || it.artworkConfig?.designServiceFee || 0) : 0;
      const aFee = Number(it.artworkFee || it.artworkConfig?.artworkPrice || 0);
      return acc + Math.max(0, sub - dFee - aFee);
    }, 0);
  }, [cartItems]);

  const totalDesignFees = useMemo(() => {
    return cartItems.reduce((acc, it) => {
      if (it.hasDesignService) {
        return acc + Number(it.designServiceFee || it.artworkConfig?.designServiceFee || 0);
      }
      return acc;
    }, 0);
  }, [cartItems]);

  const totalArtworkFees = useMemo(() => {
    return cartItems.reduce((acc, it) => {
      return acc + Number(it.artworkFee || it.artworkConfig?.artworkPrice || 0);
    }, 0);
  }, [cartItems]);

  // Aggregate authoritative subtotal across all cart items
  const subtotal = useMemo(() => {
    return cartItems.reduce(
      (acc, it) => acc + Number(it.subtotal ?? it.quote?.subtotal ?? it.totalPrice ?? 0),
      0
    );
  }, [cartItems]);

  const totalQuantity = cartItems.reduce((acc, it) => acc + Number(it.quantity || 1), 0);
  const maxProductionDays = cartItems.length > 0
    ? Math.max(...cartItems.map((it) => Number(it.productionDays || it.quote?.productionDays || 2)))
    : 2;

  // Recalculate shipping (Rate Cards & Slabs) & GST authoritatively on delivery pincode or delivery method change
  useEffect(() => {
    let isCancelled = false;
    const fetchQuote = async () => {
      if (subtotal <= 0) return;
      setIsCalculatingQuote(true);
      const cleanPin = (shippingAddress.postalCode || '').trim().replace(/[^0-9]/g, '');
      try {
        const [entRes, gstRes] = await Promise.all([
          api.calculateEnterpriseShipping({
            productId: cartItems[0]?.productId,
            quantity: totalQuantity || 1,
            destinationPincode: cleanPin,
            orderSubtotal: subtotal,
            deliveryMethod: 'COURIER',
            items: cartItems.map((it) => ({
              productId: it.productId,
              quantity: Number(it.quantity) || 1,
              subtotal: Number(it.quote?.subtotal || it.totalPrice || it.subtotal || 0),
            })),
          }).catch(() => null),
          api.calculateShippingAndTax({
            subtotal,
            postalCode: cleanPin,
            deliveryMethod,
            items: cartItems.map((it) => ({
              productId: it.productId || 'custom-item',
              productName: it.productName || 'Print Product',
              quantity: Number(it.quantity) || 1,
              unitPrice: Number(it.quote?.unitPrice || (it.totalPrice ? it.totalPrice / (it.quantity || 1) : 0)),
              totalPrice: Number(it.quote?.subtotal || it.totalPrice || it.subtotal || 0),
            })),
            totalQuantity: totalQuantity || 1,
          }).catch(() => null),
        ]);

        if (!isCancelled) {
          if (entRes) {
            setEnterpriseShippingQuote(entRes);
            if (deliveryMethod === 'STORE_PICKUP') {
              if (selectedShippingServiceId) setSelectedShippingServiceId('');
            } else if (Array.isArray(entRes.eligibleServices) && entRes.eligibleServices.length > 0) {
              const stillValid = entRes.eligibleServices.some(
                (svc: any) => svc.serviceId === selectedShippingServiceId
              );
              if (!stillValid) {
                setSelectedShippingServiceId(entRes.eligibleServices[0].serviceId);
              }
            } else if (selectedShippingServiceId) {
              setSelectedShippingServiceId('');
            }
            // Auto-fill City & State when 6-digit PIN matches a configured Pincode record
            if (cleanPin.length === 6 && entRes.pincodeLocation?.city && entRes.pincodeLocation?.state) {
              setShippingAddress((prev) => ({
                ...prev,
                city: entRes.pincodeLocation.city || prev.city,
                state: entRes.pincodeLocation.state || prev.state,
              }));
            }
            if (cleanPin.length === 6 && typeof window !== 'undefined') {
              localStorage.setItem('pb2_user_pincode', cleanPin);
            }
          }
          if (gstRes) {
            setShippingTaxQuote(gstRes);
          }
        }
      } catch (err) {
        console.warn('Failed to calculate shipping/tax quote from server:', err);
      } finally {
        if (!isCancelled) setIsCalculatingQuote(false);
      }
    };

    fetchQuote();

    return () => {
      isCancelled = true;
    };
  }, [subtotal, totalQuantity, shippingAddress.postalCode, deliveryMethod, cartItems.length, selectedShippingServiceId]);

  const hasValidEnterpriseQuote =
    enterpriseShippingQuote &&
    enterpriseShippingQuote.status !== 'PENDING' &&
    enterpriseShippingQuote.status !== 'NON_SERVICEABLE';
  const isNonServiceablePincode =
    deliveryMethod === 'COURIER' && enterpriseShippingQuote?.status === 'NON_SERVICEABLE';

  const eligibleServices: any[] = Array.isArray(enterpriseShippingQuote?.eligibleServices)
    ? enterpriseShippingQuote.eligibleServices
    : [];
  const selectedShippingService =
    eligibleServices.find((svc) => svc.serviceId === selectedShippingServiceId) ||
    enterpriseShippingQuote?.selectedService ||
    null;

  const courierShipping = hasValidEnterpriseQuote
    ? Number(enterpriseShippingQuote.finalShippingAmount ?? 0)
    : Number(cart?.shippingFee ?? cart?.shippingSnapshot?.finalShippingAmount ?? cart?.quote?.estimatedShipping ?? (cart as any)?.courierCharge ?? 0);
  const isCourierFreeShipping = hasValidEnterpriseQuote
    ? Boolean(enterpriseShippingQuote.isFreeShippingApplied)
    : false;

  const shipping =
    deliveryMethod === 'STORE_PICKUP'
      ? 0
      : courierShipping;

  const isFreeShippingApplied = hasValidEnterpriseQuote
    ? Boolean(enterpriseShippingQuote.isFreeShippingApplied)
    : Boolean(shippingTaxQuote?.isFreeShippingApplied);
  const freeShippingThreshold =
    enterpriseShippingQuote?.freeShippingThreshold ?? shippingTaxQuote?.freeShippingThreshold ?? 2000;
  const isFreeShippingEnabled = shippingTaxQuote?.isFreeShippingEnabled ?? true;
  const matchedZoneName =
    enterpriseShippingQuote?.zone?.name || shippingTaxQuote?.matchedZone?.zoneName;
  const matchedZoneCode = enterpriseShippingQuote?.zone?.code;

  const gstRatePercent = shippingTaxQuote?.gstRatePercent ?? 18;
  const tax = shippingTaxQuote?.gstAmount ?? Math.round((subtotal + shipping) * (gstRatePercent / 100) * 100) / 100;
  const grandTotal = Math.round((subtotal + tax + shipping) * 100) / 100;

  const isSplit = paymentMode === 'SPLIT_50';
  const advanceAmount = isSplit ? Math.round(grandTotal * 0.5 * 100) / 100 : grandTotal;
  const balanceAmount = isSplit ? Math.round((grandTotal - advanceAmount) * 100) / 100 : 0;
  const amountToCharge = isSplit ? advanceAmount : grandTotal;

  // Globally check if any item is missing required artwork
  const isItemMissingArtwork = (item: CheckoutCartItem): boolean => {
    if (!item) return false;

    // 0. Flexible Artwork & Copies mode
    if (item.artworkConfig?.artworkUploadMode === 'FLEXIBLE_COPIES') {
      const status = item.artworkConfig?.status || 'DISABLED';
      if (status !== 'REQUIRED') return false;
      const sets: any[] = Array.isArray(item.artworkConfig?.artworkSets)
        ? item.artworkConfig.artworkSets
        : [];
      const orderQty = Number(item.quantity) || 1;
      const totalCopies = sets.reduce((sum, s) => sum + (Number(s?.copies) || 0), 0);
      if (sets.length === 0 || totalCopies !== orderQty) return true;
      const requiredSlots = (item.artworkConfig?.slots || []).filter((s: any) => s.isRequired !== false);
      return !sets.every((s: any) => {
        const fMap = s?.files || {};
        if (requiredSlots.length === 0) {
          return Object.values(fMap).some((f: any) => Boolean(f?.fileUrl || f?.storageKey));
        }
        return requiredSlots.every((sl: any) => Boolean(fMap[sl.slotKey]?.fileUrl || fMap[sl.slotKey]?.storageKey));
      });
    }

    // 1. If the customer hired a designer or design assistance is required, customer file uploads are NOT required
    if (
      item.hasDesignService ||
      item.selectedDesignService ||
      item.artworkConfig?.designServiceRequirement === 'REQUIRED'
    ) {
      return false;
    }

    // 2. If artwork config explicitly disables artwork upload
    const status = item.artworkConfig?.status || (item as any).artworkStatus || 'DISABLED';
    if (status === 'DISABLED') {
      return false;
    }

    const filesMap = (item.artworkFiles as Record<string, any>) || {};
    const hasLegacySingleFile = Boolean(
      item.artworkFile?.fileUrl ||
      item.artworkFile?.storageKey ||
      item.artworkUrl ||
      item.artworkStorageKey ||
      (typeof item.artworkFile === 'string' && item.artworkFile.trim().length > 0)
    );

    // 3. Check slot-based artwork
    const rawSlots: any[] = item.artworkConfig?.slots && Array.isArray(item.artworkConfig.slots)
      ? item.artworkConfig.slots
      : [];

    if (rawSlots.length > 0) {
      const requiredSlots = rawSlots.filter((s: any) => {
        if (s.isRequired !== undefined) return Boolean(s.isRequired);
        if (s.required !== undefined) return Boolean(s.required);
        return status === 'REQUIRED';
      });

      if (requiredSlots.length > 0) {
        const allRequiredPresent = requiredSlots.every((slot: any, idx: number) => {
          const candidateKeys = [
            slot.slotKey,
            slot.id,
            slot.key,
            slot.label,
            String(idx),
            String(idx + 1),
          ].filter(Boolean);

          for (const k of candidateKeys) {
            const f = filesMap[k];
            if (f) {
              const hasUrl = Boolean(
                f.fileUrl ||
                f.storageKey ||
                (typeof f === 'string' && f.trim().length > 0)
              );
              if (hasUrl) return true;
            }
          }
          return false;
        });

        if (!allRequiredPresent) {
          // If only 1 slot is required and a single legacy artworkFile was provided, consider it fulfilled
          if (requiredSlots.length === 1 && hasLegacySingleFile) {
            return false;
          }
          return true;
        }
        return false;
      }

      // Slots exist but none are explicitly marked isRequired
      if (status === 'REQUIRED') {
        const hasAnySlotFile = Object.values(filesMap).some((f: any) =>
          Boolean(f?.fileUrl || f?.storageKey || (typeof f === 'string' && f.trim().length > 0))
        );
        return !hasAnySlotFile && !hasLegacySingleFile;
      }

      return false;
    }

    // 4. Single artwork requirement (no slots configured)
    if (status === 'REQUIRED' || item.artworkRequired) {
      const hasAnySlotFile = Object.values(filesMap).some((f: any) =>
        Boolean(f?.fileUrl || f?.storageKey || (typeof f === 'string' && f.trim().length > 0))
      );
      return !hasLegacySingleFile && !hasAnySlotFile;
    }

    return false;
  };

  const hasMissingArtwork = useMemo(() => {
    return cartItems.some(isItemMissingArtwork);
  }, [cartItems]);

  const hasMissingDesignBrief = useMemo(() => {
    return cartItems.some((item) => {
      const requiresBrief =
        item.artworkConfig?.requireDesignBrief !== undefined
          ? Boolean(item.artworkConfig.requireDesignBrief)
          : Boolean(
              item.hasDesignService ||
                item.selectedDesignService ||
                item.artworkConfig?.designServiceRequirement === 'REQUIRED'
            );
      return requiresBrief && !validateDesignBrief(item.designBrief).isValid;
    });
  }, [cartItems]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (hasMissingArtwork) {
      setErrorMessage('Please upload required artwork for all items before completing checkout.');
      return;
    }

    if (hasMissingDesignBrief) {
      setErrorMessage('Please complete the required Design Brief in your cart before placing the order.');
      return;
    }

    if (!customerDetails.fullName || !customerDetails.email || !customerDetails.phone) {
      setErrorMessage('Please fill in all required customer contact details.');
      return;
    }

    if (deliveryMethod === 'COURIER') {
      if (!shippingAddress.street?.trim()) {
        setErrorMessage('Please enter your Street Address / Building / Plot / Floor.');
        return;
      }
      if (!shippingAddress.city?.trim() || !shippingAddress.state?.trim() || !shippingAddress.postalCode?.trim()) {
        setErrorMessage('Please complete your City, State, and Postal Code (PIN).');
        return;
      }
      const cleanPin = shippingAddress.postalCode.trim().replace(/[^0-9]/g, '');
      if (cleanPin.length !== 6) {
        setErrorMessage('Please enter a valid 6-digit Indian Postal Code (PIN).');
        return;
      }
      if (isNonServiceablePincode) {
        setErrorMessage(
          enterpriseShippingQuote?.serviceabilityMessage ||
            `PIN code ${cleanPin} is currently non-serviceable for courier delivery.`
        );
        return;
      }
    }

    setIsProcessing(true);

    try {
      // Generate client idempotency key to prevent accidental duplicate submission
      const idempotencyKey = `chk_${customerDetails.email.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      // Optionally save new address for future orders
      if (deliveryMethod === 'COURIER' && saveNewAddressForFuture && user && !selectedSavedAddressId) {
        try {
          await createCustomerAddress({
            type: 'SHIPPING',
            contactName: shippingAddress.contactName || customerDetails.fullName,
            phone: shippingAddress.phone || customerDetails.phone,
            street: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state,
            postalCode: shippingAddress.postalCode,
            country: 'India',
            isDefault: savedAddresses.length === 0,
          });
        } catch {
          // Non-blocking: order creation continues even if address-book save fails
        }
      }

      // 1. Create Master Order Record via Authoritative API preserving EVERY cart item
      const orderPayload = {
        customerId: user?.customerId || undefined,
        customerDetails: {
          fullName: customerDetails.fullName,
          email: customerDetails.email,
          phone: customerDetails.phone,
          companyName: customerDetails.companyName || undefined,
          gstin: customerDetails.gstin || undefined,
        },
        deliveryMethod,
        shippingAddress:
          deliveryMethod === 'COURIER'
            ? {
                contactName: shippingAddress.contactName || customerDetails.fullName,
                phone: shippingAddress.phone || customerDetails.phone,
                street: shippingAddress.street,
                city: shippingAddress.city,
                state: shippingAddress.state,
                postalCode: shippingAddress.postalCode,
                country: 'India',
              }
            : null,
        items: cartItems.map((item) => ({
          productId: item.productId,
          productName: item.productName || 'Premium Commercial Print Job',
          jobName: item.jobName?.trim() || undefined,
          sku: item.sku || 'PB-COMM-01',
          quantity: item.quantity || 100,
          unitPrice: item.quote?.unitPrice || (item.totalPrice ? item.totalPrice / (item.quantity || 1) : 0),
          totalPrice: item.totalPrice || item.subtotal || 0,
          specifications: item.specificationsSnapshot || item.fieldValues || item.specifications || {},
          options: item.options || [],
          fieldValues: item.fieldValues || {},
          variantLines: item.variantLines || item.quote?.variantLines || null,
          artworkFile: item.artworkFile || null,
          artworkFiles: item.artworkFiles || null,
          referenceImage: item.referenceImage || null,
          artworkUrl: item.artworkFile?.fileUrl || item.artworkUrl || null,
          artworkStorageKey: item.artworkFile?.storageKey || item.artworkStorageKey || null,
          referenceImageUrl: item.referenceImage?.fileUrl || item.referenceImageUrl || null,
          selectedDesignService: Boolean(item.selectedDesignService),
          hasDesignService: Boolean(item.selectedDesignService || item.hasDesignService),
          designBrief:
            item.selectedDesignService || item.hasDesignService ? item.designBrief || null : null,
          designNotes: item.designNotes || null,
          personalization: item.personalization || null,
        })),
        subtotal,
        taxAmount: tax,
        shippingAmount: shipping,
        totalAmount: grandTotal,
        paymentMode,
        paidAmount: amountToCharge,
        advanceAmount,
        balanceAmount,
        customerNotes: cartItems.map((it) => it.designNotes).filter(Boolean).join(' | ') || null,
        paymentMethod: 'ONLINE_PREPAID',
        idempotencyKey,
      };

      const res: any = await api.createOrder(orderPayload);
      const finalOrderNumber = res?.orderNumber || res?.data?.orderNumber;

      if (!finalOrderNumber) {
        throw new Error('Order creation was not acknowledged by the server. Your selections have been saved.');
      }

      // Establish durable order: clear cart ONLY on confirmed success
      localStorage.removeItem('pb2_cart');
      sessionStorage.removeItem('pb2_active_cart');
      window.dispatchEvent(new Event('cart-updated'));

      // Redirect to Confirmation
      router.push(
        `/checkout/confirmation?orderNumber=${finalOrderNumber}&paymentMode=${paymentMode}&paid=${amountToCharge}&balance=${balanceAmount}`
      );
    } catch (err: any) {
      console.error('Order placement failed:', err);
      // Cart is strictly PRESERVED on failure so customer can retry safely
      setErrorMessage(err?.message || 'Failed to place order. Your cart and selections have been preserved.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] pb-24 md:pb-20 w-full max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="bg-white border-b border-[#E5E5E5] py-4 sm:py-5">
        <div className="store-container flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight font-sans">
              Checkout
            </h1>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5 font-sans">
              Review your order details and complete payment.
            </p>
          </div>

          <Link href="/cart">
            <Button variant="outline" size="sm" className="min-h-[38px] rounded-[8px] font-sans text-xs">
              <ShoppingBag className="h-3.5 w-3.5 mr-1.5" />
              <span>Back to Cart</span>
            </Button>
          </Link>
        </div>
      </div>

      <div className="store-container pt-6 sm:pt-8">
        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Checkout Stages */}
          <div className="lg:col-span-8 space-y-4 sm:space-y-6">
            {/* Step 1: Customer Identification */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-4 font-sans">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F4C41C] border border-[#E0B212]" />
                  1. Contact Details
                </h2>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="text-xs font-bold text-amber-900 hover:underline cursor-pointer"
                  >
                    Already have an account? Sign In ➔
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                <Input
                  label="Full Name"
                  required
                  value={customerDetails.fullName}
                  onChange={(e) => setCustomerDetails({ ...customerDetails, fullName: e.target.value })}
                  placeholder="e.g. Vikram Sharma"
                />
                <Input
                  label="Email Address"
                  type="email"
                  required
                  value={customerDetails.email}
                  onChange={(e) => setCustomerDetails({ ...customerDetails, email: e.target.value })}
                  placeholder="name@example.com"
                />
                <Input
                  label="Phone Number"
                  type="tel"
                  required
                  value={customerDetails.phone}
                  onChange={(e) => setCustomerDetails({ ...customerDetails, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>

              {/* Optional Collapsible Business / GST Invoice Details */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsBusinessDetailsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-black cursor-pointer"
                >
                  <span>Business / GST Invoice Details (Optional)</span>
                  <ChevronRight
                    className={`w-3.5 h-3.5 transition-transform ${
                      isBusinessDetailsOpen ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {isBusinessDetailsOpen && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 mt-3">
                    <Input
                      label="Company Name (Optional)"
                      value={customerDetails.companyName}
                      onChange={(e) =>
                        setCustomerDetails({ ...customerDetails, companyName: e.target.value })
                      }
                      placeholder="e.g. Acme Tech"
                    />
                    <Input
                      label="GSTIN (Optional)"
                      value={customerDetails.gstin}
                      onChange={(e) =>
                        setCustomerDetails({
                          ...customerDetails,
                          gstin: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="27AAACA1234A1Z5"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Fulfillment & Delivery Method */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-4 font-sans">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F4C41C] border border-[#E0B212]" />
                  2. Delivery Option
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setDeliveryMethod('COURIER');
                    setPaymentMode('FULL');
                  }}
                  className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    deliveryMethod === 'COURIER'
                      ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-slate-900 text-[#F4C41C] shrink-0 mt-0.5">
                    <Truck className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-slate-900">Doorstep Courier Delivery</div>
                    <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                      Pan-India express logistics to your address.
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {courierShipping === 0 && isCourierFreeShipping ? (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                          FREE DELIVERY
                        </span>
                      ) : courierShipping > 0 ? (
                        <span className="text-[10px] font-mono font-bold text-slate-800 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                          +{formatCurrency(courierShipping)} Courier
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                          Calculated for PIN
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                        Arrival: {getEstimatedDeliveryText((cart as any)?.productionDays || 2).deliveryRange}
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMethod('STORE_PICKUP')}
                  className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    deliveryMethod === 'STORE_PICKUP'
                      ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-slate-100 text-slate-700 shrink-0 mt-0.5">
                    <Store className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-slate-900">Self Store Pickup</div>
                    <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                      Collect directly from our press facility.
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        FREE (₹0)
                      </span>
                      <span className="text-[10px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                        Ready after production
                      </span>
                    </div>
                  </div>
                </button>
              </div>

              {/* Delivery Address Form */}
              {deliveryMethod === 'COURIER' ? (
                <div className="pt-2 space-y-3">
                  {savedAddresses.length > 0 && (
                    <div className="space-y-2 pb-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">Saved Addresses</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSavedAddressId(null);
                            setShippingAddress({
                              contactName: customerDetails.fullName,
                              phone: customerDetails.phone,
                              street: '',
                              city: '',
                              state: '',
                              postalCode: '',
                              country: 'India',
                            });
                          }}
                          className="text-xs font-semibold text-black underline cursor-pointer"
                        >
                          + Add New Address
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {savedAddresses.map((addr) => {
                          const isSelected = selectedSavedAddressId === addr.id;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                setSelectedSavedAddressId(addr.id);
                                setSaveNewAddressForFuture(false);
                                setShippingAddress({
                                  contactName: addr.contactName,
                                  phone: addr.phone,
                                  street: addr.street,
                                  city: addr.city,
                                  state: addr.state,
                                  postalCode: addr.postalCode,
                                  country: addr.country || 'India',
                                });
                              }}
                              className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                isSelected
                                  ? 'border-[#F4C41C] bg-[#FFF9D6]/40 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {addr.contactName}
                                </span>
                                {addr.isDefault && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFF9D6] border border-[#F4C41C] text-black shrink-0">
                                    Default Address
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                                {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <Input
                    label="Street Address / Building / Area"
                    required
                    value={shippingAddress.street}
                    onChange={(e) => {
                      setSelectedSavedAddressId(null);
                      setShippingAddress({ ...shippingAddress, street: e.target.value });
                    }}
                    placeholder="House / Flat No., Street, Landmark"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      label="Postal Code (PIN)"
                      required
                      maxLength={6}
                      value={shippingAddress.postalCode}
                      onChange={(e) => {
                        const cleanVal = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                        setShippingAddress({ ...shippingAddress, postalCode: cleanVal });
                      }}
                      placeholder="e.g. 600122"
                      hint={
                        isCalculatingQuote
                          ? 'Checking delivery...'
                          : isNonServiceablePincode
                          ? 'Non-serviceable PIN code'
                          : matchedZoneName
                          ? `${matchedZoneName}`
                          : undefined
                      }
                    />
                    <Input
                      label="City"
                      required
                      value={shippingAddress.city}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                      placeholder="e.g. Chennai"
                    />
                    <Input
                      label="State"
                      required
                      value={shippingAddress.state}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                      placeholder="e.g. Tamil Nadu"
                    />
                  </div>

                  {/* Save this address for future orders */}
                  {user && !selectedSavedAddressId && (
                    <label className="flex items-center gap-2 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveNewAddressForFuture}
                        onChange={(e) => setSaveNewAddressForFuture(e.target.checked)}
                      />
                      <span className="text-xs font-medium text-slate-700">
                        Save this address for future orders
                      </span>
                    </label>
                  )}

                  {/* Non-Serviceable Pincode Warning */}
                  {isNonServiceablePincode && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                      <RiAlertLine className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">PIN Code Not Serviceable</p>
                        <p className="text-[11px] text-rose-700 mt-0.5">
                          {enterpriseShippingQuote?.serviceabilityMessage ||
                            `Courier delivery is not currently available for PIN ${shippingAddress.postalCode}.`}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Shipping Partners selection temporarily on hold */}
                </div>
              ) : (
                <div className="p-5 sm:p-6 bg-white rounded-xl border border-neutral-200 text-xs sm:text-sm text-neutral-700 space-y-4">
                  {/* Header */}
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#FFF9D6] flex items-center justify-center shrink-0">
                      <Store className="w-4 h-4 text-black" />
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500 block">
                        Pickup Location
                      </span>
                      {storePickupInfo?.storeName && (
                        <h3 className="text-sm sm:text-base font-bold text-black truncate">
                          {storePickupInfo.storeName}
                        </h3>
                      )}
                    </div>
                  </div>

                  {/* Two-Column Info Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Store Address */}
                    <div className="flex items-start gap-2.5">
                      <span className="w-7 h-7 rounded-md bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-black" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[11px] font-medium text-neutral-500 block">Store Address</span>
                        {storePickupInfo?.address ? (
                          <p className="text-xs sm:text-sm text-black leading-relaxed break-words">
                            {storePickupInfo.address}
                          </p>
                        ) : (
                          <p className="text-xs text-amber-700">
                            Store pickup address is not configured yet.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Contact Number */}
                    {(storePickupInfo?.phone || storePickupInfo?.alternatePhone) && (
                      <div className="flex items-start gap-2.5">
                        <span className="w-7 h-7 rounded-md bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                          <Phone className="w-3.5 h-3.5 text-black" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <span className="text-[11px] font-medium text-neutral-500 block">Contact Number</span>
                          {storePickupInfo?.phone && (
                            <a
                              href={`tel:${storePickupInfo.phone}`}
                              className="block text-xs sm:text-sm font-medium text-black hover:text-neutral-700"
                            >
                              {storePickupInfo.phone}
                            </a>
                          )}
                          {storePickupInfo?.alternatePhone && (
                            <a
                              href={`tel:${storePickupInfo.alternatePhone}`}
                              className="block text-xs text-neutral-600 hover:text-black"
                            >
                              {storePickupInfo.alternatePhone}
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Email Address */}
                    {storePickupInfo?.email && (
                      <div className="flex items-start gap-2.5">
                        <span className="w-7 h-7 rounded-md bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                          <Mail className="w-3.5 h-3.5 text-black" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-neutral-500 block">Email Address</span>
                          <a
                            href={`mailto:${storePickupInfo.email}`}
                            className="text-xs sm:text-sm font-medium text-black hover:text-neutral-700 break-all"
                          >
                            {storePickupInfo.email}
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Opening Hours */}
                    {(storePickupInfo?.openingDays ||
                      storePickupInfo?.openingTime ||
                      storePickupInfo?.closingTime) && (
                      <div className="flex items-start gap-2.5">
                        <span className="w-7 h-7 rounded-md bg-[#FFF9D6] flex items-center justify-center shrink-0 mt-0.5">
                          <Clock className="w-3.5 h-3.5 text-black" />
                        </span>
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-neutral-500 block">Opening Hours</span>
                          <p className="text-xs sm:text-sm font-medium text-black">
                            {[
                              storePickupInfo.openingDays,
                              [storePickupInfo.openingTime, storePickupInfo.closingTime]
                                .filter(Boolean)
                                .join(' – '),
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {storePickupInfo?.pickupInstructions && (
                    <p className="text-xs text-neutral-600 bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                      {storePickupInfo.pickupInstructions}
                    </p>
                  )}

                  {storePickupInfo?.googleMapsEmbedUrl &&
                    storePickupInfo.googleMapsEmbedUrl.startsWith('https://') && (
                      <div className="rounded-lg overflow-hidden border border-neutral-200 h-44">
                        <iframe
                          src={storePickupInfo.googleMapsEmbedUrl}
                          title="Store Pickup Location Map"
                          className="w-full h-full border-0"
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    )}

                  {/* Bottom Divider & Action Row */}
                  <div className="pt-3.5 border-t border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-neutral-500">
                      We&apos;ll notify you when your order is ready for pickup.
                    </p>
                    {storePickupInfo?.googleMapsUrl && (
                      <a
                        href={storePickupInfo.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] text-black font-semibold text-xs transition-colors shrink-0"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>Get Directions</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Payment Method & Terms */}
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6 shadow-xs space-y-4 font-sans">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#F4C41C] border border-[#E0B212]" />
                  3. Payment Method
                </h2>
              </div>

              {/* Payment Mode Selection Tiles */}
              <div className={`grid gap-3 ${deliveryMethod === 'STORE_PICKUP' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                <button
                  type="button"
                  onClick={() => setPaymentMode('FULL')}
                  className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                    paymentMode === 'FULL'
                      ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="p-2 rounded-lg bg-slate-900 text-[#F4C41C] shrink-0 mt-0.5">
                    <CreditCard className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-slate-900 block">
                      Pay Online
                    </span>
                    <span className="text-[11px] sm:text-xs text-slate-500 mt-0.5 block">
                      UPI, Debit / Credit Cards, Net Banking
                    </span>
                  </div>
                </button>

                {deliveryMethod === 'STORE_PICKUP' && (
                  <button
                    type="button"
                    onClick={() => setPaymentMode('SPLIT_50')}
                    className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                      paymentMode === 'SPLIT_50'
                        ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="p-2 rounded-lg bg-[#F4C41C] text-slate-950 shrink-0 mt-0.5 border border-[#E0B212]/40">
                      <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 block">
                        50% Advance Payment
                      </span>
                      <span className="text-[11px] sm:text-xs text-slate-500 mt-0.5 block">
                        Pay {formatCurrency(advanceAmount)} now. Balance {formatCurrency(balanceAmount)} on pickup.
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Order Snapshot & Confirmation Button */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-xs space-y-4 font-sans">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                  Order Summary
                </h3>
                <span className="text-xs font-semibold text-slate-500">
                  {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {/* Multi-Item Detailed Snapshot */}
              <div className="space-y-3">
                {cartItems.map((item, idx) => {
                  const missingArtwork = isItemMissingArtwork(item);
                  const artworkStatus = item.artworkConfig?.status || (item as any).artworkStatus || 'DISABLED';
                  const uploadedFilesCount = Object.keys(item.artworkFiles || {}).length || (item.artworkFile ? 1 : 0);
                  const specItems = getItemSpecifications(item);

                  const itemQty = Number(item.quantity) || 1;
                  const itemTotal = Number(item.subtotal ?? item.quote?.subtotal ?? item.totalPrice ?? 0);
                  const itemDesignFee = item.hasDesignService ? Number(item.designServiceFee || item.artworkConfig?.designServiceFee || 0) : 0;

                  return (
                    <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200/90 space-y-2 text-xs">
                      {/* Header: Product Name & Line Total */}
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="font-bold text-slate-900 text-xs sm:text-[13px] leading-snug line-clamp-2">
                            {item.productName || 'Print Product'}
                          </h4>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <span className="font-semibold text-slate-700">{itemQty} units</span>
                          </div>
                        </div>
                        <span className="font-bold text-slate-900 text-xs sm:text-[13px] shrink-0">
                          {formatCurrency(itemTotal)}
                        </span>
                      </div>

                      {/* Status Badge */}
                      <div className="flex items-center justify-between pt-0.5">
                        {item.hasDesignService ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full font-semibold">
                            <RiSparklingFill className="w-3 h-3 text-amber-600" />
                            Design Assistance (+{formatCurrency(itemDesignFee)})
                          </span>
                        ) : missingArtwork ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-rose-50 text-rose-800 border border-rose-300 px-2 py-0.5 rounded-full font-bold">
                            <Lock className="w-3 h-3 text-rose-600" />
                            Artwork Required
                          </span>
                        ) : artworkStatus === 'DISABLED' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                            <RiShieldCheckLine className="w-3.5 h-3.5 text-emerald-600" />
                            Ready for Production
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            {uploadedFilesCount > 0 ? `Artwork Uploaded (${uploadedFilesCount})` : 'Artwork Ready'}
                          </span>
                        )}

                        {missingArtwork && (
                          <Link href="/cart" className="text-[11px] font-bold text-amber-900 underline hover:text-black flex items-center gap-0.5">
                            <span>Upload in Cart</span>
                            <ChevronRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>

                      {/* Configured Specifications Matrix */}
                      {specItems.length > 0 && (
                        <div className="bg-white rounded-lg p-2 border border-slate-200/80 space-y-1 text-[11px]">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2 gap-y-0.5 text-[10.5px]">
                            {specItems.slice(0, 6).map((spec, sIdx) => (
                              <div key={sIdx} className="flex items-center justify-between gap-1 py-0.5 border-b border-slate-50 last:border-0">
                                <span className="text-slate-500 truncate">{spec.label}:</span>
                                <span className="font-semibold text-slate-800 text-right shrink-0">{spec.value}</span>
                              </div>
                            ))}
                          </div>
                          {specItems.length > 6 && (
                            <div className="text-[10px] text-slate-400 text-right">
                              +{specItems.length - 6} more specs
                            </div>
                          )}
                        </div>
                      )}

                      {/* Custom Personalization Details */}
                      {item.personalization && (
                        <div className="bg-purple-50/70 rounded-lg p-2 border border-purple-200 space-y-1 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-purple-900 uppercase flex items-center gap-1">
                              <RiMagicLine className="w-3 h-3 text-purple-700" />
                              <span>Personalization: {item.personalization.templateName || 'Custom'}</span>
                            </span>
                            <span className="text-[10px] font-semibold text-purple-800 bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                              {item.personalization.perItemEntries?.length || itemQty} units
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Multi-Variant Lines if present */}
                      {item.variantLines && item.variantLines.length > 0 && (
                        <div className="bg-white rounded-lg p-2 border border-slate-200/90 space-y-1 text-[11px]">
                          <span className="text-[10px] font-bold text-slate-700 uppercase block">
                            Variants ({item.quantity} pcs total):
                          </span>
                          {item.variantLines.map((vl: any, vIdx: number) => {
                            const desc = Object.entries(vl.combination || {})
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' • ');
                            return (
                              <div key={vIdx} className="flex justify-between text-[11px] text-slate-700">
                                <span>{desc}</span>
                                <span className="font-semibold text-slate-900">{vl.quantity} pcs</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Design Brief Indicator */}
                      {(item.selectedDesignService || item.hasDesignService) && (
                        <div className="flex items-center justify-between gap-2 bg-amber-50/70 rounded-lg px-2.5 py-1.5 border border-amber-200 text-[11px]">
                          <span className="font-semibold text-slate-800">
                            {validateDesignBrief(item.designBrief).isValid
                              ? 'Design Brief Provided'
                              : 'Design Brief Incomplete'}
                          </span>
                          <Link
                            href="/cart"
                            className="font-semibold text-slate-900 underline hover:text-black"
                          >
                            Edit
                          </Link>
                        </div>
                      )}

                      {/* Special Notes if entered */}
                      {(item.customerNotes || item.designNotes) && (
                        <div className="bg-slate-100/90 rounded-lg p-2 border border-slate-200 text-[10.5px] text-slate-700 flex items-start gap-1.5">
                          <span className="font-bold text-slate-900 uppercase shrink-0">Notes:</span>
                          <span className="italic truncate">{item.customerNotes || item.designNotes}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Price Calculation */}
              <div className="space-y-2 text-xs pt-2 border-t border-slate-100">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({totalQuantity} units)</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(subtotal)}</span>
                </div>

                <div className="flex justify-between text-slate-600 items-center">
                  <span>Delivery ({deliveryMethod === 'COURIER' ? 'Courier' : 'Pickup'})</span>
                  <span className={`font-semibold ${shipping === 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {shipping === 0 ? 'FREE' : formatCurrency(shipping)}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600 items-center">
                  <span>GST ({gstRatePercent}%)</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(tax)}</span>
                </div>

                {/* Free Shipping Alert or Progress Hint */}
                {deliveryMethod === 'COURIER' && isFreeShippingApplied && shipping === 0 && (
                  <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-[11px] text-emerald-800 font-medium">
                    ✓ Free delivery unlocked on this order!
                  </div>
                )}
                {deliveryMethod === 'COURIER' && isFreeShippingEnabled && freeShippingThreshold > 0 && subtotal < freeShippingThreshold && shipping > 0 && (
                  <div className="p-2 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-900">
                    Add <strong>{formatCurrency(freeShippingThreshold - subtotal)}</strong> more for free delivery!
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">Total Amount</span>
                    <span className="text-[10px] text-slate-400">Inclusive of all taxes</span>
                  </div>
                  <span className="text-lg sm:text-xl font-bold text-slate-900">
                    {formatCurrency(grandTotal)}
                  </span>
                </div>

                {/* Milestone Split Block */}
                {isSplit && (
                  <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 space-y-1 text-xs">
                    <div className="flex justify-between font-bold text-amber-950">
                      <span>Due Today (50% Advance):</span>
                      <span>{formatCurrency(advanceAmount)}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-600 pt-1 border-t border-amber-200/60">
                      <span>Due on Pickup:</span>
                      <span>{formatCurrency(balanceAmount)}</span>
                    </div>
                  </div>
                )}
              </div>

              {hasMissingArtwork && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs font-semibold text-amber-900 flex items-start gap-2">
                  <RiAlertLine className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Artwork Files Missing</p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Please upload artwork in your cart before placing this order.
                    </p>
                    <Link href="/cart" className="inline-block mt-1 text-[11px] font-bold text-amber-950 underline hover:text-black">
                      ← Go to Cart
                    </Link>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <RiAlertLine className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit CTA */}
              <Button
                type="submit"
                variant={hasMissingArtwork || isNonServiceablePincode ? 'secondary' : 'primary'}
                size="lg"
                className={`w-full min-h-[46px] rounded-[8px] font-bold text-sm ${
                  hasMissingArtwork || isNonServiceablePincode
                    ? 'opacity-60 cursor-not-allowed bg-slate-200 text-slate-500 hover:bg-slate-200'
                    : 'bg-[#F4C41C] hover:bg-[#E0B212] text-black shadow-xs'
                }`}
                disabled={isProcessing || hasMissingArtwork || isNonServiceablePincode}
                isLoading={isProcessing}
              >
                {hasMissingArtwork ? (
                  <span className="flex items-center justify-center gap-2">
                    <Lock className="h-4 w-4" />
                    <span>Upload Artwork to Place Order</span>
                  </span>
                ) : (
                  <>
                    <span>
                      {isSplit
                        ? `Pay ${formatCurrency(advanceAmount)} (50% Advance)`
                        : `Pay ${formatCurrency(grandTotal)} & Place Order`}
                    </span>
                    <ArrowRight className="h-4 w-4 ml-1.5" />
                  </>
                )}
              </Button>

              <div className="pt-2 text-center text-[11px] text-slate-500 font-medium">
                <span className="flex items-center justify-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>100% Safe & Secure Payment via Razorpay</span>
                </span>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Customer Auth Modal */}
      <CustomerAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          setIsAuthModalOpen(false);
        }}
      />
    </div>
  );
}
