export interface DisplayCartItem {
  id: string;
  name: string;
  variantName?: string;
  note?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isFree?: boolean;
}

export interface DisplayCompletedOrder {
  orderNumber: number;
  total: number;
  paymentType: 'CASH' | 'CARD';
  cashReceived?: number;
  change?: number;
  customerName?: string;
  completedAt: number;
}

export interface DisplayStationState {
  stationId: string;
  stationName: string;
  eventId?: string;
  eventName?: string;
  items: DisplayCartItem[];
  subtotal: number;
  discount: number;
  total: number;
  totalPieces: number;
  orderMode?: string;
  customerName?: string;
  cashReceived?: number;
  change?: number;
  checkoutOpen?: boolean;
  completedOrder?: DisplayCompletedOrder | null;
  updatedAt: number;
  lastActiveAt: number;
}

export interface ScannerReservation {
  stationId: string;
  stationName: string;
  createdAt: number;
  expiresAt: number;
}

export interface ScanRecord {
  code: string;
  stationId: string;
  stationName: string;
  ts: number;
}

const displayStates = new Map<string, DisplayStationState>();
let currentReservation: ScannerReservation | null = null;
const recentScans: ScanRecord[] = [];

const COMPLETED_BANNER_TTL_MS = 10000;

export function setDisplayState(
  stationId: string,
  payload: Partial<DisplayStationState>,
): DisplayStationState {
  const prev = displayStates.get(stationId);
  const now = Date.now();

  // Preserve recent completedOrder banner when cart clears right after checkout,
  // unless a new item is added or a new completedOrder is explicitly supplied.
  let completedOrder = payload.completedOrder;
  const incomingItems = Array.isArray(payload.items) ? payload.items : prev?.items ?? [];

  if (completedOrder === undefined) {
    if (
      incomingItems.length === 0 &&
      prev?.completedOrder &&
      now - prev.completedOrder.completedAt < COMPLETED_BANNER_TTL_MS
    ) {
      completedOrder = prev.completedOrder;
    } else if (incomingItems.length > 0) {
      completedOrder = null;
    } else {
      completedOrder = null;
    }
  }

  const next: DisplayStationState = {
    stationId,
    stationName: payload.stationName || prev?.stationName || 'Cassa',
    eventId: payload.eventId ?? prev?.eventId,
    eventName: payload.eventName ?? prev?.eventName,
    items: incomingItems,
    subtotal: typeof payload.subtotal === 'number' ? payload.subtotal : prev?.subtotal ?? 0,
    discount: typeof payload.discount === 'number' ? payload.discount : prev?.discount ?? 0,
    total: typeof payload.total === 'number' ? payload.total : prev?.total ?? 0,
    totalPieces:
      typeof payload.totalPieces === 'number'
        ? payload.totalPieces
        : incomingItems.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0),
    orderMode: payload.orderMode ?? prev?.orderMode,
    customerName: payload.customerName ?? '',
    cashReceived: payload.cashReceived,
    change: payload.change,
    checkoutOpen: Boolean(payload.checkoutOpen),
    completedOrder: completedOrder ?? null,
    updatedAt: now,
    lastActiveAt: now,
  };

  displayStates.set(stationId, next);
  return next;
}

export function getDisplayState(stationId: string): DisplayStationState | undefined {
  const state = displayStates.get(stationId);
  if (!state) return undefined;
  const now = Date.now();
  if (state.completedOrder && now - state.completedOrder.completedAt >= COMPLETED_BANNER_TTL_MS) {
    state.completedOrder = null;
  }
  return state;
}

export function getAllDisplayStates(): DisplayStationState[] {
  const now = Date.now();
  const out: DisplayStationState[] = [];
  for (const state of displayStates.values()) {
    if (state.completedOrder && now - state.completedOrder.completedAt >= COMPLETED_BANNER_TTL_MS) {
      state.completedOrder = null;
    }
    out.push(state);
  }
  return out;
}

export function reserveScanner(
  stationId: string,
  stationName: string,
  durationMs = 25000,
): ScannerReservation {
  const now = Date.now();
  const clamped = Math.min(120000, Math.max(5000, durationMs));
  currentReservation = {
    stationId,
    stationName,
    createdAt: now,
    expiresAt: now + clamped,
  };
  return currentReservation;
}

export function getScannerReservation(): ScannerReservation | null {
  if (!currentReservation) return null;
  if (Date.now() >= currentReservation.expiresAt) {
    currentReservation = null;
    return null;
  }
  return currentReservation;
}

export function clearScannerReservation(stationId?: string): void {
  if (!currentReservation) return;
  if (!stationId || currentReservation.stationId === stationId) {
    currentReservation = null;
  }
}

export function recordScan(record: ScanRecord): void {
  recentScans.unshift(record);
  if (recentScans.length > 10) recentScans.length = 10;
}

export function getRecentScans(): ScanRecord[] {
  return recentScans;
}

/**
 * Extracts a Pro Loco order code (PL-...) from raw QR text or URL query strings.
 */
export function normalizeProLocoCode(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';

  // Match explicit PL-XXXX anywhere in the string (works for plain codes and URLs)
  const explicitMatch = trimmed.match(/PL-[0-9A-Za-z]+/i);
  if (explicitMatch) {
    return explicitMatch[0].toUpperCase();
  }

  // Try extracting ?code=... or ?ordine=... from URL
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const u = new URL(trimmed);
      const q = u.searchParams.get('code') || u.searchParams.get('codice') || u.searchParams.get('ordine');
      if (q) {
        const cleaned = q.trim().toUpperCase();
        return cleaned.startsWith('PL-') ? cleaned : `PL-${cleaned}`;
      }
    }
  } catch {}

  // Plain alphanumeric code
  const upper = trimmed.toUpperCase();
  if (/^[0-9A-Z]+$/.test(upper)) {
    return `PL-${upper}`;
  }
  return upper;
}
