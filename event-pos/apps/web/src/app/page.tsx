"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { useCartStore } from "@/store/useCartStore";
import { Product, ProductVariant, CartItem } from "@event-pos/shared-types";
import {
  Loader2,
  Search,
  Settings,
  ChefHat,
  QrCode,
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  X,
  PauseCircle,
  Play,
  Trash2,
  StickyNote,
  Keyboard,
  ChevronUp,
  ChevronDown,
  Gift,
  Banknote,
  CreditCard,
  Sparkles,
  UtensilsCrossed,
  Beer,
  Sandwich,
  CakeSlice,
  Wine,
  Coffee,
  ShoppingBag,
  WifiOff,
  ArrowLeft,
  SlidersHorizontal,
  Check,
  Delete,
  Monitor,
  Camera,
  ExternalLink,
  Copy,
} from "lucide-react";
import Link from "next/link";
import { apiFetch, getApiBase } from "@/lib/api";
import { useSocket, ConnectionBadge } from "@/hooks/useSocket";

interface CategoryDef {
  id: string;
  name: string;
  orderIndex: number;
  quickNotes?: string;
}

const SAGRA_NOTE_PRESETS = [
  "Senza cipolla",
  "Ben cotto",
  "Poco cotto",
  "Senza salsa",
  "Senza formaggio",
  "Poco sale",
  "Al sacco / Asporto",
  "Urgente",
];

const QWERTY_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

function getCategoryVisual(catName?: string) {
  const n = (catName || "").toLowerCase();
  if (n.includes("birr")) return { Icon: Beer, bg: "bg-amber-100 text-amber-800" };
  if (n.includes("panin") || n.includes("burger")) return { Icon: Sandwich, bg: "bg-orange-100 text-orange-800" };
  if (n.includes("dolc") || n.includes("dessert")) return { Icon: CakeSlice, bg: "bg-pink-100 text-pink-800" };
  if (n.includes("vin") || n.includes("bar") || n.includes("drink") || n.includes("bev"))
    return { Icon: Wine, bg: "bg-sky-100 text-sky-800" };
  if (n.includes("caff")) return { Icon: Coffee, bg: "bg-stone-200 text-stone-800" };
  return { Icon: UtensilsCrossed, bg: "bg-[#EAE7FF] text-[#281E78]" };
}

export default function POS() {
  const [categories, setCategories] = useState<CategoryDef[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [eventId, setEventId] = useState<string | null>(null);
  const [stationId, setStationId] = useState<string | null>(null);
  const [stationName, setStationName] = useState<string>("Cassa 1");
  const [defaultUserId, setDefaultUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // UI & Layout state ("Resto" Touch Experience)
  const [orderMode, setOrderMode] = useState<"TAVOLO" | "ASPORTO" | "BANCO">("TAVOLO");
  const [orderLineTab, setOrderLineTab] = useState<"SOSPESI" | "TOP">("SOSPESI");
  const [showOrderLine, setShowOrderLine] = useState(true);
  const [denseGrid, setDenseGrid] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Modals & Virtual Keyboards
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<Product | null>(null);
  const [customerName, setCustomerName] = useState<string>("");
  const [suspendedOrders, setSuspendedOrders] = useState<any[]>([]);
  const [noteModalItem, setNoteModalItem] = useState<CartItem | null>(null);
  const [customNoteText, setCustomNoteText] = useState("");
  const [suspendNameModal, setSuspendNameModal] = useState(false);
  const [suspendNameText, setSuspendNameText] = useState("");
  const [showSearchKeyboard, setShowSearchKeyboard] = useState(false);
  const [showOrderCodeModal, setShowOrderCodeModal] = useState(false);
  const [orderCodeInput, setOrderCodeInput] = useState("");
  const [orderCodeError, setOrderCodeError] = useState<string | null>(null);
  const [showDevicesModal, setShowDevicesModal] = useState(false);
  const [devicesTab, setDevicesTab] = useState<"unified-split" | "unified-single" | "legacy-http">("unified-split");
  const [legacyMode, setLegacyMode] = useState<"split" | "single">("split");
  const [serverNetInfo, setServerNetInfo] = useState<{
    ip: string;
    port: number;
    httpsPort: number;
    httpsActive: boolean;
  }>({ ip: "localhost", port: 3001, httpsPort: 3443, httpsActive: true });
  const [scannerReservedUntil, setScannerReservedUntil] = useState<number | null>(null);
  const [scannerCountdown, setScannerCountdown] = useState<number>(0);

  // Checkout state
  const [cashReceived, setCashReceived] = useState<string>("");
  const [fixedDiscount, setFixedDiscount] = useState<string>("");
  const [percentDiscount, setPercentDiscount] = useState<string>("");
  const [freeItems, setFreeItems] = useState<Set<string>>(new Set());
  const [discountPadMode, setDiscountPadMode] = useState<"FIXED" | "PERCENT">("FIXED");
  const [showDiscountPad, setShowDiscountPad] = useState(false);

  // Non-blocking Toast
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast((prev) => (prev?.message === message ? null : prev)), 3200);
  }, []);

  const suspendNameRef = useRef<HTMLInputElement>(null);
  const orderCodeInputRef = useRef<HTMLInputElement>(null);
  const orderSummaryListRef = useRef<HTMLDivElement>(null);
  const eventIdRef = useRef<string | null>(null);
  const stationIdRef = useRef<string | null>(null);
  const lastProcessedScanRef = useRef<{ code: string; ts: number }>({ code: "", ts: 0 });
  const incomingScanHandlerRef = useRef<(code: string) => void>(() => {});

  useEffect(() => {
    eventIdRef.current = eventId;
  }, [eventId]);
  useEffect(() => {
    stationIdRef.current = stationId;
  }, [stationId]);

  const cart = useCartStore();
  const { status: connStatus, on } = useSocket({ eventId, stationId });

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {}
  };

  // ── Data Fetchers ──────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/products?eventId=${evId}`);
      setProducts(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("fetchProducts error:", e);
    }
  }, []);

  const fetchCategories = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/categories?eventId=${evId}`);
      setCategories(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("fetchCategories error:", e);
    }
  }, []);

  const fetchSuspended = useCallback(async (evIdOverride?: string, stIdOverride?: string) => {
    const evId = evIdOverride || eventIdRef.current;
    const stId = stIdOverride || stationIdRef.current;
    if (!evId) return;
    try {
      const query = stId
        ? `/orders/suspended?eventId=${evId}&stationId=${stId}`
        : `/orders/suspended?eventId=${evId}`;
      const data = await apiFetch(query);
      const list = Array.isArray(data) ? data : [];
      setSuspendedOrders(list);
    } catch {}
  }, []);

  // ── Init (Pre-carica anche userId per azzerare latenza al Checkout!) ───────
  useEffect(() => {
    async function init() {
      try {
        const events = await apiFetch("/events");
        if (!events?.length) {
          setInitError("Nessun evento attivo trovato. Configura l'evento dall'Amministrazione.");
          return;
        }

        const evId: string = events[0].id;
        setEventId(evId);
        eventIdRef.current = evId;

        const [stationsData, catsData, usersData, prodsData] = await Promise.all([
          apiFetch(`/stations?eventId=${evId}`),
          apiFetch(`/categories?eventId=${evId}`),
          apiFetch(`/users?eventId=${evId}`).catch(() => []),
          apiFetch(`/products?eventId=${evId}`),
        ]);

        if (!stationsData?.length) {
          setInitError("Nessuna stazione cassa configurata per questo evento.");
          return;
        }

        if (usersData?.[0]?.id) {
          setDefaultUserId(usersData[0].id);
        }

        const savedStation = (() => {
          try {
            return JSON.parse(localStorage.getItem("pos_station") || "null");
          } catch {
            return null;
          }
        })();

        let resolvedStationId = "";
        let resolvedStationName = "";

        if (savedStation?.stationId && stationsData.find((s: any) => s.id === savedStation.stationId)) {
          resolvedStationId = savedStation.stationId;
          resolvedStationName = savedStation.stationName || "Cassa";
        } else if (stationsData.length === 1) {
          resolvedStationId = stationsData[0].id;
          resolvedStationName = stationsData[0].name || "Cassa 1";
          localStorage.setItem(
            "pos_station",
            JSON.stringify({ stationId: resolvedStationId, stationName: resolvedStationName, eventId: evId }),
          );
        } else {
          localStorage.removeItem("pos_station");
          window.location.href = "/setup";
          return;
        }

        setStationId(resolvedStationId);
        setStationName(resolvedStationName);
        stationIdRef.current = resolvedStationId;

        if (resolvedStationId) {
          try {
            fetch("http://127.0.0.1:3002/set-station", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ stationId: resolvedStationId, stationName: resolvedStationName }),
            }).catch(() => {});
          } catch {}
        }

        setCategories(Array.isArray(catsData) ? catsData : []);
        setProducts(Array.isArray(prodsData) ? prodsData : []);
        await fetchSuspended(evId, resolvedStationId);
      } catch (e: any) {
        setInitError(`Impossibile connettersi al server. Verifica che sia avviato. (${e?.message || ""})`);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [fetchSuspended]);

  // ── Socket Listeners (Zero Thundering Herd su new-order!) ──────────────────
  useEffect(() => {
    const unsubUpdated = on("product-updated", () => {
      if (eventIdRef.current) fetchProducts(eventIdRef.current);
    });
    const unsubDeleted = on("product-deleted", () => {
      if (eventIdRef.current) fetchProducts(eventIdRef.current);
    });
    const unsubNew = on("new-product", () => {
      if (eventIdRef.current) fetchProducts(eventIdRef.current);
    });
    const unsubBulk = on("bulk-products-created", () => {
      if (eventIdRef.current) fetchProducts(eventIdRef.current);
    });
    const unsubOrder = on("new-order", (incomingOrder: any) => {
      if (incomingOrder?.items?.length) {
        // Aggiorna stock e popolarità direttamente in memoria senza tempesta HTTP!
        const deltas = new Map<string, number>();
        incomingOrder.items.forEach((it: any) => {
          if (it.productId) {
            deltas.set(it.productId, (deltas.get(it.productId) || 0) + (Number(it.quantity) || 0));
          }
        });
        setProducts((prev) =>
          prev.map((p) => {
            const d = deltas.get(p.id);
            if (!d) return p;
            return {
              ...p,
              stock: typeof p.stock === "number" ? Math.max(0, p.stock - d) : p.stock,
              popularity: (Number(p.popularity) || 0) + d,
            };
          }),
        );
      } else if (eventIdRef.current) {
        fetchProducts(eventIdRef.current);
      }
    });
    const unsubAvail = on("product-availability-changed", (data: any) => {
      setProducts((prev) =>
        prev.map((p) => (p.id === data.productId ? { ...p, available: data.available } : p)),
      );
    });
    const unsubCat = on("category-updated", () => {
      if (eventIdRef.current) fetchCategories(eventIdRef.current);
    });
    const unsubStorno = on("order-stornato", () => {
      fetchSuspended();
    });
    const unsubSusp = on("suspended-order-updated", () => {
      fetchSuspended();
    });
    const unsubQrScan = on("scanner-qr-code", (payload: any) => {
      if (!payload || !payload.code) return;
      if (payload.stationId && stationIdRef.current && payload.stationId !== stationIdRef.current) {
        return;
      }
      const ts = Number(payload.ts) || Date.now();
      if (
        lastProcessedScanRef.current.code === payload.code &&
        Math.abs(ts - lastProcessedScanRef.current.ts) < 1500
      ) {
        return;
      }
      lastProcessedScanRef.current = { code: payload.code, ts };
      setScannerReservedUntil(null);
      incomingScanHandlerRef.current(payload.code);
    });

    return () => {
      unsubUpdated();
      unsubDeleted();
      unsubNew();
      unsubBulk();
      unsubOrder();
      unsubAvail();
      unsubCat();
      unsubStorno();
      unsubSusp();
      unsubQrScan();
    };
  }, [on, fetchProducts, fetchCategories, fetchSuspended]);

  // ── Currency & Helpers ─────────────────────────────────────────────────────
  const roundCurrency = (val: number): number =>
    Math.round((Number(val) + Number.EPSILON) * 100) / 100;

  const resolveItemNoteAndVariant = (i: CartItem) => {
    // Supporta sia il nuovo campo i.note sia eventuali vecchi item salvati in localStorage
    if (i.note) {
      return {
        variantId: i.variant && i.variant.id !== "note" ? i.variant.id : undefined,
        variantName: i.variant && i.variant.id !== "note" ? i.variant.name : undefined,
        note: i.note,
      };
    }
    const fullVariantName = i.variant?.name ?? "";
    if (i.variant?.id === "note") {
      return { variantId: undefined, variantName: undefined, note: fullVariantName || undefined };
    }
    const idx = fullVariantName.indexOf(" - ");
    if (idx !== -1) {
      return {
        variantId: i.variant?.id,
        variantName: fullVariantName.substring(0, idx),
        note: fullVariantName.substring(idx + 3),
      };
    }
    return {
      variantId: i.variant?.id,
      variantName: fullVariantName || undefined,
      note: undefined,
    };
  };

  // Quantità totale di un prodotto nel carrello (anche con varianti/note) per lo stepper sulla card!
  const qtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    cart.items.forEach((item) => {
      map.set(item.product.id, (map.get(item.product.id) || 0) + item.quantity);
    });
    return map;
  }, [cart.items]);

  const totalPieces = useMemo(
    () => cart.items.reduce((acc, item) => acc + item.quantity, 0),
    [cart.items],
  );

  // ── Product & Stepper Handlers ─────────────────────────────────────────────
  const isProductDisabled = (p: any) =>
    !p.available || (p.stock !== undefined && p.stock !== null && p.stock <= 0);

  const handleProductAdd = (p: any) => {
    if (isProductDisabled(p)) return;
    if (p.variants?.length > 0) {
      setSelectedProductForVariant(p);
    } else {
      cart.addItem(p);
    }
  };

  const handleProductDecrementFromCard = (p: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const matching = cart.items.filter((i) => i.product.id === p.id);
    if (matching.length === 0) return;
    const last = matching[matching.length - 1];
    if (last.quantity <= 1) {
      cart.removeItem(last.id);
    } else {
      cart.updateQuantity(last.id, last.quantity - 1);
    }
  };

  const handleProductClearFromCard = (p: any, e: React.MouseEvent) => {
    e.stopPropagation();
    cart.items
      .filter((i) => i.product.id === p.id)
      .forEach((i) => cart.removeItem(i.id));
  };

  const handleVariantSelect = (v: ProductVariant) => {
    if (selectedProductForVariant) {
      cart.addItem(selectedProductForVariant, v);
      setSelectedProductForVariant(null);
    }
  };

  const openNoteModal = (item: CartItem) => {
    const parsed = resolveItemNoteAndVariant(item);
    setNoteModalItem(item);
    setCustomNoteText(parsed.note || "");
  };

  const saveItemNote = () => {
    if (!noteModalItem) return;
    cart.setNote(noteModalItem.id, customNoteText.trim());
    setNoteModalItem(null);
    setCustomNoteText("");
  };

  // ── Pro Loco Website / QR Base36 Decoder (PL-...) ──────────────────────────
  const decodificaOrdineProLoco = useCallback((codiceInput: string) => {
    if (!codiceInput || typeof codiceInput !== "string") return [];
    const clean = codiceInput.trim().replace(/^PL-/i, "").toLowerCase();
    if (!clean || !/^[0-9a-z]+$/.test(clean)) {
      throw new Error("Formato codice non valido (es. PL-75T)");
    }

    let val = BigInt(0);
    const b36 = BigInt(36);
    for (const ch of clean) {
      const digit = parseInt(ch, 36);
      if (Number.isNaN(digit)) throw new Error("Carattere non valido nel codice");
      val = val * b36 + BigInt(digit);
    }

    const articoli: { cod: number; qty: number }[] = [];
    const b15 = BigInt(15);
    const b4 = BigInt(4);
    const b63 = BigInt(63);
    const b10 = BigInt(10);
    const b0 = BigInt(0);

    while (val > b0) {
      const qty = Number(val & b15);
      const cod = Number((val >> b4) & b63);
      if (cod > 0 && qty > 0) {
        articoli.unshift({ cod, qty });
      }
      val >>= b10;
    }

    if (articoli.length === 0) {
      throw new Error("Nessun articolo trovato nel codice");
    }
    return articoli;
  }, []);

  const applyProLocoOrderCode = useCallback(
    (rawInput: string, source: "manual" | "scanner" = "manual") => {
      const raw = (rawInput || "").trim();
      if (!raw) return;

      setOrderCodeError(null);
      try {
        const articoli = decodificaOrdineProLoco(raw);
        let loadedCount = 0;
        const missingCodes: number[] = [];

        articoli.forEach((art) => {
          const p = products.find(
            (prod) => (prod.code === art.cod || prod.cod === art.cod) && prod.available !== false,
          );
          if (p) {
            cart.addItem(p, undefined, art.qty);
            loadedCount += art.qty;
          } else {
            missingCodes.push(art.cod);
          }
        });

        if (loadedCount > 0) {
          const prefix = source === "scanner" ? "📷 QR fotocamera" : "Codice";
          showToast(`${prefix} (${raw.toUpperCase()}): caricati ${loadedCount} articoli ✓`, "success");
          setOrderCodeInput("");
          setShowOrderCodeModal(false);
        }

        if (missingCodes.length > 0) {
          const missingMsg = `Codici non trovati nel listino attuale: ${missingCodes.join(", ")}`;
          setOrderCodeError(missingMsg);
          showToast(missingMsg, "error");
        }
      } catch (err: any) {
        const msg = err.message || "Formato codice non valido";
        setOrderCodeError(msg);
        showToast(`Errore QR: ${msg}`, "error");
      }
    },
    [decodificaOrdineProLoco, products, cart, showToast],
  );

  useEffect(() => {
    incomingScanHandlerRef.current = (code: string) => {
      applyProLocoOrderCode(code, "scanner");
    };
  }, [applyProLocoOrderCode]);

  const handleLoadOrderCode = useCallback(() => {
    applyProLocoOrderCode(orderCodeInput, "manual");
  }, [orderCodeInput, applyProLocoOrderCode]);

  // ── Server Network Info & Shared Camera Scanner Reservation ────────────────
  const loadServerNetInfo = useCallback(async () => {
    try {
      const info = await apiFetch("/server-info");
      const fallbackHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
      const ip =
        (Array.isArray(info?.localIPs) && info.localIPs[0]) ||
        (fallbackHost !== "localhost" && fallbackHost !== "127.0.0.1" ? fallbackHost : "localhost");
      setServerNetInfo({
        ip,
        port: Number(info?.port) || 3001,
        httpsPort: Number(info?.httpsPort) || 3443,
        httpsActive: info?.httpsActive !== false,
      });
    } catch {
      const fallbackHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
      setServerNetInfo((prev) => ({ ...prev, ip: fallbackHost }));
    }
  }, []);

  const openDevicesModal = useCallback(() => {
    setShowDevicesModal(true);
    loadServerNetInfo();
  }, [loadServerNetInfo]);

  const cancelSharedScanner = useCallback(async () => {
    setScannerReservedUntil(null);
    setScannerCountdown(0);
    if (!stationId) return;
    try {
      await apiFetch(`/scanner/reserve?stationId=${encodeURIComponent(stationId)}`, {
        method: "DELETE",
      });
      showToast("Fotocamera QR sul tablet richiusa (torna al riepilogo)", "info");
    } catch {}
  }, [stationId, showToast]);

  const reserveSharedScanner = useCallback(async () => {
    if (!stationId) return;
    if (scannerReservedUntil && scannerReservedUntil > Date.now()) {
      await cancelSharedScanner();
      return;
    }
    try {
      const res = await apiFetch("/scanner/reserve", {
        method: "POST",
        body: JSON.stringify({
          stationId,
          stationName,
          durationMs: 25000,
        }),
      });
      const exp = res?.reservation?.expiresAt || Date.now() + 25000;
      setScannerReservedUntil(exp);
      showToast(`📷 Fotocamera QR attivata sul tablet per ${stationName} (25s)`, "info");
    } catch (e: any) {
      showToast(`Impossibile attivare la fotocamera sul tablet: ${e?.message || "errore"}`, "error");
    }
  }, [stationId, stationName, scannerReservedUntil, cancelSharedScanner, showToast]);

  useEffect(() => {
    if (!scannerReservedUntil) {
      setScannerCountdown(0);
      return;
    }
    const tick = () => {
      const left = Math.ceil((scannerReservedUntil - Date.now()) / 1000);
      if (left <= 0) {
        setScannerReservedUntil(null);
        setScannerCountdown(0);
      } else {
        setScannerCountdown(left);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [scannerReservedUntil]);

  // ── Checkout & Discounts Math ──────────────────────────────────────────────
  const initialTotal = roundCurrency(
    cart.items.reduce(
      (sum, item) =>
        sum + roundCurrency((item.product.price + (item.variant?.priceDelta || 0)) * item.quantity),
      0,
    ),
  );

  const freeItemsDiscount = roundCurrency(
    cart.items
      .filter((item) => freeItems.has(item.id))
      .reduce(
        (sum, item) =>
          sum + roundCurrency((item.product.price + (item.variant?.priceDelta || 0)) * item.quantity),
        0,
      ),
  );

  const subtotalAfterFree = Math.max(0, roundCurrency(initialTotal - freeItemsDiscount));
  const pd = Math.min(100, Math.max(0, Number(percentDiscount) || 0));
  const percentDiscountAmount = roundCurrency((subtotalAfterFree * pd) / 100);
  const fd = Math.min(Math.max(0, Number(fixedDiscount) || 0), subtotalAfterFree);
  const orderLevelDiscount = Math.min(subtotalAfterFree, roundCurrency(percentDiscountAmount + fd));
  const finalTotal = Math.max(0, roundCurrency(subtotalAfterFree - orderLevelDiscount));
  const totalDiscounts = roundCurrency(initialTotal - finalTotal);
  const cash = Number(cashReceived) || 0;
  const change = Math.max(0, roundCurrency(cash - finalTotal));

  // ── Live Customer Display Sync (Single & Split-Screen 2-Casse) ─────────────
  useEffect(() => {
    if (!stationId) return;
    const timer = window.setTimeout(() => {
      const displayItems = cart.items.map((i) => {
        const parsed = resolveItemNoteAndVariant(i);
        const isFree = freeItems.has(i.id);
        const unitPrice = isFree ? 0 : roundCurrency(i.product.price + (i.variant?.priceDelta || 0));
        return {
          id: i.id,
          name: i.product.name,
          variantName: parsed.variantName,
          note: parsed.note,
          quantity: i.quantity,
          unitPrice,
          lineTotal: roundCurrency(unitPrice * i.quantity),
          isFree,
        };
      });

      apiFetch(`/display/${stationId}`, {
        method: "POST",
        body: JSON.stringify({
          stationId,
          stationName,
          eventId: eventId || undefined,
          items: displayItems,
          subtotal: initialTotal,
          discount: totalDiscounts,
          total: finalTotal,
          totalPieces: cart.items.reduce((sum, item) => sum + item.quantity, 0),
          orderMode,
          customerName: customerName.trim(),
          cashReceived: showCheckout && cash > 0 ? cash : undefined,
          change: showCheckout && cash > 0 ? change : undefined,
          checkoutOpen: showCheckout,
        }),
      }).catch(() => {});
    }, 100);

    return () => window.clearTimeout(timer);
  }, [
    stationId,
    stationName,
    eventId,
    cart.items,
    freeItems,
    initialTotal,
    totalDiscounts,
    finalTotal,
    orderMode,
    customerName,
    showCheckout,
    cash,
    change,
  ]);

  const resetCheckout = () => {
    setShowCheckout(false);
    setCashReceived("");
    setFixedDiscount("");
    setPercentDiscount("");
    setFreeItems(new Set());
    setShowDiscountPad(false);
  };

  const resolveUserId = async (): Promise<string | null> => {
    if (defaultUserId) return defaultUserId;
    if (!eventId) return null;
    const users = await apiFetch(`/users?eventId=${eventId}`);
    const uid = users?.[0]?.id ?? null;
    if (uid) setDefaultUserId(uid);
    return uid;
  };

  // ── Suspended Orders Flow (Safe & Lossless!) ───────────────────────────────
  const saveSuspended = () => {
    if (cart.items.length === 0 || !eventId || !stationId) return;
    setSuspendNameText(customerName || "");
    setSuspendNameModal(true);
    setTimeout(() => suspendNameRef.current?.focus(), 80);
  };

  const confirmSaveSuspended = async () => {
    const name = suspendNameText.trim() || "Tavolo";
    setSuspendNameModal(false);
    setSuspendNameText("");

    try {
      const validUserId = await resolveUserId();
      if (!validUserId) {
        showToast("Nessun operatore cassa configurato.", "error");
        return;
      }

      await apiFetch("/orders", {
        method: "POST",
        body: JSON.stringify({
          eventId,
          stationId,
          userId: validUserId,
          items: cart.items.map((i) => {
            const parsed = resolveItemNoteAndVariant(i);
            const isFree = freeItems.has(i.id);
            const noteWithFree = isFree
              ? parsed.note
                ? `${parsed.note} [OMAGGIO]`
                : "[OMAGGIO]"
              : parsed.note;
            return {
              productId: i.product.id,
              variantId: parsed.variantId,
              variantName: parsed.variantName,
              note: noteWithFree,
              quantity: i.quantity,
              price: isFree ? 0 : i.product.price + (i.variant?.priceDelta || 0),
            };
          }),
          status: "SUSPENDED",
          customerName: name,
        }),
      });

      cart.clearCart();
      setFreeItems(new Set());
      setCustomerName("");
      setOrderLineTab("SOSPESI");
      setShowOrderLine(true);
      fetchSuspended();
      showToast(`Tavolo "${name}" messo in sospeso ✓`, "success");
    } catch (e: any) {
      showToast(`Errore salvataggio sospeso: ${e?.message || "Errore di rete"}`, "error");
    }
  };

  const loadSuspended = async (order: any) => {
    if (cart.items.length > 0) {
      const ok = window.confirm(
        `Il carrello attuale contiene già ${totalPieces} articoli. Vuoi sostituirlo con l'ordine sospeso "${order.customerName || "Tavolo"}"?`,
      );
      if (!ok) return;
    }

    cart.clearCart();
    const nextFree = new Set<string>();

    (order.items || []).forEach((i: any) => {
      if (!i.product) return;
      const rawNote: string = i.note || "";
      const isFree = rawNote.includes("[OMAGGIO]") || (i.priceAtTime === 0 && i.product.price > 0);
      const cleanNote = rawNote.replace(/\s*\[OMAGGIO\]\s*/g, "").trim() || undefined;
      const variantObj: ProductVariant | undefined = i.variantName
        ? {
            id: i.variantId || `var-${i.variantName}`,
            productId: i.productId,
            name: i.variantName,
            priceDelta: isFree ? 0 : roundCurrency(i.priceAtTime - i.product.price),
          }
        : undefined;

      cart.addItem(i.product, variantObj, i.quantity, cleanNote);
    });

    // Ripristina eventuali omaggi dopo aver popolato lo store
    if ((order.items || []).some((i: any) => (i.note || "").includes("[OMAGGIO]"))) {
      const currentItems = useCartStore.getState().items;
      (order.items || []).forEach((i: any, idx: number) => {
        if ((i.note || "").includes("[OMAGGIO]") && currentItems[idx]) {
          nextFree.add(currentItems[idx].id);
        }
      });
    }
    setFreeItems(nextFree);
    setCustomerName(order.customerName || "");

    try {
      await apiFetch(`/orders/${order.id}`, { method: "DELETE" });
    } catch {}
    fetchSuspended();
    showToast(`Ripreso ordine "${order.customerName || "Tavolo"}"`, "info");
  };

  // ── Instant Checkout (<25ms perceived + immediate ESC/POS print!) ──────────
  const checkout = async (paymentType: "CASH" | "CARD" = "CASH") => {
    if (cart.items.length === 0 || !eventId || !stationId || checkoutLoading) return;
    setCheckoutLoading(true);

    try {
      const validUserId = await resolveUserId();
      if (!validUserId) {
        showToast("Errore: nessun utente cassa trovato. Configuralo in Admin.", "error");
        return;
      }

      const defaultCustomerLabel =
        customerName.trim() ||
        (orderMode === "ASPORTO"
          ? "Asporto"
          : orderMode === "BANCO"
          ? "Banco"
          : "Asporto / Generico");

      const orderResult = await apiFetch("/orders", {
        method: "POST",
        body: JSON.stringify({
          eventId,
          stationId,
          userId: validUserId,
          paymentType,
          customerName: defaultCustomerLabel,
          discount: orderLevelDiscount,
          items: cart.items.map((i) => {
            const parsed = resolveItemNoteAndVariant(i);
            const isFree = freeItems.has(i.id);
            const finalNote = isFree
              ? parsed.note
                ? `${parsed.note} [OMAGGIO]`
                : "[OMAGGIO]"
              : parsed.note;

            return {
              productId: i.product.id,
              variantId: parsed.variantId,
              variantName: parsed.variantName,
              note: finalNote,
              quantity: i.quantity,
              price: isFree ? 0 : roundCurrency(i.product.price + (i.variant?.priceDelta || 0)),
            };
          }),
        }),
      });

      // Aggiorna subito lo schermo cliente con conferma ordine e resto
      apiFetch(`/display/${stationId}`, {
        method: "POST",
        body: JSON.stringify({
          stationId,
          stationName,
          eventId,
          items: [],
          subtotal: 0,
          discount: 0,
          total: 0,
          totalPieces: 0,
          checkoutOpen: false,
          completedOrder: {
            orderNumber: orderResult?.orderNumber ?? 0,
            total: finalTotal,
            paymentType,
            cashReceived: paymentType === "CASH" && cash > 0 ? cash : undefined,
            change: paymentType === "CASH" && cash > 0 ? change : undefined,
            customerName: defaultCustomerLabel,
            completedAt: Date.now(),
          },
        }),
      }).catch(() => {});

      cart.clearCart();
      resetCheckout();
      setMobileCartOpen(false);
      setCustomerName("");
      showToast(`Ordine #${orderResult?.orderNumber ?? ""} incassato e inviato in stampa ✓`, "success");
    } catch (e: any) {
      showToast(`Errore pagamento: ${e?.message || "Errore di rete"}`, "error");
    } finally {
      setCheckoutLoading(false);
    }
  };

  const switchStation = () => {
    if (window.confirm(`Vuoi cambiare postazione cassa (attualmente: ${stationName})?`)) {
      localStorage.removeItem("pos_station");
      window.location.href = "/setup";
    }
  };

  // ── Stock & Category Helpers ───────────────────────────────────────────────
  const getStockBadge = (stock: number | undefined | null) => {
    if (stock === undefined || stock === null) {
      return { dot: "bg-emerald-500 ring-emerald-100", label: null };
    }
    if (stock <= 0) {
      return { dot: "bg-rose-500 ring-rose-100", label: "Esaurito" };
    }
    if (stock < 10) {
      return { dot: "bg-rose-500 ring-rose-100", label: `${stock} rim.` };
    }
    if (stock <= 20) {
      return { dot: "bg-amber-400 ring-amber-100", label: `${stock} rim.` };
    }
    return { dot: "bg-emerald-500 ring-emerald-100", label: null };
  };

  const getCategoryNotes = (categoryId: string) => {
    const cat = categories.find((c) => c.id === categoryId);
    return cat?.quickNotes
      ? cat.quickNotes
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  };

  const toggleFreeItem = (id: string) => {
    setFreeItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeCategoriesWithCounts = useMemo(() => {
    return categories
      .map((c) => ({
        ...c,
        count: products.filter((p) => p.categoryId === c.id).length,
      }))
      .filter((c) => c.count > 0);
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter((p) => {
      if (activeCategory && p.categoryId !== activeCategory) return false;
      if (q) {
        const cleanQ = q.replace(/^#/, "");
        const matchName = p.name.toLowerCase().includes(q);
        const matchCode =
          (p.code !== undefined && p.code !== null && String(p.code) === cleanQ) ||
          (p.cod !== undefined && p.cod !== null && String(p.cod) === cleanQ);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });
  }, [products, activeCategory, searchQuery]);

  const bestSellers = useMemo(() => {
    return [...products]
      .filter((p) => (Number(p.popularity) || 0) > 0 && !isProductDisabled(p))
      .sort((a, b) => (Number(b.popularity) || 0) - (Number(a.popularity) || 0))
      .slice(0, 6);
  }, [products]);

  // ── Numpad Helper for Cash & Discount Pads ─────────────────────────────────
  const handleDiscountKey = (key: string) => {
    const current = discountPadMode === "FIXED" ? fixedDiscount : percentDiscount;
    const setter = discountPadMode === "FIXED" ? setFixedDiscount : setPercentDiscount;
    if (discountPadMode === "FIXED") setPercentDiscount("");
    else setFixedDiscount("");

    if (key === "C") {
      setter("");
      return;
    }
    if (key === "BS") {
      setter(current.slice(0, -1));
      return;
    }
    if (key === ".") {
      if (current.includes(".")) return;
      setter(current ? `${current}.` : "0.");
      return;
    }
    const next = current === "0" ? key : `${current}${key}`;
    if (discountPadMode === "PERCENT" && Number(next) > 100) {
      setter("100");
      return;
    }
    setter(next);
  };

  const handleCashKey = (key: string) => {
    if (key === "C") {
      setCashReceived("");
      return;
    }
    if (key === "BS") {
      setCashReceived((prev) => prev.slice(0, -1));
      return;
    }
    if (key === "EXACT") {
      setCashReceived(finalTotal.toFixed(2));
      return;
    }
    if (key === "+0.5") {
      setCashReceived((prev) => roundCurrency((Number(prev) || 0) + 0.5).toString());
      return;
    }
    if (key === ".") {
      setCashReceived((prev) => (prev.includes(".") ? prev : prev ? `${prev}.` : "0."));
      return;
    }
    setCashReceived((prev) => (prev === "0" ? key : `${prev}${key}`));
  };

  // ── Loading & Error Views ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen resto-shell text-white gap-4">
        <div className="w-16 h-16 rounded-3xl bg-[#C8C3FF]/20 border border-[#C8C3FF]/30 flex items-center justify-center">
          <Loader2 className="animate-spin w-8 h-8 text-[#C8C3FF]" />
        </div>
        <p className="text-white/75 font-semibold">Avvio cassa touch in corso...</p>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="flex flex-col items-center justify-center h-screen resto-shell p-6 text-center">
        <div className="bg-white rounded-[28px] p-8 max-w-md w-full shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <WifiOff className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#141519] mb-2">Impossibile avviare la Cassa</h2>
          <p className="text-slate-600 text-sm mb-6">{initError}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 rounded-full bg-[#141519] text-white font-bold text-sm"
            >
              Riprova connessione
            </button>
            <Link
              href="/admin"
              className="px-6 py-3 rounded-full bg-[#C8C3FF] text-[#141519] font-bold text-sm"
            >
              Vai in Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CHECKOUT FULL-SCREEN VIEW (Resto Palette, Touch Numpads, Fast Cash, Omaggi)
  // ══════════════════════════════════════════════════════════════════════════
  if (showCheckout) {
    return (
      <div
        onContextMenu={(e) => e.preventDefault()}
        className="resto-shell p-2.5 sm:p-3.5 h-screen h-[100dvh] overflow-hidden touch-screen-root flex flex-col"
      >
        {/* Top Dark Header */}
        <header className="flex items-center justify-between gap-3 px-2 pb-2.5 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetCheckout}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#252831] hover:bg-[#323643] text-white font-bold text-xs sm:text-sm border border-white/10 active:scale-95 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Torna al Menu</span>
            </button>
            <div>
              <h1 className="text-white font-extrabold text-base sm:text-xl tracking-tight leading-none">
                Incasso &amp; Scontrino
              </h1>
              <p className="text-white/50 text-xs font-medium mt-0.5">
                {stationName} · {customerName || orderMode}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionBadge status={connStatus} dark />
            <button
              type="button"
              onClick={toggleFullscreen}
              className="w-10 h-10 rounded-full bg-[#252831] hover:bg-[#323643] text-white/90 flex items-center justify-center border border-white/10"
              title="Schermo Intero"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Two-Panel Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden">
          {/* Left Panel: Order Items + Omaggi + Touch Scroll + Discounts */}
          <section className="lg:col-span-7 resto-canvas rounded-[26px] p-4 sm:p-5 flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg sm:text-xl font-black text-[#141519] tracking-tight">
                  Riepilogo Articoli
                </h2>
                <span className="px-3 py-1 rounded-full bg-[#C8C3FF] text-[#141519] text-xs font-extrabold">
                  {totalPieces} {totalPieces === 1 ? "pezzo" : "pezzi"}
                </span>
              </div>

              {/* Touch Up / Down Scroll Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => orderSummaryListRef.current?.scrollBy({ top: -180, behavior: "smooth" })}
                  className="w-11 h-11 rounded-full bg-white hover:bg-[#F5F4FF] border border-black/10 text-[#141519] flex items-center justify-center shadow-sm active:scale-90 transition"
                  title="Scorri su"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => orderSummaryListRef.current?.scrollBy({ top: 180, behavior: "smooth" })}
                  className="w-11 h-11 rounded-full bg-white hover:bg-[#F5F4FF] border border-black/10 text-[#141519] flex items-center justify-center shadow-sm active:scale-90 transition"
                  title="Scorri giù"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Items List */}
            <div
              ref={orderSummaryListRef}
              className="flex-1 overflow-y-auto touch-scroll space-y-2 pr-1"
            >
              {cart.items.map((item) => {
                const isFree = freeItems.has(item.id);
                const parsed = resolveItemNoteAndVariant(item);
                const linePrice = roundCurrency(
                  (item.product.price + (item.variant?.priceDelta || 0)) * item.quantity,
                );
                return (
                  <div
                    key={item.id}
                    className={`rounded-2xl p-3.5 bg-white border transition flex items-center justify-between gap-3 shadow-sm ${
                      isFree ? "border-emerald-400 bg-emerald-50/70" : "border-black/[0.05]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-[#141519] text-white text-xs font-black">
                          {item.quantity}×
                        </span>
                        {(item.product.code ?? item.product.cod) && (
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                            #{item.product.code ?? item.product.cod}
                          </span>
                        )}
                        <span className="font-extrabold text-sm sm:text-base text-[#141519] truncate">
                          {item.product.name}
                        </span>
                      </div>
                      {(parsed.variantName || parsed.note) && (
                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5 ml-1">
                          {parsed.variantName && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#E5E2FF] text-[#231B6B] text-xs font-bold">
                              {parsed.variantName}
                            </span>
                          )}
                          {parsed.note && (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                              ✏️ {parsed.note}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFreeItem(item.id)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition active:scale-95 ${
                          isFree
                            ? "bg-[#CCF35A] text-[#141519] shadow-sm"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                        }`}
                        title="Segna articolo come Omaggio"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>{isFree ? "Omaggio ✓" : "Omaggio"}</span>
                      </button>

                      <div className="min-w-[82px] text-right px-3 py-1.5 rounded-full bg-[#E4EEF3] font-black text-sm text-[#141519]">
                        {isFree ? (
                          <span className="text-emerald-700">€0,00</span>
                        ) : (
                          `€${linePrice.toFixed(2)}`
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Discounts Strip */}
            <div className="mt-3 pt-3 border-t border-black/10 shrink-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  Sconti Rapidi &amp; Omaggi
                </span>
                {(fixedDiscount || percentDiscount || freeItems.size > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFixedDiscount("");
                      setPercentDiscount("");
                      setFreeItems(new Set());
                    }}
                    className="text-xs font-extrabold text-rose-600 hover:underline"
                  >
                    Azzera sconti (-€{totalDiscounts.toFixed(2)})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: "-1 €", fn: () => { setFixedDiscount("1"); setPercentDiscount(""); } },
                  { label: "-2 €", fn: () => { setFixedDiscount("2"); setPercentDiscount(""); } },
                  { label: "-5 €", fn: () => { setFixedDiscount("5"); setPercentDiscount(""); } },
                  { label: "-10%", fn: () => { setPercentDiscount("10"); setFixedDiscount(""); } },
                  { label: "-20%", fn: () => { setPercentDiscount("20"); setFixedDiscount(""); } },
                  { label: "Omaggio 100%", fn: () => { setPercentDiscount("100"); setFixedDiscount(""); } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={preset.fn}
                    className="px-3.5 py-2 rounded-full bg-white hover:bg-[#C8C3FF] text-[#141519] font-extrabold text-xs border border-black/10 shadow-sm active:scale-95 transition"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowDiscountPad((v) => !v)}
                  className={`px-4 py-2 rounded-full font-extrabold text-xs border transition ${
                    showDiscountPad
                      ? "bg-[#141519] text-white border-[#141519]"
                      : "bg-[#E5E2FF] text-[#141519] border-indigo-200"
                  }`}
                >
                  {showDiscountPad ? "Chiudi Tastierino" : "Altro Sconto..."}
                </button>
              </div>

              {/* Custom Touch Discount Keypad (with Decimal '.' key!) */}
              {showDiscountPad && (
                <div className="mt-3 bg-white rounded-2xl p-3 border border-black/10 shadow-md">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="inline-flex rounded-full bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountPadMode("FIXED");
                          setPercentDiscount("");
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
                          discountPadMode === "FIXED"
                            ? "bg-[#141519] text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Sconto €
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDiscountPadMode("PERCENT");
                          setFixedDiscount("");
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold ${
                          discountPadMode === "PERCENT"
                            ? "bg-[#141519] text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Sconto %
                      </button>
                    </div>
                    <div className="px-4 py-1.5 rounded-xl bg-slate-100 font-mono font-black text-base text-[#141519]">
                      {discountPadMode === "FIXED"
                        ? `€ ${fixedDiscount || "0"}`
                        : `${percentDiscount || "0"} %`}
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-1.5">
                    {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "BS"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleDiscountKey(k)}
                        className="h-11 rounded-xl bg-slate-100 hover:bg-[#C8C3FF] font-black text-sm text-[#141519] active:scale-95 transition flex items-center justify-center"
                      >
                        {k === "BS" ? <Delete className="w-4 h-4" /> : k}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right Panel: Lavender Payment, Change Calculator & Giant Pay Buttons */}
          <section className="lg:col-span-5 resto-order-panel rounded-[26px] p-4 sm:p-5 flex flex-col justify-between overflow-y-auto touch-scroll shadow-xl">
            <div>
              {/* Total Box */}
              <div className="bg-white rounded-[22px] p-4 shadow-sm mb-3">
                {totalDiscounts > 0 && (
                  <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                    <span>Subtotale €{initialTotal.toFixed(2)}</span>
                    <span className="text-emerald-700">-€{totalDiscounts.toFixed(2)} sconto</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-extrabold text-slate-600 uppercase tracking-wide">
                    Totale da Pagare
                  </span>
                  <span className="text-3xl sm:text-4xl font-black text-[#141519] tracking-tight">
                    €{finalTotal.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Fast Banknotes */}
              <div className="mb-2.5">
                <div className="flex items-center justify-between mb-1.5 px-1">
                  <span className="text-xs font-extrabold text-[#141519]/80 uppercase tracking-wider">
                    Calcolatore Resto Rapido
                  </span>
                  {cashReceived && (
                    <button
                      type="button"
                      onClick={() => setCashReceived("")}
                      className="text-xs font-extrabold text-[#141519] underline"
                    >
                      Azzera contanti
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[5, 10, 20, 50, 100].map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      onClick={() =>
                        setCashReceived((prev) =>
                          roundCurrency((Number(prev) || 0) + bill).toString(),
                        )
                      }
                      className="h-11 rounded-2xl bg-white/90 hover:bg-white text-[#141519] font-black text-xs sm:text-sm shadow-sm active:scale-95 transition"
                    >
                      +{bill}€
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleCashKey("EXACT")}
                    className="h-11 rounded-2xl bg-[#141519] text-[#CCF35A] font-black text-xs shadow-sm active:scale-95 transition"
                  >
                    Esatto
                  </button>
                </div>
              </div>

              {/* Cash Received & Change Readout */}
              <div className="grid grid-cols-2 gap-2.5 mb-2.5">
                <div className="bg-white/85 rounded-2xl px-3.5 py-2.5">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Contanti ricevuti</div>
                  <div className="text-xl font-black font-mono text-[#141519]">
                    €{cashReceived || "0.00"}
                  </div>
                </div>
                <div className="bg-[#CCF35A] rounded-2xl px-3.5 py-2.5 shadow-sm">
                  <div className="text-[11px] font-extrabold text-[#222E05] uppercase">Resto cliente</div>
                  <div className="text-xl font-black font-mono text-[#141519]">
                    €{change.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Touch Cash Numpad */}
              <div className="grid grid-cols-4 gap-1.5 mb-3">
                {["7", "8", "9", "C", "4", "5", "6", "BS", "1", "2", "3", "+0.5", "0", "00", ".", "EXACT"].map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCashKey(key)}
                      className={`h-11 rounded-2xl font-black text-sm active:scale-95 transition flex items-center justify-center shadow-sm ${
                        key === "C"
                          ? "bg-rose-100 text-rose-800"
                          : key === "EXACT"
                          ? "bg-[#141519] text-white text-xs"
                          : "bg-white hover:bg-[#F7F6FF] text-[#141519]"
                      }`}
                    >
                      {key === "BS" ? (
                        <Delete className="w-4 h-4" />
                      ) : key === "EXACT" ? (
                        "Esatto"
                      ) : (
                        key
                      )}
                    </button>
                  ),
                )}
              </div>
            </div>

            {/* Giant Primary Payment Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => checkout("CASH")}
                className="h-16 rounded-full bg-[#141519] hover:bg-[#22252E] text-white font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg active:scale-[0.98] transition disabled:opacity-50"
              >
                {checkoutLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin text-[#CCF35A]" />
                ) : (
                  <Banknote className="w-5 h-5 text-[#CCF35A]" />
                )}
                <span>CONTANTI</span>
              </button>

              <button
                type="button"
                disabled={checkoutLoading}
                onClick={() => checkout("CARD")}
                className="h-16 rounded-full bg-white hover:bg-[#F7F6FF] text-[#141519] border-2 border-[#141519] font-black text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg active:scale-[0.98] transition disabled:opacity-50"
              >
                {checkoutLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <CreditCard className="w-5 h-5 text-indigo-600" />
                )}
                <span>CARTA / POS</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MAIN POS TERMINAL VIEW ("Resto" Touch UI — Obsidian + Mint/Mist + Lavender)
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="resto-shell p-2 sm:p-3.5 h-screen h-[100dvh] overflow-hidden touch-screen-root flex flex-col relative"
    >
      {/* Non-Blocking Toast Banner */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-5 py-3 rounded-full font-extrabold text-sm shadow-2xl flex items-center gap-2.5 border ${
            toast.type === "error"
              ? "bg-rose-600 text-white border-rose-400"
              : toast.type === "info"
              ? "bg-[#141519] text-white border-white/15"
              : "bg-[#141519] text-[#CCF35A] border-[#CCF35A]/40"
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── TOP DARK OBSIDIAN HEADER BAR (Resto Reference) ──────────────────── */}
      <header className="flex items-center justify-between gap-2.5 px-2 pb-2.5 shrink-0">
        {/* Left: Brand Emblem + Station Pill */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#C8C3FF] via-[#D9E8A5] to-[#CCF35A] flex items-center justify-center text-[#141519] font-black text-base shadow">
            S
          </div>
          <span className="text-white font-extrabold text-base sm:text-lg tracking-tight hidden sm:inline">
            SagraPOS
          </span>
        </div>

        {/* Center Navigation Capsule (Menu / Sospesi / QR / KDS) */}
        <nav className="flex items-center gap-1 bg-[#22242D] border border-white/[0.08] rounded-full p-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setActiveCategory(null);
              setSearchQuery("");
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C8C3FF] text-[#141519] font-extrabold text-xs whitespace-nowrap shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOrderLineTab("SOSPESI");
              setShowOrderLine((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
              showOrderLine && orderLineTab === "SOSPESI"
                ? "bg-white/15 text-white"
                : "text-white/70 hover:text-white"
            }`}
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Sospesi</span>
            {suspendedOrders.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#CCF35A] text-[#141519] text-[10px] font-black">
                {suspendedOrders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setOrderCodeError(null);
              setShowOrderCodeModal(true);
              setTimeout(() => orderCodeInputRef.current?.focus(), 80);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-[#CCF35A] hover:bg-white/10 whitespace-nowrap transition"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Codice QR</span>
          </button>

          <button
            type="button"
            onClick={reserveSharedScanner}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
              scannerCountdown > 0
                ? "bg-[#CCF35A] text-[#141519] shadow-sm animate-pulse"
                : "text-white/85 hover:text-white hover:bg-white/10"
            }`}
            title={
              scannerCountdown > 0
                ? "Tocca per richiudere la fotocamera sul tablet e tornare al riepilogo"
                : "Attiva subito la fotocamera QR sul tablet cliente (25s)"
            }
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{scannerCountdown > 0 ? `Chiudi Cam (${scannerCountdown}s)` : "Cam QR"}</span>
          </button>

          <button
            type="button"
            onClick={openDevicesModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white/80 hover:text-white hover:bg-white/10 whitespace-nowrap transition"
            title="Collega Tablet (Schermo Cliente + Fotocamera QR 2-in-1)"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Display</span>
          </button>

          <Link
            href="/kds"
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold text-white/70 hover:text-white whitespace-nowrap transition"
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>Cucina</span>
          </Link>
        </nav>

        {/* Search Capsule (with Virtual Touch Keyboard toggle) */}
        <div className="hidden md:flex items-center gap-1.5 bg-[#22242D] border border-white/[0.08] rounded-full px-3.5 py-1.5 flex-1 max-w-[290px]">
          <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cerca piatto o #codice..."
            className="bg-transparent text-white placeholder:text-white/40 text-xs font-medium w-full focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-white/50 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSearchKeyboard((v) => !v)}
            className={`p-1 rounded-full transition ${
              showSearchKeyboard ? "bg-[#C8C3FF] text-[#141519]" : "text-white/60 hover:text-white"
            }`}
            title="Tastiera Touch a schermo"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right Controls: Admin Gear + Fullscreen + Cashier Station Pill */}
        <div className="flex items-center gap-1.5 shrink-0">
          <ConnectionBadge status={connStatus} dark />

          <Link
            href="/admin"
            className="w-9 h-9 rounded-full bg-[#22242D] hover:bg-[#2F323E] text-white/85 flex items-center justify-center border border-white/[0.08] transition"
            title="Amministrazione & Chiusura Cassa"
          >
            <Settings className="w-4 h-4" />
          </Link>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-full bg-[#22242D] hover:bg-[#2F323E] text-white/85 flex items-center justify-center border border-white/[0.08] transition"
            title={isFullscreen ? "Esci da schermo intero" : "Schermo intero"}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={switchStation}
            className="inline-flex items-center gap-2 pl-3 pr-2 py-1 rounded-full bg-[#22242D] hover:bg-[#2F323E] border border-white/[0.08] text-white text-xs font-bold transition"
            title="Tocca per cambiare postazione cassa"
          >
            <span className="max-w-[96px] truncate">{stationName}</span>
            <span className="w-6 h-6 rounded-full bg-[#C8C3FF] text-[#141519] flex items-center justify-center font-black text-[11px]">
              <Monitor className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>
      </header>

      {/* ── MAIN WORKSPACE: LEFT MENU CANVAS + RIGHT LAVENDER ORDER PANEL ─── */}
      <div className="flex-1 flex gap-3 overflow-hidden">
        {/* LEFT MAIN CANVAS (Soft Lime-Mint to Cool Ice-Mist Gradient) */}
        <section className="flex-1 resto-canvas rounded-[28px] p-3.5 sm:p-5 flex flex-col overflow-hidden shadow-2xl relative">
          {/* Mobile Search Row */}
          <div className="flex md:hidden items-center gap-2 mb-3">
            <div className="flex items-center gap-2 bg-white/85 rounded-full px-3.5 py-2 flex-1 border border-black/5">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca piatto o #codice..."
                className="bg-transparent text-xs font-semibold text-[#141519] w-full focus:outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery("")}>
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowSearchKeyboard((v) => !v)}
              className="w-9 h-9 rounded-full bg-white/85 flex items-center justify-center text-[#141519] border border-black/5"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          </div>

          {/* Virtual QWERTY Search Keyboard (Touch) */}
          {showSearchKeyboard && (
            <div className="mb-3 bg-white/95 backdrop-blur rounded-2xl p-3 border border-black/10 shadow-md shrink-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold text-slate-500">
                  Tastiera Ricerca: <strong className="text-[#141519]">{searchQuery || "—"}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSearchKeyboard(false)}
                  className="px-3 py-1 rounded-full bg-[#141519] text-white text-xs font-bold"
                >
                  Chiudi
                </button>
              </div>
              <div className="space-y-1.5">
                {QWERTY_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="flex justify-center gap-1.5">
                    {rIdx === 2 && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="px-3 h-10 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold"
                      >
                        Svuota
                      </button>
                    )}
                    {row.map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => setSearchQuery((q) => q + letter.toLowerCase())}
                        className="w-9 sm:w-11 h-10 rounded-xl bg-slate-100 hover:bg-[#C8C3FF] text-[#141519] font-extrabold text-sm active:scale-95 transition"
                      >
                        {letter}
                      </button>
                    ))}
                    {rIdx === 2 && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery((q) => q.slice(0, -1))}
                        className="px-3 h-10 rounded-xl bg-slate-200 text-[#141519] flex items-center justify-center"
                      >
                        <Delete className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSearchQuery((q) => q + " ")}
                    className="px-12 h-10 rounded-xl bg-slate-100 hover:bg-[#C8C3FF] text-xs font-extrabold text-[#141519]"
                  >
                    SPAZIO
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSearchKeyboard(false)}
                    className="px-6 h-10 rounded-xl bg-[#141519] text-white text-xs font-extrabold"
                  >
                    Fatto ✓
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── TOP STRIP: "Linea Ordini" (Suspended Orders & Best Sellers) ── */}
          {showOrderLine && (suspendedOrders.length > 0 || bestSellers.length > 0) && (
            <div className="mb-3.5 pb-3.5 border-b border-black/[0.06] shrink-0">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  <span className="text-sm font-black text-[#141519] tracking-tight mr-1">
                    Linea Ordini
                  </span>
                  <div className="inline-flex items-center bg-white/65 rounded-full p-1 border border-black/[0.04]">
                    <button
                      type="button"
                      onClick={() => setOrderLineTab("SOSPESI")}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold transition ${
                        orderLineTab === "SOSPESI"
                          ? "bg-[#C8C3FF] text-[#141519] shadow-sm"
                          : "text-slate-600 hover:text-[#141519]"
                      }`}
                    >
                      <span>Tavoli Sospesi</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-white text-[#141519] text-[10px] font-black">
                        {suspendedOrders.length}
                      </span>
                    </button>
                    {bestSellers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setOrderLineTab("TOP")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 transition ${
                          orderLineTab === "TOP"
                            ? "bg-[#C8C3FF] text-[#141519] shadow-sm"
                            : "text-slate-600 hover:text-[#141519]"
                        }`}
                      >
                        <span>Più Venduti ★</span>
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOrderLine(false)}
                  className="px-3 py-1 rounded-full bg-white/75 hover:bg-white text-slate-600 text-[11px] font-bold border border-black/5 shrink-0"
                >
                  Nascondi
                </button>
              </div>

              {/* Horizontal Cards Strip */}
              <div className="flex gap-2.5 overflow-x-auto touch-scroll-x no-scrollbar pb-0.5">
                {orderLineTab === "SOSPESI" ? (
                  suspendedOrders.length === 0 ? (
                    <div className="bg-white/70 rounded-2xl px-4 py-2.5 text-xs font-semibold text-slate-600 flex items-center gap-2 border border-black/5">
                      <PauseCircle className="w-4 h-4 text-indigo-500" />
                      <span>
                        Nessun tavolo sospeso su questa cassa. Usa <strong>Sospendi</strong> nel pannello ordine per parcheggiare un conto.
                      </span>
                    </div>
                  ) : (
                    suspendedOrders.map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => loadSuspended(ord)}
                        className="min-w-[210px] max-w-[240px] bg-white hover:bg-[#FAF9FF] rounded-[20px] p-3 text-left border border-black/[0.05] shadow-sm hover:shadow-md active:scale-[0.98] transition shrink-0 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="font-extrabold text-xs text-[#141519] truncate">
                            {ord.customerName || "Tavolo"}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 font-bold">
                            #{ord.orderNumber}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                          <span>{ord.items?.length || 0} articoli</span>
                          <span className="font-extrabold text-[#141519]">
                            €{Number(ord.totalAmount || 0).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 pt-0.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#E4EEF3] text-[#1D3647] text-[10px] font-extrabold">
                            {stationName}
                          </span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#CCF35A] text-[#1A2404] text-[10px] font-extrabold">
                            <Play className="w-2.5 h-2.5 fill-current" />
                            Riprendi
                          </span>
                        </div>
                      </button>
                    ))
                  )
                ) : (
                  bestSellers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleProductAdd(p)}
                      className="min-w-[195px] bg-white hover:bg-[#FAF9FF] rounded-[20px] p-3 text-left border border-black/[0.05] shadow-sm active:scale-95 transition shrink-0 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold text-indigo-600 uppercase">
                          ★ Top Richiesto
                        </div>
                        <div className="font-extrabold text-xs text-[#141519] truncate mt-0.5">
                          {p.name}
                        </div>
                        <div className="text-xs font-black text-slate-600 mt-0.5">
                          €{Number(p.price).toFixed(2)}
                        </div>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-[#D8D4FF] text-[#141519] flex items-center justify-center shrink-0">
                        <Plus className="w-4 h-4" />
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ── EXPLORE MENU CATEGORY BAR (Resto Frosted Pill Track) ───────── */}
          <div className="flex items-center justify-between gap-2 mb-3.5 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto touch-scroll-x no-scrollbar flex-1">
              <span className="text-sm font-black text-[#141519] tracking-tight mr-1 hidden sm:inline shrink-0">
                Menu
              </span>

              <div className="inline-flex items-center gap-1 bg-white/70 backdrop-blur-sm rounded-full p-1 border border-black/[0.04]">
                <button
                  type="button"
                  onClick={() => setActiveCategory(null)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                    activeCategory === null
                      ? "bg-[#C8C3FF] text-[#141519] shadow-sm"
                      : "text-slate-600 hover:text-[#141519]"
                  }`}
                >
                  <span>Tutti</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-white text-[#141519] text-[10px] font-black">
                    {products.length}
                  </span>
                </button>

                {activeCategoriesWithCounts.map((cat) => {
                  const active = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(active ? null : cat.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                        active
                          ? "bg-[#C8C3FF] text-[#141519] shadow-sm"
                          : "text-slate-600 hover:text-[#141519]"
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                          active ? "bg-white text-[#141519]" : "bg-black/[0.06] text-slate-600"
                        }`}
                      >
                        {cat.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!showOrderLine && (
                <button
                  type="button"
                  onClick={() => setShowOrderLine(true)}
                  className="px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-xs font-bold text-slate-700 border border-black/5"
                >
                  Sospesi ({suspendedOrders.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setDenseGrid((v) => !v)}
                className={`w-9 h-9 rounded-full flex items-center justify-center border border-black/5 transition ${
                  denseGrid ? "bg-[#141519] text-white" : "bg-white/80 text-slate-700 hover:bg-white"
                }`}
                title="Cambia densità griglia prodotti"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── PRODUCT CARDS GRID (Resto White Cards + Inline Touch Stepper) ── */}
          <div className="flex-1 overflow-y-auto touch-scroll pr-0.5 pb-20 lg:pb-2">
            {filteredProducts.length === 0 ? (
              <div className="bg-white/75 rounded-3xl p-12 text-center my-6 border border-black/5">
                <p className="text-lg font-extrabold text-[#141519]">
                  Nessun piatto trovato
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Prova a cancellare il filtro di ricerca o cambiare categoria.
                </p>
                {(searchQuery || activeCategory) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveCategory(null);
                    }}
                    className="mt-4 px-5 py-2.5 rounded-full bg-[#141519] text-white text-xs font-bold"
                  >
                    Mostra tutto il menu
                  </button>
                )}
              </div>
            ) : (
              <div
                className={`grid gap-3 ${
                  denseGrid
                    ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"
                    : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
                }`}
              >
                {filteredProducts.map((product) => {
                  const disabled = isProductDisabled(product);
                  const qtyInCart = qtyByProductId.get(product.id) || 0;
                  const catName =
                    categories.find((c) => c.id === product.categoryId)?.name ||
                    product.category?.name ||
                    "Menu";
                  const { Icon: CatIcon, bg: catTone } = getCategoryVisual(catName);
                  const stockBadge = getStockBadge(product.stock);
                  const codeNum = product.code ?? product.cod;

                  return (
                    <div
                      key={product.id}
                      onClick={() => handleProductAdd(product)}
                      role="button"
                      tabIndex={disabled ? -1 : 0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleProductAdd(product);
                        }
                      }}
                      className={`group relative bg-white rounded-[22px] p-3.5 border transition-all flex items-center gap-3.5 shadow-sm ${
                        disabled
                          ? "opacity-55 cursor-not-allowed border-black/[0.04]"
                          : qtyInCart > 0
                          ? "border-[#9F97FF] ring-2 ring-[#C8C3FF]/50 shadow-md cursor-pointer"
                          : "border-black/[0.04] hover:border-[#C8C3FF] hover:shadow-md active:scale-[0.985] cursor-pointer"
                      }`}
                    >
                      {/* Left Visual Plate Tile + Code + 3-Level Stock Dot */}
                      <div className="relative w-16 h-16 sm:w-[68px] sm:h-[68px] rounded-2xl shrink-0 flex items-center justify-center overflow-hidden bg-slate-100">
                        {product.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className={`w-full h-full flex items-center justify-center ${catTone}`}>
                            <CatIcon className="w-7 h-7" />
                          </div>
                        )}

                        {codeNum !== undefined && codeNum !== null && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-[#141519]/85 text-white font-mono font-black text-[10px] leading-none">
                            #{codeNum}
                          </span>
                        )}

                        <span
                          className={`absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full ring-2 ${stockBadge.dot}`}
                          title={
                            product.stock !== undefined && product.stock !== null
                              ? `Disponibilità: ${product.stock}`
                              : "Disponibile"
                          }
                        />
                      </div>

                      {/* Right Info + Resto Touch Stepper */}
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-slate-400 truncate">
                              {catName}
                              {stockBadge.label ? ` · ${stockBadge.label}` : ""}
                            </span>
                            <span className="font-black text-sm text-[#141519] shrink-0">
                              €{Number(product.price).toFixed(2)}
                            </span>
                          </div>
                          <h3 className="font-extrabold text-[14px] sm:text-[15px] text-[#141519] leading-snug line-clamp-2 mt-0.5">
                            {product.name}
                          </h3>
                        </div>

                        {/* Bottom Stepper Row (Exact Resto Card Interaction!) */}
                        <div className="flex items-center justify-between gap-2">
                          {disabled ? (
                            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[11px] font-extrabold uppercase">
                              {!product.available ? "Non disp." : "Esaurito"}
                            </span>
                          ) : qtyInCart > 0 ? (
                            <>
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => handleProductDecrementFromCard(product, e)}
                                  className="w-8 h-8 rounded-full bg-[#141519] text-white flex items-center justify-center active:scale-90 transition"
                                  aria-label="Riduci quantità"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="font-black text-sm text-[#141519] min-w-[18px] text-center">
                                  {qtyInCart}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleProductAdd(product);
                                  }}
                                  className="w-8 h-8 rounded-full bg-[#141519] text-white flex items-center justify-center active:scale-90 transition"
                                  aria-label="Aumenta quantità"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => handleProductClearFromCard(product, e)}
                                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center transition"
                                title="Rimuovi dal carrello"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <div className="inline-flex items-center gap-2 text-slate-300">
                                <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                                  <Minus className="w-3 h-3" />
                                </span>
                                <span className="text-xs font-bold text-slate-400">
                                  {product.variants?.length > 0 ? "Varianti" : "0"}
                                </span>
                              </div>

                              <span className="w-9 h-9 rounded-full bg-[#DCD8FF] group-hover:bg-[#C8C3FF] text-[#141519] flex items-center justify-center transition shadow-sm">
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile / Small-Tablet Floating Cart Bar (< lg) */}
          <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40">
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="w-full h-14 rounded-full bg-[#141519] text-white px-5 shadow-2xl border border-white/15 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#C8C3FF] text-[#141519] font-black text-xs">
                  {totalPieces}
                </span>
                <span className="font-extrabold text-sm">Dettagli Ordine</span>
              </div>
              <span className="font-black text-base text-[#CCF35A]">
                €{initialTotal.toFixed(2)} →
              </span>
            </button>
          </div>
        </section>

        {/* ── RIGHT SIDEBAR: "Dettagli Ordine" (Signature Soft Lavender Panel) ─ */}
        <aside
          className={`${
            mobileCartOpen
              ? "fixed inset-2 z-50 flex"
              : "hidden lg:flex lg:w-[360px] xl:w-[390px]"
          } resto-order-panel rounded-[28px] p-4 flex-col justify-between shrink-0 shadow-2xl overflow-hidden`}
        >
          {/* Top Order Details Header */}
          <div className="shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                {mobileCartOpen && (
                  <button
                    type="button"
                    onClick={() => setMobileCartOpen(false)}
                    className="w-8 h-8 rounded-full bg-white/70 flex items-center justify-center text-[#141519]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <h2 className="text-lg font-black text-[#141519] tracking-tight">
                  Dettagli Ordine
                </h2>
              </div>

              {cart.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    cart.clearCart();
                    setFreeItems(new Set());
                  }}
                  className="text-xs font-extrabold text-[#141519]/70 hover:text-rose-700 underline transition"
                >
                  Svuota
                </button>
              )}
            </div>

            {/* Mode Pills (Al Tavolo / Asporto / Banco — Like Resto Dine In / Take Away / Delivery) */}
            <div className="grid grid-cols-3 gap-1 bg-white/45 p-1 rounded-full mb-2.5">
              {(
                [
                  { id: "TAVOLO", label: "Al Tavolo" },
                  { id: "ASPORTO", label: "Asporto" },
                  { id: "BANCO", label: "Banco" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setOrderMode(m.id)}
                  className={`py-1.5 rounded-full text-xs font-extrabold transition ${
                    orderMode === m.id
                      ? "bg-[#141519] text-white shadow-sm"
                      : "text-[#141519]/75 hover:text-[#141519]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Customer / Table Name Input */}
            <div className="relative mb-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={
                  orderMode === "TAVOLO"
                    ? "Nome Cliente o N° Tavolo..."
                    : "Nome Cliente (opzionale)..."
                }
                className="w-full h-10 px-4 pr-9 rounded-2xl bg-white/75 focus:bg-white text-xs font-bold text-[#141519] placeholder:text-[#141519]/45 border border-white/60 focus:outline-none transition"
              />
              {customerName && (
                <button
                  type="button"
                  onClick={() => setCustomerName("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between px-1 pb-2 border-b border-[#141519]/10 text-xs font-extrabold text-[#141519]/75">
              <span>{stationName}</span>
              <span>
                {totalPieces} {totalPieces === 1 ? "Articolo" : "Articoli"}
              </span>
            </div>
          </div>

          {/* Cart Items Scroll Area */}
          <div className="flex-1 overflow-y-auto touch-scroll py-2.5 space-y-2.5 pr-0.5">
            {cart.items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 py-10 text-[#141519]/55">
                <div className="w-14 h-14 rounded-3xl bg-white/55 flex items-center justify-center mb-3">
                  <ShoppingBag className="w-6 h-6 text-[#141519]/60" />
                </div>
                <p className="font-extrabold text-sm text-[#141519]/80">
                  Carrello vuoto
                </p>
                <p className="text-xs mt-1">
                  Tocca i piatti dal menu o carica un codice ordine QR.
                </p>
              </div>
            ) : (
              cart.items.map((item) => {
                const parsed = resolveItemNoteAndVariant(item);
                const unitPrice = item.product.price + (item.variant?.priceDelta || 0);
                const lineTotal = roundCurrency(unitPrice * item.quantity);

                return (
                  <div
                    key={item.id}
                    className="relative bg-white rounded-[20px] p-3.5 shadow-sm border border-black/[0.04]"
                  >
                    {/* Top-right remove button */}
                    <button
                      type="button"
                      onClick={() => cart.removeItem(item.id)}
                      className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center transition"
                      aria-label="Rimuovi articolo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>

                    <div className="pr-7">
                      <div className="flex items-center gap-1.5">
                        {(item.product.code ?? item.product.cod) && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            #{item.product.code ?? item.product.cod}
                          </span>
                        )}
                        <h4 className="font-extrabold text-xs sm:text-[13.5px] text-[#141519] leading-snug">
                          {item.product.name}
                        </h4>
                      </div>

                      {parsed.variantName && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#EAE7FF] text-[#281E78] text-[11px] font-bold">
                          {parsed.variantName}
                        </span>
                      )}
                    </div>

                    {/* Note chip */}
                    <div className="mt-1.5">
                      <button
                        type="button"
                        onClick={() => openNoteModal(item)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                          parsed.note
                            ? "bg-amber-100 text-amber-900"
                            : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                        }`}
                      >
                        <StickyNote className="w-3 h-3" />
                        <span className="truncate max-w-[210px]">
                          {parsed.note ? parsed.note : "+ Nota cucina"}
                        </span>
                      </button>
                    </div>

                    {/* Stepper + Ice-Blue Price Pill (Exact Resto Order Item Row!) */}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity <= 1
                              ? cart.removeItem(item.id)
                              : cart.updateQuantity(item.id, item.quantity - 1)
                          }
                          className="w-7 h-7 rounded-full bg-[#141519] text-white flex items-center justify-center active:scale-90 transition"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-black text-sm text-[#141519] min-w-[16px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => cart.updateQuantity(item.id, item.quantity + 1)}
                          className="w-7 h-7 rounded-full bg-[#141519] text-white flex items-center justify-center active:scale-90 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="px-3.5 py-1 rounded-full bg-[#E3EEF3] text-[#141519] font-black text-xs sm:text-sm">
                        €{lineTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Sticky Order Actions (Resto Action Pills + Total + Dark Place Order CTA) */}
          <div className="pt-2.5 border-t border-[#141519]/10 shrink-0 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={cart.items.length === 0}
                onClick={saveSuspended}
                className="h-9 rounded-full border border-[#141519]/30 bg-white/40 hover:bg-white/75 text-[#141519] text-xs font-extrabold flex items-center justify-center gap-1.5 transition disabled:opacity-40"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Sospendi</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setOrderCodeError(null);
                  setShowOrderCodeModal(true);
                  setTimeout(() => orderCodeInputRef.current?.focus(), 80);
                }}
                className="h-9 rounded-full border border-[#141519]/30 bg-white/40 hover:bg-white/75 text-[#141519] text-xs font-extrabold flex items-center justify-center gap-1.5 transition"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>+ Codice QR</span>
              </button>
            </div>

            <div className="bg-white rounded-full px-5 py-3 flex items-center justify-between shadow-sm">
              <span className="text-xs font-extrabold text-slate-500">Totale Pagamento</span>
              <span className="text-lg font-black text-[#141519]">
                €{initialTotal.toFixed(2)}
              </span>
            </div>

            <button
              type="button"
              disabled={cart.items.length === 0}
              onClick={() => setShowCheckout(true)}
              className="w-full h-13 py-3.5 rounded-full bg-[#141519] hover:bg-[#232630] active:scale-[0.98] text-white font-black text-sm tracking-tight shadow-lg transition disabled:opacity-40 flex items-center justify-center gap-2"
            >
              <span>Vai al Pagamento</span>
              <span className="px-2 py-0.5 rounded-full bg-[#CCF35A] text-[#141519] text-xs font-black">
                →
              </span>
            </button>
          </div>
        </aside>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 1: VARIANT PICKER
         ══════════════════════════════════════════════════════════════════════ */}
      {selectedProductForVariant && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProductForVariant(null)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-md w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="text-xs font-extrabold uppercase text-indigo-600">
                  Scegli Variante
                </span>
                <h3 className="text-xl font-black text-[#141519]">
                  {selectedProductForVariant.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProductForVariant(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {selectedProductForVariant.variants?.map((v) => {
                const finalP = roundCurrency(
                  selectedProductForVariant.price + (v.priceDelta || 0),
                );
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => handleVariantSelect(v)}
                    className="w-full p-4 rounded-2xl bg-[#F6F5FF] hover:bg-[#C8C3FF] text-[#141519] flex items-center justify-between font-extrabold text-base transition active:scale-[0.98]"
                  >
                    <span>{v.name}</span>
                    <span className="px-3 py-1 rounded-full bg-white font-black text-sm">
                      €{finalP.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 2: ITEM KITCHEN NOTE + PRESETS + TOUCH QWERTY KEYBOARD
         ══════════════════════════════════════════════════════════════════════ */}
      {noteModalItem && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setNoteModalItem(null)}
        >
          <div
            className="bg-white rounded-[28px] p-5 sm:p-6 max-w-2xl w-full shadow-2xl max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <span className="text-xs font-extrabold uppercase text-indigo-600">
                  Nota Cucina / Bar
                </span>
                <h3 className="text-lg font-black text-[#141519]">
                  {noteModalItem.product.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalItem(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Note Input */}
            <div className="relative mb-3">
              <input
                type="text"
                value={customNoteText}
                onChange={(e) => setCustomNoteText(e.target.value)}
                placeholder="Es. Senza cipolla, ben cotto..."
                className="w-full h-12 px-4 pr-10 rounded-2xl bg-slate-100 font-bold text-sm text-[#141519] focus:outline-none focus:ring-2 focus:ring-[#C8C3FF]"
              />
              {customNoteText && (
                <button
                  type="button"
                  onClick={() => setCustomNoteText("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Note Presets (Category + Sagra Presets) */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {Array.from(
                new Set([
                  ...getCategoryNotes(noteModalItem.product.categoryId),
                  ...SAGRA_NOTE_PRESETS,
                ]),
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setCustomNoteText((prev) => (prev ? `${prev}, ${preset}` : preset))
                  }
                  className="px-3 py-1.5 rounded-full bg-[#EEF6CF] hover:bg-[#CCF35A] text-[#1D2804] text-xs font-extrabold transition active:scale-95"
                >
                  + {preset}
                </button>
              ))}
            </div>

            {/* Integrated Touch QWERTY Keyboard */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/70 space-y-1.5 mb-4">
              {QWERTY_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex justify-center gap-1">
                  {row.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setCustomNoteText((t) => t + ch.toLowerCase())}
                      className="w-8 sm:w-11 h-10 rounded-xl bg-white hover:bg-[#C8C3FF] border border-slate-200 font-extrabold text-xs sm:text-sm text-[#141519] active:scale-95"
                    >
                      {ch}
                    </button>
                  ))}
                  {rIdx === 2 && (
                    <button
                      type="button"
                      onClick={() => setCustomNoteText((t) => t.slice(0, -1))}
                      className="px-3 h-10 rounded-xl bg-slate-200 text-[#141519] flex items-center justify-center"
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
              <div className="flex justify-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setCustomNoteText((t) => t + ", ")}
                  className="px-4 h-10 rounded-xl bg-white border border-slate-200 font-extrabold text-xs"
                >
                  ,
                </button>
                <button
                  type="button"
                  onClick={() => setCustomNoteText((t) => t + " ")}
                  className="px-12 h-10 rounded-xl bg-white border border-slate-200 font-extrabold text-xs"
                >
                  SPAZIO
                </button>
                <button
                  type="button"
                  onClick={() => setCustomNoteText("")}
                  className="px-4 h-10 rounded-xl bg-rose-100 text-rose-800 font-extrabold text-xs"
                >
                  Svuota
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNoteModalItem(null)}
                className="px-5 py-3 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={saveItemNote}
                className="px-6 py-3 rounded-full bg-[#141519] text-white font-extrabold text-xs inline-flex items-center gap-1.5"
              >
                <Check className="w-4 h-4 text-[#CCF35A]" />
                Salva Nota
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 3: PRO LOCO WEBSITE / QR BASE36 ORDER CODE (PL-...)
         ══════════════════════════════════════════════════════════════════════ */}
      {showOrderCodeModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowOrderCodeModal(false)}
        >
          <div
            className="bg-white rounded-[28px] p-5 sm:p-6 max-w-xl w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#C8C3FF] text-[#141519] flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#141519]">
                    Carica Codice Ordine Sito / QR
                  </h3>
                  <p className="text-xs text-slate-500">
                    Scansiona con pistola 2D oppure digita il codice (es. PL-75T)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowOrderCodeModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-indigo-50 border border-indigo-200">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                <Camera className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  {scannerCountdown > 0
                    ? `Fotocamera QR aperta sul tablet per ${stationName} (${scannerCountdown}s)`
                    : "Attiva la fotocamera QR direttamente sullo schermo cliente:"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={reserveSharedScanner}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition ${
                    scannerCountdown > 0
                      ? "bg-rose-600 hover:bg-rose-700 text-white"
                      : "bg-indigo-600 hover:bg-indigo-700 text-white"
                  }`}
                >
                  {scannerCountdown > 0 ? `Chiudi Cam (${scannerCountdown}s)` : "Attiva Cam sul Tablet"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowOrderCodeModal(false);
                    setDevicesTab("unified-split");
                    openDevicesModal();
                  }}
                  className="px-2.5 py-1.5 rounded-full bg-white border border-indigo-200 text-indigo-800 text-[11px] font-extrabold"
                >
                  Collega Tablet
                </button>
              </div>
            </div>

            <input
              ref={orderCodeInputRef}
              type="text"
              value={orderCodeInput}
              onChange={(e) => {
                setOrderCodeInput(e.target.value.toUpperCase());
                setOrderCodeError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleLoadOrderCode();
              }}
              placeholder="PL-..."
              className="w-full h-14 px-4 rounded-2xl bg-slate-100 font-mono font-black text-2xl text-center tracking-wider text-[#141519] focus:outline-none focus:ring-2 focus:ring-[#C8C3FF] mb-3"
            />

            {orderCodeError && (
              <div className="mb-3 px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {orderCodeError}
              </div>
            )}

            {/* Touch Alphanumeric Keypad */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/70 space-y-1.5 mb-4">
              <div className="grid grid-cols-10 gap-1">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setOrderCodeInput((v) => v + n)}
                    className="h-10 rounded-xl bg-white hover:bg-[#C8C3FF] border border-slate-200 font-mono font-black text-sm text-[#141519]"
                  >
                    {n}
                  </button>
                ))}
              </div>
              {QWERTY_ROWS.map((row, idx) => (
                <div key={idx} className="flex justify-center gap-1">
                  {idx === 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOrderCodeInput((v) =>
                          v.toUpperCase().startsWith("PL-") ? v : `PL-${v}`,
                        )
                      }
                      className="px-2.5 h-10 rounded-xl bg-[#C8C3FF] text-[#141519] font-mono font-black text-xs"
                    >
                      PL-
                    </button>
                  )}
                  {row.map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setOrderCodeInput((v) => v + ch)}
                      className="w-9 sm:w-11 h-10 rounded-xl bg-white hover:bg-[#C8C3FF] border border-slate-200 font-mono font-black text-sm text-[#141519]"
                    >
                      {ch}
                    </button>
                  ))}
                  {idx === 2 && (
                    <button
                      type="button"
                      onClick={() => setOrderCodeInput((v) => v.slice(0, -1))}
                      className="px-3 h-10 rounded-xl bg-slate-200 text-[#141519] flex items-center justify-center"
                    >
                      <Delete className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setOrderCodeInput("")}
                className="px-4 py-3 rounded-full bg-rose-100 text-rose-800 font-extrabold text-xs"
              >
                Svuota
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowOrderCodeModal(false)}
                  className="px-5 py-3 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleLoadOrderCode}
                  className="px-6 py-3 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
                >
                  CARICA NEL CARRELLO →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 5: UNIFIED 2-IN-1 CUSTOMER DISPLAY + ON-DEMAND QR CAMERA
         ══════════════════════════════════════════════════════════════════════ */}
      {showDevicesModal && (() => {
        const httpsOrigin = serverNetInfo.httpsActive
          ? `https://${serverNetInfo.ip}:${serverNetInfo.httpsPort}`
          : `http://${serverNetInfo.ip}:${serverNetInfo.port}`;
        const httpOrigin = `http://${serverNetInfo.ip}:${serverNetInfo.port}`;

        const unifiedSplitUrl = `${httpsOrigin}/display?mode=split`;
        const unifiedSingleUrl = `${httpsOrigin}/display?station=${encodeURIComponent(stationId || "")}`;
        const legacyHttpUrl =
          legacyMode === "split"
            ? `${httpOrigin}/display?mode=split`
            : `${httpOrigin}/display?station=${encodeURIComponent(stationId || "")}`;

        const activeUrl =
          devicesTab === "unified-split"
            ? unifiedSplitUrl
            : devicesTab === "unified-single"
            ? unifiedSingleUrl
            : legacyHttpUrl;

        const qrSvgUrl = `${getApiBase()}/api/qr-svg?text=${encodeURIComponent(activeUrl)}`;

        const copyUrl = async (url: string) => {
          try {
            await navigator.clipboard.writeText(url);
            showToast("Indirizzo copiato negli appunti ✓", "success");
          } catch {
            showToast(url, "info");
          }
        };

        return (
          <div
            className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
            onClick={() => setShowDevicesModal(false)}
          >
            <div
              className="bg-white rounded-[28px] p-5 sm:p-6 max-w-2xl w-full shadow-2xl max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#141519] text-[#CCF35A] flex items-center justify-center">
                    <Monitor className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-[#141519]">
                      Schermo Cliente &amp; Fotocamera QR (App Unica)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Una sola schermata sul tablet · Postazione attuale:{" "}
                      <strong className="text-slate-800">{stationName}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDevicesModal(false)}
                  className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Tabs */}
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl mb-4">
                <button
                  type="button"
                  onClick={() => setDevicesTab("unified-split")}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition ${
                    devicesTab === "unified-split"
                      ? "bg-[#141519] text-[#CCF35A] shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  2-in-1 · 2 Casse (iPad)
                </button>
                <button
                  type="button"
                  onClick={() => setDevicesTab("unified-single")}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition ${
                    devicesTab === "unified-single"
                      ? "bg-[#141519] text-[#CCF35A] shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  2-in-1 · 1 Cassa (iPad)
                </button>
                <button
                  type="button"
                  onClick={() => setDevicesTab("legacy-http")}
                  className={`py-2.5 px-3 rounded-xl text-xs font-extrabold transition ${
                    devicesTab === "legacy-http"
                      ? "bg-[#141519] text-[#CCF35A] shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Solo Display (Mediacom)
                </button>
              </div>

              {/* Content Card */}
              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-center bg-slate-50 border border-slate-200 rounded-2xl p-4">
                <div className="flex flex-col items-center justify-center bg-white rounded-2xl p-3 border border-slate-200 shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrSvgUrl}
                    alt="QR collegamento dispositivo"
                    className="w-40 h-40 object-contain"
                  />
                  <span className="text-[11px] font-bold text-slate-500 mt-1.5 text-center">
                    Inquadra con il tablet
                  </span>
                </div>

                <div className="space-y-3 min-w-0">
                  {devicesTab === "unified-split" && (
                    <>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[11px] font-black">
                        APP UNICA 2-IN-1 · DISPLAY 50/50 + FOTOCAMERA QR
                      </span>
                      <h4 className="text-base font-black text-[#141519]">
                        Display 2 Casse + Fotocamera QR al volo
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Normalmente mostra <strong>Cassa 1 | Cassa 2</strong> affiancate. Quando
                        premi <strong>Cam QR</strong> qui in alto (o <strong>Leggi QR</strong> sul
                        tablet), la stessa schermata commuta sulla fotocamera, legge il codice{" "}
                        <code>PL-...</code> e torna subito al riepilogo aggiornato. Alla prima
                        apertura su Safari accetta il certificato HTTPS locale.
                      </p>
                    </>
                  )}

                  {devicesTab === "unified-single" && (
                    <>
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">
                        APP UNICA 2-IN-1 · DISPLAY + FOTOCAMERA QR
                      </span>
                      <h4 className="text-base font-black text-[#141519]">
                        Display Singolo + Fotocamera QR ({stationName})
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Dedicato solo a <strong>{stationName}</strong>: mostra piatti, totale e
                        resto; quando premi <strong>Cam QR</strong> in cassa apre la fotocamera
                        nella stessa pagina e richiude subito dopo la lettura.
                      </p>
                    </>
                  )}

                  {devicesTab === "legacy-http" && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLegacyMode("split")}
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                            legacyMode === "split"
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-white text-slate-700 border-slate-300"
                          }`}
                        >
                          2 Casse (50/50)
                        </button>
                        <button
                          type="button"
                          onClick={() => setLegacyMode("single")}
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                            legacyMode === "single"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-slate-700 border-slate-300"
                          }`}
                        >
                          1 Cassa ({stationName})
                        </button>
                      </div>
                      <h4 className="text-base font-black text-[#141519]">
                        Versione HTTP Leggera (Mediacom Android 4.2 / iPad mini 2)
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Usa HTTP semplice senza certificato TLS, ideale per riciclare tablet molto
                        vecchi come solo schermo cliente da bancone.
                      </p>
                    </>
                  )}

                  <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-800 break-all select-all">
                    {activeUrl}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyUrl(activeUrl)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-slate-200 hover:bg-slate-300 text-[#141519] text-xs font-extrabold transition"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copia URL</span>
                    </button>
                    <a
                      href={activeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#141519] text-[#CCF35A] text-xs font-extrabold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Apri Anteprima</span>
                    </a>
                    {devicesTab !== "legacy-http" && (
                      <button
                        type="button"
                        onClick={reserveSharedScanner}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold transition ${
                          scannerCountdown > 0
                            ? "bg-rose-600 hover:bg-rose-700 text-white"
                            : "bg-indigo-600 hover:bg-indigo-700 text-white"
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>
                          {scannerCountdown > 0
                            ? `Chiudi Cam (${scannerCountdown}s)`
                            : `Attiva Cam per ${stationName}`}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 4: SUSPEND TABLE / ORDER NAME PICKER
         ══════════════════════════════════════════════════════════════════════ */}
      {suspendNameModal && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSuspendNameModal(false)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-lg w-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-xs font-extrabold uppercase text-indigo-600">
                  Parcheggia Conto
                </span>
                <h3 className="text-xl font-black text-[#141519]">
                  Sospendi Ordine / Tavolo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSuspendNameModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              ref={suspendNameRef}
              type="text"
              value={suspendNameText}
              onChange={(e) => setSuspendNameText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") confirmSaveSuspended();
                if (e.key === "Escape") setSuspendNameModal(false);
              }}
              placeholder="Nome cliente o numero tavolo..."
              className="w-full h-12 px-4 rounded-2xl bg-slate-100 font-bold text-sm text-[#141519] focus:outline-none focus:ring-2 focus:ring-[#C8C3FF] mb-3"
            />

            <div className="grid grid-cols-4 gap-1.5 mb-5">
              {Array.from({ length: 12 }, (_, i) => `Tavolo ${i + 1}`).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSuspendNameText(t)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition ${
                    suspendNameText === t
                      ? "bg-[#C8C3FF] text-[#141519] border-indigo-300"
                      : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/70"
                  }`}
                >
                  {t.replace("Tavolo ", "Tav. ")}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSuspendNameText("Asporto")}
                className="col-span-2 py-2.5 rounded-xl bg-[#EEF6CF] hover:bg-[#CCF35A] text-[#1D2804] text-xs font-extrabold"
              >
                Asporto
              </button>
              <button
                type="button"
                onClick={() => setSuspendNameText("Bar")}
                className="col-span-2 py-2.5 rounded-xl bg-[#E4EEF3] hover:bg-sky-200 text-[#1A3344] text-xs font-extrabold"
              >
                Bar / Staff
              </button>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuspendNameModal(false)}
                className="px-5 py-3 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={confirmSaveSuspended}
                className="px-6 py-3 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
              >
                Conferma Sospeso ✓
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
