"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Product } from "@event-pos/shared-types";
import { apiFetch } from "@/lib/api";
import { useSocket, ConnectionBadge } from "@/hooks/useSocket";
import {
  ArrowLeft,
  BarChart3,
  History,
  BookOpen,
  Printer,
  Settings2,
  Plus,
  Trash2,
  Edit3,
  ChevronUp,
  ChevronDown,
  Download,
  Upload,
  RefreshCw,
  Search,
  Copy,
  Check,
  X,
  FileSpreadsheet,
  Receipt,
  AlertTriangle,
  Wifi,
  Monitor,
  FolderKanban,
  Sparkles,
  ChefHat,
  Image as ImageIcon,
  Save,
  Zap,
  RotateCcw,
} from "lucide-react";

type AdminTab = "CASSA" | "STORICO" | "CATALOGO" | "IMPOSTAZIONI" | "SETUP";

const OKTOBERFEST_2026_PRODUCTS = [
  { code: 1, name: "Fidighina / Duja", price: 6.0, categoryName: "Cucina", stock: 999 },
  { code: 2, name: "Pasta al pomodoro", price: 5.0, categoryName: "Cucina", stock: 999 },
  { code: 3, name: "Pasta salsiccia e zafferano", price: 8.0, categoryName: "Cucina", stock: 999 },
  { code: 4, name: "Bis di formaggi (toma e gorgonzola)", price: 6.0, categoryName: "Cucina", stock: 999 },
  { code: 5, name: "Stinco con patate o crauti", price: 14.0, categoryName: "Cucina", stock: 999 },
  { code: 6, name: "Wurstel di pollo e crauti", price: 5.0, categoryName: "Cucina", stock: 999 },
  { code: 7, name: "Wurstel di pollo e patatine", price: 5.0, categoryName: "Cucina", stock: 999 },
  { code: 8, name: "Polenta dorata con fonduta", price: 6.5, categoryName: "Cucina", stock: 999 },
  { code: 9, name: "Polpette di manzo con patate o crauti", price: 7.0, categoryName: "Cucina", stock: 999 },
  { code: 10, name: "Panino con formaggio", price: 4.0, categoryName: "Panini", stock: 999 },
  { code: 11, name: "Panino salamella", price: 4.0, categoryName: "Panini", stock: 999 },
  { code: 12, name: "Panino wurstel", price: 4.0, categoryName: "Panini", stock: 999 },
  { code: 13, name: "Panino wurstel + crauti", price: 4.5, categoryName: "Panini", stock: 999 },
  { code: 14, name: "Brezel", price: 2.8, categoryName: "Panini", stock: 999 },
  { code: 15, name: "Patatine fritte", price: 3.5, categoryName: "Cucina", stock: 999 },
  { code: 16, name: "Crauti", price: 3.5, categoryName: "Cucina", stock: 999 },
  { code: 17, name: "Strudel", price: 5.0, categoryName: "Dolci", stock: 999 },
  { code: 18, name: "Crostata", price: 4.0, categoryName: "Dolci", stock: 999 },
  { code: 19, name: "Profitterolles", price: 4.0, categoryName: "Dolci", stock: 999 },
  { code: 20, name: "Birra Chiara alla Spina", price: 5.0, categoryName: "Birre", stock: 999 },
  { code: 21, name: "Birra Scura alla Spina", price: 6.0, categoryName: "Birre", stock: 999 },
  { code: 22, name: "Panaché alla Spina", price: 4.0, categoryName: "Birre", stock: 999 },
  { code: 23, name: "Cocktail Alcolico", price: 5.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 24, name: "Cocktail Analcolico", price: 4.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 25, name: "Acqua 0,5L", price: 1.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 26, name: "Coca Cola", price: 3.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 27, name: "Fanta", price: 3.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 28, name: "Tè al Limone / Pesca", price: 3.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 29, name: "Caffè", price: 1.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 30, name: "Caffè Corretto", price: 1.5, categoryName: "Bar/Vini", stock: 999 },
  { code: 31, name: "Amaro", price: 3.5, categoryName: "Bar/Vini", stock: 999 },
  { code: 32, name: "Rosso Vespolina Quarna (Bottiglia)", price: 15.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 33, name: "Rosso Ghemme Mazzoni (Bottiglia)", price: 25.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 34, name: "Rosso Nebbiolo Mazzoni (Bottiglia)", price: 15.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 35, name: "Bianco Iris Mazzoni (Bottiglia)", price: 15.0, categoryName: "Bar/Vini", stock: 999 },
  { code: 36, name: "Prosecco (Bottiglia)", price: 10.0, categoryName: "Bar/Vini", stock: 999 },
];

export default function AdminDashboard() {
  const [eventId, setEventId] = useState<string | null>(null);
  const [eventName, setEventName] = useState<string>("Evento");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState<"MANUAL" | "TEXT" | "CSV">("MANUAL");
  const [activeTab, setActiveTab] = useState<AdminTab>("CASSA");
  const [sessionData, setSessionData] = useState<any>(null);
  const [reportStationId, setReportStationId] = useState<string>("");
  const [allStations, setAllStations] = useState<any[]>([]);
  const [historyDate, setHistoryDate] = useState(new Date().toISOString().split("T")[0]);
  const [historyOrders, setHistoryOrders] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const [newProduct, setNewProduct] = useState({
    code: "" as string | number,
    categoryId: "",
    name: "",
    price: 0,
    stock: 999,
    variants: [] as any[],
    isCombo: false,
    comboItems: [] as any[],
  });
  const [bulkText, setBulkText] = useState("");
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryNotes, setNewCategoryNotes] = useState("");

  // Rapid Import / Export & Catalog search
  const [showRapidModal, setShowRapidModal] = useState(false);
  const [rapidModalTab, setRapidModalTab] = useState<"IMPORT" | "EXPORT">("IMPORT");
  const [rapidImportText, setRapidImportText] = useState("");
  const [rapidImportMode, setRapidImportMode] = useState<"REPLACE" | "APPEND">("REPLACE");
  const [rapidExportFormat, setRapidExportFormat] = useState<"TEXT" | "CSV" | "JSON">("TEXT");
  const [catalogSearch, setCatalogSearch] = useState("");

  // Setup & Print Agent state
  const [stations, setStations] = useState<any[]>([]);
  const [newStationName, setNewStationName] = useState("");
  const [showPrinterModal, setShowPrinterModal] = useState<string | null>(null);
  const [serverIPs, setServerIPs] = useState<string[]>([]);
  const [copiedIp, setCopiedIp] = useState<string | null>(null);
  const [localAgentHealth, setLocalAgentHealth] = useState<any>(null);
  const [newPrinter, setNewPrinter] = useState({
    name: "POS-80",
    type: "USB",
    role: "CASHIER",
    usbVendorId: "",
    usbProductId: "",
    networkHost: "",
    networkPort: "9100",
  });

  // Combo builder state in Edit Product Modal
  const [newComboCompId, setNewComboCompId] = useState("");
  const [newComboQty, setNewComboQty] = useState(1);

  const [settings, setSettings] = useState({
    headerName: "PRO LOCO — FESTA IN PIAZZA",
    headerSubtitle: "AREA FESTE COMUNALE",
    headerAddress: "",
    headerVat: "",
    headerPhone: "",
    headerAlign: "ct",
    headerSize: "NORMAL",
    headerLogoBase64: "",
    footerLogoBase64: "",
    bodyFont: "a",
    showOriginalPrice: true,
    showChangeAndDiscount: true,
    dateFormat: "SHORT",
    prepItemSize: "NORMAL",
    prepNoteSize: "NORMAL",
    prepShowMetadata: true,
    prepVariantFormat: "BRACKETS",
    footerText: "GRAZIE E ARRIVEDERCI!",
    footerShowCount: true,
    comandaGreeting: "",
    comandaShowHeader: false,
    comandaShowPrice: true,
    comandaShowGreeting: false,
    printToDepartments: false,
  });

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = useCallback((message: string, type: "success" | "error" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast((prev) => (prev?.message === message ? null : prev)), 3200);
  }, []);

  const { status: connStatus, on } = useSocket({ eventId });

  // ── Fetch Helpers ──────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/products?eventId=${evId}&all=true`);
      setProducts(Array.isArray(data) ? data : []);
    } catch {}
  }, []);

  const fetchCategories = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/categories?eventId=${evId}`);
      const list = Array.isArray(data) ? data : [];
      setCategories(list);
      setNewProduct((prev) => ({
        ...prev,
        categoryId: prev.categoryId || list[0]?.id || "",
      }));
    } catch {}
  }, []);

  const fetchStations = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/stations?eventId=${evId}`);
      const list = Array.isArray(data) ? data : [];
      setStations(list);
      setAllStations(list);
    } catch {}
  }, []);

  const fetchSession = useCallback(
    async (evId?: string, sId?: string) => {
      const id = evId || eventId;
      if (!id) return;
      try {
        const url = sId
          ? `/sessions/current?eventId=${id}&stationId=${sId}`
          : `/sessions/current?eventId=${id}`;
        const data = await apiFetch(url);
        setSessionData(data);
      } catch {}
    },
    [eventId],
  );

  const fetchHistory = useCallback(
    async (evId?: string) => {
      const id = evId || eventId;
      if (!id) return;
      try {
        const data = await apiFetch(`/orders?eventId=${id}&date=${historyDate}`);
        setHistoryOrders(Array.isArray(data) ? data : []);
      } catch {}
    },
    [eventId, historyDate],
  );

  const fetchSettings = useCallback(async () => {
    try {
      const data = await apiFetch("/settings");
      if (data) setSettings((s) => ({ ...s, ...data }));
    } catch {}
  }, []);

  const probeLocalPrintAgent = useCallback(() => {
    fetch("http://127.0.0.1:3002/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLocalAgentHealth(d))
      .catch(() => setLocalAgentHealth(null));
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const events = await apiFetch("/events");
        if (!events?.length) return;
        const evId: string = events[0].id;
        setEventId(evId);
        setEventName(events[0].name || "Evento");

        await Promise.all([
          fetchProducts(evId),
          fetchCategories(evId),
          fetchStations(evId),
          fetchSession(evId),
          fetchSettings(),
        ]);

        try {
          const info = await apiFetch("/server-info");
          setServerIPs(info?.localIPs || []);
        } catch {}

        probeLocalPrintAgent();
      } catch (e) {
        console.error("Admin init error:", e);
      }
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const u1 = on("product-updated", () => eventId && fetchProducts(eventId));
    const u2 = on("new-product", () => eventId && fetchProducts(eventId));
    const u3 = on("product-deleted", () => eventId && fetchProducts(eventId));
    const u4 = on("bulk-products-created", () => eventId && fetchProducts(eventId));
    const u5 = on("category-updated", () => eventId && fetchCategories(eventId));
    const u6 = on("new-order", () => {
      if (eventId) {
        fetchSession(eventId, reportStationId || undefined);
        fetchHistory(eventId);
      }
    });
    const u7 = on("order-stornato", () => {
      if (eventId) {
        fetchSession(eventId, reportStationId || undefined);
        fetchHistory(eventId);
      }
    });
    const u8 = on("station-heartbeat", (data: any) => {
      setStations((prev) =>
        prev.map((s) =>
          s.id === data.stationId
            ? { ...s, status: data.status, lastSeenAt: data.lastSeenAt }
            : s,
        ),
      );
    });
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
    };
  }, [on, eventId, reportStationId, fetchProducts, fetchCategories, fetchSession, fetchHistory]);

  useEffect(() => {
    if (eventId) fetchSession(eventId, reportStationId || undefined);
  }, [reportStationId, eventId, fetchSession]);

  useEffect(() => {
    if (eventId && activeTab === "STORICO") fetchHistory(eventId);
    if (activeTab === "SETUP") probeLocalPrintAgent();
  }, [historyDate, activeTab, eventId, fetchHistory, probeLocalPrintAgent]);

  // ── Settings & Receipt Handlers ────────────────────────────────────────────
  const saveSettings = async () => {
    try {
      await apiFetch("/settings", { method: "PUT", body: JSON.stringify(settings) });
      showToast("Configurazione scontrino salvata ✓", "success");
    } catch (e: any) {
      showToast(`Errore salvataggio: ${e?.message}`, "error");
    }
  };

  const printTest = async () => {
    try {
      await apiFetch("/settings/print-test", { method: "POST", body: JSON.stringify(settings) });
      showToast("Stampa di prova ESC/POS inviata alla stampante ✓", "success");
    } catch {
      showToast("Errore invio stampa di prova", "error");
    }
  };

  const handleLogoUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "headerLogoBase64" | "footerLogoBase64",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result as string;
      setSettings((s) => ({ ...s, [field]: b64 }));
      showToast("Logo PNG caricato (premi Salva Configurazione)", "info");
    };
    reader.readAsDataURL(file);
  };

  // ── Session X / Z / CSV ────────────────────────────────────────────────────
  const printReportX = async () => {
    try {
      await apiFetch("/sessions/print-x", { method: "POST", body: JSON.stringify({ eventId }) });
      showToast("Lettura X inviata alla stampante ✓", "success");
    } catch (e: any) {
      showToast(`Errore Lettura X: ${e?.message}`, "error");
    }
  };

  const closeSessionZ = async () => {
    if (
      !window.confirm(
        "ATTENZIONE: Confermi la CHIUSURA Z definitiva della cassa?\nI contatori della sessione verranno archiviati e verrà stampato il report di chiusura Z.",
      )
    )
      return;
    try {
      await apiFetch("/sessions/close", {
        method: "POST",
        body: JSON.stringify({ eventId, initialCash: 0 }),
      });
      showToast("Sessione chiusa! Chiusura Z inviata in stampa ✓", "success");
      if (eventId) fetchSession(eventId, reportStationId || undefined);
    } catch (e: any) {
      showToast(`Errore Chiusura Z: ${e?.message}`, "error");
    }
  };

  const exportCSV = () => {
    if (!sessionData) return;
    let csv = "RESOCONTO CASSA\n\n";
    csv += `Apertura;"${new Date(sessionData.openedAt).toLocaleString("it-IT")}"\n`;
    csv += `Ordini Totali;${sessionData.orderCount}\n`;
    csv += `Incasso Lordo;${sessionData.totalGross.toFixed(2).replace(".", ",")}\n`;
    csv += `Sconti Applicati;${sessionData.totalDiscount.toFixed(2).replace(".", ",")}\n`;
    csv += `INCASSO NETTO;${sessionData.totalNet.toFixed(2).replace(".", ",")}\n`;

    if (sessionData.paymentBreakdown) {
      csv += `  - Contanti;${(sessionData.paymentBreakdown.CASH || 0).toFixed(2).replace(".", ",")}\n`;
      csv += `  - Carta;${(sessionData.paymentBreakdown.CARD || 0).toFixed(2).replace(".", ",")}\n`;
    }

    csv += "\nRIPARTIZIONE CATEGORIE\nCategoria;Incasso\n";
    Object.entries(sessionData.categoryBreakdown || {}).forEach(([cat, amount]: any) => {
      csv += `"${cat}";${Number(amount).toFixed(2).replace(".", ",")}\n`;
    });

    csv += "\nVENDITE ARTICOLI\nArticolo;Quantita;Incasso\n";
    Object.entries(sessionData.productStats || {}).forEach(([prod, stat]: any) => {
      csv += `"${prod}";${stat.qty};${Number(stat.total).toFixed(2).replace(".", ",")}\n`;
    });

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Resoconto_Cassa_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Foglio CSV (Excel) scaricato ✓", "success");
  };

  // ── History Actions ────────────────────────────────────────────────────────
  const filteredOrders = historyOrders.filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(o.orderNumber).includes(q) ||
      o.customerName?.toLowerCase().includes(q) ||
      new Date(o.createdAt).toLocaleTimeString("it-IT").includes(q) ||
      (o.items || []).some(
        (i: any) =>
          i.product?.name?.toLowerCase().includes(q) ||
          i.variantName?.toLowerCase().includes(q),
      )
    );
  });

  const ristampaTotale = async (id: string) => {
    try {
      await apiFetch(`/orders/${id}/reprint`, { method: "POST" });
      showToast("Ristampa scontrino completo inviata ✓", "success");
    } catch {
      showToast("Errore ristampa", "error");
    }
  };

  const ristampaSingolo = async (id: string, itemId: string) => {
    try {
      await apiFetch(`/orders/${id}/reprint-item/${itemId}`, { method: "POST" });
      showToast("Ristampa talloncino articolo inviata ✓", "success");
    } catch {
      showToast("Errore ristampa articolo", "error");
    }
  };

  const stornareOrdine = async (orderId: string) => {
    if (!window.confirm("Confermi lo STORNO di questo ordine? Verrà sottratto dall'incasso e stampato lo storno."))
      return;
    try {
      await apiFetch(`/orders/${orderId}/storno`, { method: "POST" });
      showToast("Ordine stornato ✓", "info");
      if (eventId) {
        fetchHistory(eventId);
        fetchSession(eventId, reportStationId || undefined);
      }
    } catch (e: any) {
      showToast(`Errore storno: ${e?.message}`, "error");
    }
  };

  // ── Product & Catalog Handlers ─────────────────────────────────────────────
  const toggleProductAvailability = async (product: Product) => {
    try {
      await apiFetch(`/products/${product.id}/availability`, {
        method: "POST",
        body: JSON.stringify({ available: !product.available }),
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, available: !p.available } : p)),
      );
      showToast(
        `${product.name}: ${!product.available ? "Disponibile ✓" : "Sospeso dal menu"}`,
        "info",
      );
    } catch {
      // Fallback via PUT /products/:id if needed
      try {
        await apiFetch(`/products/${product.id}`, {
          method: "PUT",
          body: JSON.stringify({ available: !product.available }),
        });
        if (eventId) fetchProducts(eventId);
      } catch (e: any) {
        showToast(`Errore disponibilità: ${e?.message}`, "error");
      }
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const rawCode = (editingProduct as any).code ?? (editingProduct as any).cod;
    let parsedCode: number | null = null;
    if (rawCode !== "" && rawCode !== undefined && rawCode !== null) {
      parsedCode = parseInt(String(rawCode), 10);
      if (isNaN(parsedCode) || parsedCode < 1 || parsedCode > 63) {
        showToast("Il codice deve essere compreso tra 1 e 63.", "error");
        return;
      }
      const dup = products.find(
        (p) => p.id !== editingProduct.id && (p.code === parsedCode || p.cod === parsedCode),
      );
      if (dup) {
        showToast(`Codice #${parsedCode} già usato da "${dup.name}".`, "error");
        return;
      }
    }

    try {
      await apiFetch(`/products/${editingProduct.id}`, {
        method: "PUT",
        body: JSON.stringify({
          code: parsedCode,
          name: editingProduct.name,
          categoryId: editingProduct.categoryId || categories[0]?.id,
          price: Number.isFinite(Number(editingProduct.price)) ? Number(editingProduct.price) : 0,
          stock: Number.isFinite(Number(editingProduct.stock)) ? Number(editingProduct.stock) : 0,
          available: editingProduct.available,
          variants: (editingProduct.variants || []).map((v) => ({
            ...v,
            priceDelta: Number.isFinite(Number(v.priceDelta)) ? Number(v.priceDelta) : 0,
          })),
          isCombo: Boolean(editingProduct.isCombo),
          comboItems: (editingProduct as any).comboItems || [],
        }),
      });
      setEditingProduct(null);
      showToast("Prodotto aggiornato ✓", "success");
      if (eventId) fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore salvataggio: ${e?.message}`, "error");
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm("Eliminare questo prodotto dal catalogo?")) return;
    try {
      await apiFetch(`/products/${id}`, { method: "DELETE" });
      setProducts((prev) => prev.filter((p) => p.id !== id));
      showToast("Prodotto rimosso dal catalogo", "info");
      if (eventId) fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore eliminazione: ${e?.message}`, "error");
    }
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId) return;

    const rawCode = newProduct.code;
    let parsedCode: number | null = null;
    if (rawCode !== "" && rawCode !== undefined && rawCode !== null) {
      parsedCode = parseInt(String(rawCode), 10);
      if (isNaN(parsedCode) || parsedCode < 1 || parsedCode > 63) {
        showToast("Il codice deve essere un intero tra 1 e 63.", "error");
        return;
      }
      const dup = products.find((p) => p.code === parsedCode || p.cod === parsedCode);
      if (dup) {
        showToast(`Codice #${parsedCode} già assegnato a "${dup.name}".`, "error");
        return;
      }
    }

    try {
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify({
          eventId,
          ...newProduct,
          categoryId: newProduct.categoryId || categories[0]?.id,
          price: Number.isFinite(Number(newProduct.price)) ? Number(newProduct.price) : 0,
          stock: Number.isFinite(Number(newProduct.stock)) ? Number(newProduct.stock) : 999,
          code: parsedCode,
        }),
      });
      setShowAddModal(false);
      setNewProduct({
        code: "",
        categoryId: categories[0]?.id || "",
        name: "",
        price: 0,
        stock: 999,
        variants: [],
        isCombo: false,
        comboItems: [],
      });
      showToast("Prodotto aggiunto al listino ✓", "success");
      fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore creazione: ${e?.message}`, "error");
    }
  };

  const handleLoadOktoberfestCatalog = async () => {
    if (!eventId) return;
    const ok = window.confirm(
      "Caricare il Listino Ufficiale Esempio (36 prodotti con codici 1-36)?\nIl listino attuale verrà archiviato senza perdere lo storico degli ordini.",
    );
    if (!ok) return;

    try {
      await apiFetch("/products/replace-catalog", {
        method: "POST",
        body: JSON.stringify({ eventId, products: OKTOBERFEST_2026_PRODUCTS }),
      });
      showToast("Listino 36 prodotti caricato con successo ✓", "success");
      await fetchCategories(eventId);
      await fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore caricamento listino: ${e?.message}`, "error");
    }
  };

  const parseRapidText = (text: string) => {
    const rawLines = text.split("\n");
    const validProducts: any[] = [];
    const errors: string[] = [];

    rawLines.forEach((rawLine, idx) => {
      const lineNum = idx + 1;
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("//")) return;

      try {
        let categoryName = "Cucina";
        let remaining = trimmed;

        const catMatch = remaining.match(/\[\s*([^\]]+?)\s*\]\s*$/);
        if (catMatch) {
          categoryName = catMatch[1].trim();
          remaining = remaining.substring(0, catMatch.index).trim();
        }

        let code: number | null = null;
        let name = "";
        let price = 0;
        let stock = 999;

        if (remaining.includes(";") || remaining.includes("|")) {
          const sep = remaining.includes(";") ? ";" : "|";
          const parts = remaining.split(sep).map((s) => s.trim().replace(/^["']|["']$/g, ""));
          if (/^\d+$/.test(parts[0])) {
            code = parseInt(parts[0], 10);
            name = parts[1] || `Articolo ${code}`;
            price = parseFloat(parts[2]?.replace(",", ".") || "0") || 0;
            if (parts[3]) categoryName = parts[3];
            if (parts[4]) stock = parseInt(parts[4], 10) || 999;
          } else {
            name = parts[0] || `Articolo ${lineNum}`;
            price = parseFloat(parts[1]?.replace(",", ".") || "0") || 0;
            if (parts[2]) categoryName = parts[2];
            if (parts[3]) stock = parseInt(parts[3], 10) || 999;
          }
        } else {
          const priceParenMatch = remaining.match(/\(\s*€?\s*(\d+(?:[.,]\d{1,2})?)\s*€?\s*\)\s*$/i);
          if (priceParenMatch) {
            price = parseFloat(priceParenMatch[1].replace(",", "."));
            remaining = remaining.substring(0, priceParenMatch.index).trim();
          } else {
            const priceEndMatch = remaining.match(/(?:[-–—\s]+|\s*€\s*)(\d+(?:[.,]\d{1,2})?)\s*€?\s*$/i);
            if (priceEndMatch) {
              price = parseFloat(priceEndMatch[1].replace(",", "."));
              remaining = remaining.substring(0, priceEndMatch.index).trim();
            }
          }

          const codeMatch = remaining.match(/^(\d+)[\s.:\)\-]+/);
          if (codeMatch) {
            code = parseInt(codeMatch[1], 10);
            remaining = remaining.substring(codeMatch[0].length).trim();
          }

          name = remaining.trim().replace(/^[-:–—\s]+|[-:–—\s]+$/g, "");
        }

        if (!name) throw new Error("Nome prodotto mancante");
        if (code !== null && (code < 1 || code > 63)) {
          throw new Error(`Codice ${code} non valido (1-63)`);
        }

        const cleanPrice = Math.round((price || 0) * 100) / 100;
        validProducts.push({
          cod: code,
          code,
          nome: name,
          name,
          prezzo: cleanPrice,
          price: cleanPrice,
          categoria: categoryName,
          categoryName,
          stock,
          lineNum,
        });
      } catch (err: any) {
        errors.push(`Riga ${lineNum}: "${trimmed}" -> ${err.message}`);
      }
    });

    return { validProducts, errors };
  };

  const handleExecuteRapidImport = async () => {
    if (!eventId || !rapidImportText.trim()) return;
    try {
      const { validProducts, errors } = parseRapidText(rapidImportText);

      if (errors.length > 0 && validProducts.length === 0) {
        window.alert(`Errori riscontrati:\n\n${errors.join("\n")}`);
        return;
      }
      if (errors.length > 0) {
        const proceed = window.confirm(
          `Rilevati errori in ${errors.length} righe:\n${errors.slice(0, 5).join("\n")}\n\nImportare i ${validProducts.length} prodotti validi?`,
        );
        if (!proceed) return;
      }
      if (validProducts.length === 0) return;

      if (rapidImportMode === "REPLACE") {
        if (
          !window.confirm(
            `Sostituire il listino con i ${validProducts.length} prodotti? Lo storico ordini resta intatto.`,
          )
        )
          return;
        await apiFetch("/products/replace-catalog", {
          method: "POST",
          body: JSON.stringify({ eventId, products: validProducts }),
        });
      } else {
        await apiFetch("/products/bulk", {
          method: "POST",
          body: JSON.stringify({ eventId, products: validProducts }),
        });
      }

      showToast(`Importati ${validProducts.length} prodotti con successo ✓`, "success");
      setShowRapidModal(false);
      setRapidImportText("");
      await fetchCategories(eventId);
      await fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore importazione: ${e?.message}`, "error");
    }
  };

  const handleAddBulkText = async () => {
    if (!eventId || !bulkText.trim()) return;
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const parsedProducts = lines.map((line) => {
      const parts = line.split("|").map((p) => p.trim());
      return {
        categoryName: parts[0] || "Generale",
        name: parts[1] || "Articolo",
        price: parseFloat(parts[2]?.replace(",", ".")) || 0,
        stock: parseInt(parts[3], 10) || 999,
        variants: parts
          .slice(4)
          .filter(Boolean)
          .map((v) => ({ name: v, priceDelta: 0 })),
      };
    });
    try {
      await apiFetch("/products/bulk", {
        method: "POST",
        body: JSON.stringify({ eventId, products: parsedProducts }),
      });
      setShowAddModal(false);
      setBulkText("");
      showToast(`Inseriti ${parsedProducts.length} prodotti ✓`, "success");
      await fetchCategories(eventId);
      await fetchProducts(eventId);
    } catch (e: any) {
      showToast(`Errore importazione: ${e?.message}`, "error");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (text) {
        setBulkText(text);
        setAddMode("TEXT");
      }
    };
    reader.readAsText(file);
  };

  // ── Category Handlers (Fixed Reordering even if initial orderIndex === 0!) ─
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || !newCategoryName.trim()) return;
    try {
      await apiFetch("/categories", {
        method: "POST",
        body: JSON.stringify({
          eventId,
          name: newCategoryName.trim(),
          quickNotes: newCategoryNotes.trim() || undefined,
          orderIndex: categories.length,
        }),
      });
      setNewCategoryName("");
      setNewCategoryNotes("");
      await fetchCategories(eventId);
      showToast("Categoria creata ✓", "success");
    } catch (e: any) {
      showToast(`Errore: ${e?.message}`, "error");
    }
  };

  const handleUpdateCategory = async (id: string, name: string, orderIndex: number, quickNotes?: string) => {
    try {
      await apiFetch(`/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify({ name, orderIndex, quickNotes }),
      });
      setEditingCategory(null);
      if (eventId) await fetchCategories(eventId);
    } catch (e: any) {
      showToast(`Errore modifica categoria: ${e?.message}`, "error");
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm("Eliminare questa categoria? (Deve essere vuota)")) return;
    try {
      await apiFetch(`/categories/${id}`, { method: "DELETE" });
      if (eventId) await fetchCategories(eventId);
      showToast("Categoria eliminata", "info");
    } catch (e: any) {
      showToast(e?.message || "Impossibile eliminare una categoria con prodotti associati", "error");
    }
  };

  const moveCategory = async (index: number, direction: "UP" | "DOWN") => {
    if (direction === "UP" && index === 0) return;
    if (direction === "DOWN" && index === categories.length - 1) return;
    const reordered = [...categories];
    const targetIdx = direction === "UP" ? index - 1 : index + 1;
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    // Assegna indici sequenziali 0..N-1 (risolve il bug quando tutte avevano orderIndex=0!)
    setCategories(reordered.map((c, idx) => ({ ...c, orderIndex: idx })));
    await Promise.all(
      reordered.map((c, idx) =>
        apiFetch(`/categories/${c.id}`, {
          method: "PUT",
          body: JSON.stringify({ name: c.name, orderIndex: idx, quickNotes: c.quickNotes }),
        }),
      ),
    );
    if (eventId) await fetchCategories(eventId);
  };

  // ── Station & Printer Handlers ─────────────────────────────────────────────
  const handleAddStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || !newStationName.trim()) return;
    try {
      await apiFetch("/stations", {
        method: "POST",
        body: JSON.stringify({ eventId, name: newStationName.trim() }),
      });
      setNewStationName("");
      await fetchStations(eventId);
      showToast("Nuova postazione cassa aggiunta ✓", "success");
    } catch (e: any) {
      showToast(`Errore creazione stazione: ${e?.message}`, "error");
    }
  };

  const handleDeleteStation = async (id: string) => {
    if (!window.confirm("Eliminare questa postazione cassa?")) return;
    try {
      await apiFetch(`/stations/${id}`, { method: "DELETE" });
      if (eventId) await fetchStations(eventId);
      showToast("Postazione eliminata", "info");
    } catch (e: any) {
      showToast(`Errore eliminazione: ${e?.message}`, "error");
    }
  };

  const handleAddPrinter = async () => {
    if (!showPrinterModal) return;
    try {
      const parseHex = (val: string) => {
        if (!val) return null;
        const clean = val.trim().replace(/^0x/i, "");
        const num = parseInt(clean, 16);
        return isNaN(num) ? null : num;
      };

      await apiFetch(`/stations/${showPrinterModal}/printers`, {
        method: "POST",
        body: JSON.stringify({
          name: newPrinter.name || "POS-80",
          type: newPrinter.type,
          role: newPrinter.role,
          usbVendorId: newPrinter.type === "USB" ? parseHex(newPrinter.usbVendorId) : null,
          usbProductId: newPrinter.type === "USB" ? parseHex(newPrinter.usbProductId) : null,
          networkHost: newPrinter.type === "NETWORK" ? (newPrinter.networkHost || "").trim() : null,
          networkPort: newPrinter.type === "NETWORK" ? parseInt(newPrinter.networkPort, 10) || 9100 : null,
        }),
      });
      setShowPrinterModal(null);
      setNewPrinter({
        name: "POS-80",
        type: "USB",
        role: "CASHIER",
        usbVendorId: "",
        usbProductId: "",
        networkHost: "",
        networkPort: "9100",
      });
      if (eventId) await fetchStations(eventId);
      showToast("Stampante salvata ✓", "success");
    } catch (e: any) {
      showToast(`Errore aggiunta stampante: ${e?.message}`, "error");
    }
  };

  const handleDeletePrinter = async (printerId: string) => {
    try {
      await apiFetch(`/stations/printers/${printerId}`, { method: "DELETE" });
      if (eventId) await fetchStations(eventId);
      showToast("Stampante rimossa", "info");
    } catch (e: any) {
      showToast(`Errore: ${e?.message}`, "error");
    }
  };

  const filteredCatalog = products
    .filter((p) => {
      if (!catalogSearch.trim()) return true;
      const q = catalogSearch.toLowerCase().trim().replace(/^#/, "");
      const catName =
        categories.find((c) => c.id === p.categoryId)?.name || (p as any).category?.name || "";
      return (
        p.name.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        String(p.code ?? p.cod ?? "") === q
      );
    })
    .sort((a, b) => {
      const ca = a.code ?? a.cod ?? 9999;
      const cb = b.code ?? b.cod ?? 9999;
      if (ca !== cb) return ca - cb;
      return a.name.localeCompare(b.name);
    });

  const codedCount = products.filter((p) => (p.code ?? p.cod) != null).length;

  const TABS: { id: AdminTab; label: string; Icon: any }[] = [
    { id: "CASSA", label: "Resoconto Cassa", Icon: BarChart3 },
    { id: "STORICO", label: "Storico & Storni", Icon: History },
    { id: "CATALOGO", label: "Listino & Menu", Icon: BookOpen },
    { id: "IMPOSTAZIONI", label: "Scontrino ESC/POS", Icon: Receipt },
    { id: "SETUP", label: "Casse & Rete", Icon: Settings2 },
  ];

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER ("Resto" Obsidian Header + Pastel Canvas + Crisp White Bento Cards)
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen resto-shell p-2.5 sm:p-4 flex flex-col touch-screen-root relative">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[120] px-5 py-3 rounded-full font-extrabold text-sm shadow-2xl border ${
            toast.type === "error"
              ? "bg-rose-600 text-white border-rose-400"
              : toast.type === "info"
              ? "bg-[#141519] text-white border-white/15"
              : "bg-[#141519] text-[#CCF35A] border-[#CCF35A]/40"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Top Dark Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-2 pb-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#252831] hover:bg-[#323643] text-white font-bold text-xs border border-white/10 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Torna in Cassa</span>
          </Link>
          <div className="hidden sm:block pl-1">
            <div className="text-white font-extrabold text-base leading-none">
              Amministrazione
            </div>
            <div className="text-white/45 text-[11px] font-medium mt-0.5">{eventName}</div>
          </div>
        </div>

        {/* 5-Tab Pill Switcher */}
        <nav className="flex items-center gap-1 bg-[#22242D] border border-white/10 rounded-full p-1 overflow-x-auto no-scrollbar max-w-full">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                  active
                    ? "bg-[#C8C3FF] text-[#141519] shadow-sm"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/kds"
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#252831] hover:bg-[#323643] text-white/85 text-xs font-bold border border-white/10"
          >
            <ChefHat className="w-3.5 h-3.5 text-[#CCF35A]" />
            <span>KDS</span>
          </Link>
          <ConnectionBadge status={connStatus} dark />
        </div>
      </header>

      {/* Main Pastel Rounded Workspace */}
      <main className="flex-1 resto-canvas rounded-[28px] p-4 sm:p-6 lg:p-8 shadow-2xl overflow-y-auto">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* ════════════════════════════════════════════════════════════════
              TAB 1: CASSA (Resoconto Live, Lettura X, Export CSV, Chiusura Z)
             ════════════════════════════════════════════════════════════════ */}
          {activeTab === "CASSA" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-[#141519] tracking-tight">
                    Resoconto Cassa in Diretta
                  </h1>
                  <p className="text-sm text-slate-600">
                    Incassi aggiornati in tempo reale (esclusi ordini stornati e tavoli sospesi).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={reportStationId}
                    onChange={(e) => setReportStationId(e.target.value)}
                    className="h-11 px-4 rounded-full bg-white border border-black/10 text-xs font-extrabold text-[#141519] shadow-sm focus:outline-none"
                  >
                    <option value="">GLOBALE (Tutte le casse)</option>
                    {allStations.map((s) => (
                      <option key={s.id} value={s.id}>
                        Solo {s.name}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={printReportX}
                    className="h-11 px-4 rounded-full bg-white hover:bg-[#F5F4FF] border border-black/10 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Printer className="w-4 h-4 text-indigo-600" />
                    <span>Lettura X</span>
                  </button>

                  <button
                    type="button"
                    onClick={exportCSV}
                    className="h-11 px-4 rounded-full bg-[#CCF35A] hover:brightness-95 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Esporta Excel (CSV)</span>
                  </button>

                  <button
                    type="button"
                    onClick={closeSessionZ}
                    className="h-11 px-5 rounded-full bg-[#141519] hover:bg-rose-700 text-xs font-extrabold text-white inline-flex items-center gap-1.5 shadow-sm transition"
                  >
                    <AlertTriangle className="w-4 h-4 text-[#CCF35A]" />
                    <span>Chiusura Z</span>
                  </button>
                </div>
              </div>

              {/* KPI Bento Row */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div className="bg-white rounded-[24px] p-5 border border-black/[0.05] shadow-sm lg:col-span-2">
                  <div className="text-xs font-extrabold uppercase text-indigo-600">
                    Incasso Netto
                  </div>
                  <div className="text-3xl sm:text-4xl font-black text-[#141519] mt-1 tracking-tight">
                    €{Number(sessionData?.totalNet || 0).toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-500 font-semibold mt-1">
                    Lordo: €{Number(sessionData?.totalGross || 0).toFixed(2)} · Sconti: -€
                    {Number(sessionData?.totalDiscount || 0).toFixed(2)}
                  </div>
                </div>

                <div className="bg-white rounded-[24px] p-5 border border-black/[0.05] shadow-sm">
                  <div className="text-xs font-extrabold uppercase text-emerald-700">
                    Contanti
                  </div>
                  <div className="text-2xl font-black text-[#141519] mt-1">
                    €{Number(sessionData?.paymentBreakdown?.CASH || 0).toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-400 font-semibold mt-1">Cassetto</div>
                </div>

                <div className="bg-white rounded-[24px] p-5 border border-black/[0.05] shadow-sm">
                  <div className="text-xs font-extrabold uppercase text-sky-700">
                    Carta / POS
                  </div>
                  <div className="text-2xl font-black text-[#141519] mt-1">
                    €{Number(sessionData?.paymentBreakdown?.CARD || 0).toFixed(2)}
                  </div>
                  <div className="text-xs text-slate-400 font-semibold mt-1">Elettronico</div>
                </div>

                <div className="bg-[#D2CEFF] rounded-[24px] p-5 border border-indigo-200/60 shadow-sm">
                  <div className="text-xs font-extrabold uppercase text-[#231B6B]">
                    Scontrini Emessi
                  </div>
                  <div className="text-2xl font-black text-[#141519] mt-1">
                    {sessionData?.orderCount || 0}
                  </div>
                  <div className="text-[11px] text-[#231B6B]/80 font-semibold mt-1">
                    Da{" "}
                    {sessionData?.openedAt
                      ? new Date(sessionData.openedAt).toLocaleTimeString("it-IT", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "oggi"}
                  </div>
                </div>
              </div>

              {/* Breakdowns Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-[24px] p-6 border border-black/[0.05] shadow-sm">
                  <h3 className="text-base font-black text-[#141519] mb-4">
                    Totali per Reparto / Categoria
                  </h3>
                  {!sessionData?.categoryBreakdown ||
                  Object.keys(sessionData.categoryBreakdown).length === 0 ? (
                    <p className="text-sm text-slate-400 py-6 text-center">
                      Nessuna vendita registrata nella sessione corrente.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {Object.entries(sessionData.categoryBreakdown).map(([cat, amount]: any) => (
                        <div
                          key={cat}
                          className="flex items-center justify-between px-4 py-3 rounded-2xl bg-slate-50"
                        >
                          <span className="font-extrabold text-sm text-[#141519]">{cat}</span>
                          <span className="px-3 py-1 rounded-full bg-[#E4EEF3] font-black text-sm text-[#141519]">
                            €{Number(amount).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-[24px] p-6 border border-black/[0.05] shadow-sm">
                  <h3 className="text-base font-black text-[#141519] mb-4">
                    Quantità Vendute per Piatto
                  </h3>
                  {!sessionData?.productStats ||
                  Object.keys(sessionData.productStats).length === 0 ? (
                    <p className="text-sm text-slate-400 py-6 text-center">
                      Nessun piatto venduto in questa sessione.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[380px] overflow-y-auto touch-scroll pr-1">
                      {Object.entries(sessionData.productStats)
                        .sort((a: any, b: any) => b[1].qty - a[1].qty)
                        .map(([prod, stat]: any) => (
                          <div
                            key={prod}
                            className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-slate-50"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="px-2.5 py-0.5 rounded-full bg-[#141519] text-white font-black text-xs shrink-0">
                                {stat.qty}×
                              </span>
                              <span className="font-bold text-sm text-[#141519] truncate">
                                {prod}
                              </span>
                            </div>
                            <span className="font-black text-sm text-slate-700 shrink-0 ml-2">
                              €{Number(stat.total).toFixed(2)}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════
              TAB 2: STORICO & STORNI
             ════════════════════════════════════════════════════════════════ */}
          {activeTab === "STORICO" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-[#141519] tracking-tight">
                    Storico Ordini, Ristampe &amp; Storni
                  </h1>
                  <p className="text-sm text-slate-600">
                    Tocca un ordine per ristampare un singolo talloncino o l&apos;intero scontrino.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={historyDate}
                    onChange={(e) => setHistoryDate(e.target.value)}
                    className="h-11 px-4 rounded-full bg-white border border-black/10 text-xs font-extrabold text-[#141519]"
                  />
                  <div className="flex items-center gap-2 bg-white border border-black/10 rounded-full px-4 h-11">
                    <Search className="w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="N° ordine, cliente, piatto..."
                      className="text-xs font-bold text-[#141519] focus:outline-none w-44"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchHistory()}
                    className="w-11 h-11 rounded-full bg-[#141519] text-white flex items-center justify-center"
                    title="Aggiorna storico"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredOrders.length === 0 ? (
                  <div className="bg-white rounded-[24px] p-12 text-center text-slate-500 font-semibold">
                    Nessun ordine trovato per la data selezionata.
                  </div>
                ) : (
                  filteredOrders.map((order) => {
                    const isStornato = order.status === "STORNATO";
                    const expanded = expandedOrder === order.id;
                    return (
                      <div
                        key={order.id}
                        className={`bg-white rounded-[22px] p-4 border transition shadow-sm ${
                          isStornato ? "opacity-65 border-rose-200" : "border-black/[0.05]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setExpandedOrder(expanded ? null : order.id)}
                            className="flex items-center gap-3 text-left"
                          >
                            <span className="px-3 py-1.5 rounded-2xl bg-[#141519] text-white font-mono font-black text-sm">
                              #{order.orderNumber}
                            </span>
                            <div>
                              <div className="font-extrabold text-sm text-[#141519] flex items-center gap-2">
                                <span>{order.customerName || "Asporto"}</span>
                                {isStornato ? (
                                  <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                                    STORNATO
                                  </span>
                                ) : order.status === "COMPLETED" ? (
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#95D5F7] text-[#0F2F42] text-[10px] font-black">
                                    SERVITO
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full bg-[#CCF35A] text-[#1E2A04] text-[10px] font-black">
                                    PAGATO ({order.paymentType === "CARD" ? "POS" : "CONTANTI"})
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 font-medium">
                                {new Date(order.createdAt).toLocaleTimeString("it-IT", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}{" "}
                                · {order.items?.length || 0} articoli · Tocca per dettagli
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-2">
                            <span className="px-3.5 py-1.5 rounded-full bg-[#E4EEF3] font-black text-sm text-[#141519]">
                              €{Number(order.totalAmount || 0).toFixed(2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => ristampaTotale(order.id)}
                              className="px-3.5 py-2 rounded-full bg-[#EAE7FF] hover:bg-[#C8C3FF] text-[#141519] font-extrabold text-xs inline-flex items-center gap-1.5"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Ristampa</span>
                            </button>
                            {!isStornato && (
                              <button
                                type="button"
                                onClick={() => stornareOrdine(order.id)}
                                className="px-3.5 py-2 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-800 font-extrabold text-xs inline-flex items-center gap-1"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Storna</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {expanded && (
                          <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                            {(order.items || []).map((it: any) => (
                              <div
                                key={it.id}
                                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs"
                              >
                                <div>
                                  <span className="font-black text-[#141519]">
                                    {it.quantity}× {it.product?.name}
                                  </span>
                                  {it.variantName && (
                                    <span className="ml-2 text-indigo-700 font-bold">
                                      [{it.variantName}]
                                    </span>
                                  )}
                                  {it.note && (
                                    <span className="ml-2 text-amber-800 font-semibold">
                                      ({it.note})
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="font-bold text-slate-600">
                                    €{(Number(it.priceAtTime || 0) * it.quantity).toFixed(2)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => ristampaSingolo(order.id, it.id)}
                                    className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:bg-[#C8C3FF] font-extrabold text-[11px] text-[#141519]"
                                  >
                                    Ristampa riga
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════
              TAB 3: CATALOGO (Listino, Categorie, Import/Export, Preset)
             ════════════════════════════════════════════════════════════════ */}
          {activeTab === "CATALOGO" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-[#141519] tracking-tight">
                    Catalogo Piatti &amp; Listino QR
                  </h1>
                  <p className="text-sm text-slate-600">
                    {products.length} prodotti totali · {codedCount} con codice rapido/QR (1–63)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadOktoberfestCatalog}
                    className="h-10 px-4 rounded-full bg-white hover:bg-[#EEF6CF] border border-black/10 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Listino Demo (36 piatti)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRapidModal(true)}
                    className="h-10 px-4 rounded-full bg-white hover:bg-[#EAE7FF] border border-black/10 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Importa / Esporta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCategoriesModal(true)}
                    className="h-10 px-4 rounded-full bg-white hover:bg-[#EAE7FF] border border-black/10 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5"
                  >
                    <FolderKanban className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Categorie ({categories.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNewProduct((prev) => ({
                        ...prev,
                        categoryId: prev.categoryId || categories[0]?.id || "",
                      }));
                      setShowAddModal(true);
                    }}
                    className="h-10 px-5 rounded-full bg-[#141519] text-[#CCF35A] text-xs font-black inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuovo Piatto</span>
                  </button>
                </div>
              </div>

              {/* Search Bar */}
              <div className="flex items-center gap-2 bg-white rounded-full px-4 h-12 border border-black/[0.06] shadow-sm max-w-md">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Cerca per nome, categoria o codice #..."
                  className="text-sm font-semibold text-[#141519] w-full focus:outline-none"
                />
                {catalogSearch && (
                  <button type="button" onClick={() => setCatalogSearch("")}>
                    <X className="w-4 h-4 text-slate-400" />
                  </button>
                )}
              </div>

              {/* Product Table / Touch Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredCatalog.map((prod) => {
                  const catName =
                    categories.find((c) => c.id === prod.categoryId)?.name ||
                    (prod as any).category?.name ||
                    "Generico";
                  const codeVal = prod.code ?? prod.cod;
                  return (
                    <div
                      key={prod.id}
                      className={`bg-white rounded-[22px] p-4 border shadow-sm flex flex-col justify-between gap-3 ${
                        prod.available === false
                          ? "opacity-60 border-rose-200"
                          : "border-black/[0.05]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {codeVal != null && (
                              <span className="px-2 py-0.5 rounded-md bg-[#141519] text-white font-mono font-black text-xs">
                                #{codeVal}
                              </span>
                            )}
                            <span className="px-2.5 py-0.5 rounded-full bg-[#EAE7FF] text-[#281E78] text-[11px] font-extrabold">
                              {catName}
                            </span>
                            {prod.variants && prod.variants.length > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                {prod.variants.length} var.
                              </span>
                            )}
                          </div>
                          <h3 className="font-extrabold text-base text-[#141519] mt-1.5 leading-snug">
                            {prod.name}
                          </h3>
                        </div>

                        <span className="px-3 py-1 rounded-full bg-[#E4EEF3] font-black text-sm text-[#141519] shrink-0">
                          €{Number(prod.price).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleProductAvailability(prod)}
                            className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition ${
                              prod.available !== false
                                ? "bg-[#CCF35A] text-[#1D2804]"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {prod.available !== false ? "Attivo ✓" : "Sospeso"}
                          </button>
                          <span className="text-xs font-bold text-slate-500">
                            Scorta: {prod.stock ?? "∞"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingProduct(prod)}
                            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-[#C8C3FF] text-[#141519] text-xs font-extrabold inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Modifica</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center"
                            title="Elimina"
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
          )}

          {/* ════════════════════════════════════════════════════════════════
              TAB 4: IMPOSTAZIONI SCONTRINO ESC/POS + LIVE PREVIEW
             ════════════════════════════════════════════════════════════════ */}
          {activeTab === "IMPOSTAZIONI" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white rounded-[26px] p-6 border border-black/[0.05] shadow-sm space-y-5">
                <div>
                  <h2 className="text-2xl font-black text-[#141519] tracking-tight">
                    Intestazione &amp; Stampa Termica
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configura scontrino cliente e talloncini comanda per stampanti 80mm / 58mm.
                  </p>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="text-xs font-extrabold text-slate-600 block mb-1">
                      Titolo Evento / Pro Loco
                    </label>
                    <input
                      type="text"
                      value={settings.headerName}
                      onChange={(e) => setSettings((s) => ({ ...s, headerName: e.target.value }))}
                      className="w-full h-11 px-4 rounded-2xl bg-slate-100 font-bold text-sm text-[#141519]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-slate-600 block mb-1">
                      Sottotitolo / Luogo Festa (supporta più righe)
                    </label>
                    <textarea
                      rows={2}
                      value={settings.headerSubtitle}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, headerSubtitle: e.target.value }))
                      }
                      className="w-full p-3 rounded-2xl bg-slate-100 font-semibold text-sm text-[#141519]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-extrabold text-slate-600 block mb-1">
                      Messaggio Finale Scontrino
                    </label>
                    <input
                      type="text"
                      value={settings.footerText}
                      onChange={(e) => setSettings((s) => ({ ...s, footerText: e.target.value }))}
                      className="w-full h-11 px-4 rounded-2xl bg-slate-100 font-bold text-sm text-[#141519]"
                    />
                  </div>

                  {/* Logo PNG Optional */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <ImageIcon className="w-5 h-5 text-indigo-600 shrink-0" />
                      <div>
                        <div className="text-xs font-extrabold text-[#141519]">
                          Logo Scontrino (PNG Bianco/Nero opzionale)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Rasterizzato in memoria a zero latenza durante la stampa.
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {settings.headerLogoBase64 && (
                        <button
                          type="button"
                          onClick={() => setSettings((s) => ({ ...s, headerLogoBase64: "" }))}
                          className="px-3 py-1.5 rounded-full bg-rose-100 text-rose-700 text-xs font-extrabold"
                        >
                          Rimuovi
                        </button>
                      )}
                      <label className="px-4 py-2 rounded-full bg-[#EAE7FF] hover:bg-[#C8C3FF] text-[#141519] text-xs font-extrabold cursor-pointer">
                        Carica PNG
                        <input
                          type="file"
                          accept="image/png,image/*"
                          onChange={(e) => handleLogoUpload(e, "headerLogoBase64")}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Comanda Toggles */}
                  <div className="space-y-2.5 pt-1">
                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 cursor-pointer">
                      <div>
                        <div className="text-sm font-extrabold text-[#141519]">
                          Stampa talloncino singolo per ciascun articolo
                        </div>
                        <div className="text-xs text-slate-500">
                          Taglia un buono separato per ogni piatto dopo lo scontrino riepilogativo
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(settings.comandaShowHeader)}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, comandaShowHeader: e.target.checked }))
                        }
                        className="w-5 h-5 accent-[#141519]"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 cursor-pointer">
                      <div>
                        <div className="text-sm font-extrabold text-[#141519]">
                          Mostra prezzo sul talloncino comanda
                        </div>
                        <div className="text-xs text-slate-500">
                          Stampa l&apos;importo anche sul buono singolo
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(settings.comandaShowPrice)}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, comandaShowPrice: e.target.checked }))
                        }
                        className="w-5 h-5 accent-[#141519]"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 cursor-pointer">
                      <div>
                        <div className="text-sm font-extrabold text-[#141519]">
                          Invia copia comande alle stampanti di reparto (Cucina / Bar)
                        </div>
                        <div className="text-xs text-slate-500">
                          Attiva solo se hai stampanti di rete dedicate in cucina o al bar
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(settings.printToDepartments)}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, printToDepartments: e.target.checked }))
                        }
                        className="w-5 h-5 accent-[#141519]"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={printTest}
                    className="h-12 px-5 rounded-full bg-[#EAE7FF] hover:bg-[#C8C3FF] text-[#141519] font-extrabold text-xs inline-flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Stampa di Prova (ESC/POS)</span>
                  </button>
                  <button
                    type="button"
                    onClick={saveSettings}
                    className="h-12 px-6 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs inline-flex items-center gap-2 shadow-md"
                  >
                    <Save className="w-4 h-4" />
                    <span>Salva Configurazione</span>
                  </button>
                </div>
              </div>

              {/* Right Live Thermal Preview */}
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white rounded-[26px] p-6 border border-black/[0.05] shadow-sm font-mono text-xs text-[#141519]">
                  <div className="text-[11px] font-sans font-extrabold uppercase text-indigo-600 mb-3">
                    Anteprima Scontrino Termico 80mm
                  </div>
                  <div className="bg-[#FBFBFB] border border-dashed border-slate-300 rounded-xl p-4 space-y-1.5 leading-relaxed">
                    {settings.headerLogoBase64 && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={settings.headerLogoBase64}
                        alt="Logo"
                        className="max-h-14 mx-auto mb-2 object-contain"
                      />
                    )}
                    <div className="text-center font-bold">{settings.headerName || "SAGRA"}</div>
                    {settings.headerSubtitle && (
                      <div className="text-center text-[11px] whitespace-pre-line text-slate-600">
                        {settings.headerSubtitle}
                      </div>
                    )}
                    <div className="text-center font-bold pt-1">ORDINE #0142</div>
                    <div className="border-t border-dashed border-slate-300 my-1.5" />
                    <div className="flex justify-between">
                      <span>2x STINCO CON PATATE</span>
                      <span>28,00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>2x BIRRA CHIARA</span>
                      <span>10,00</span>
                    </div>
                    <div className="border-t border-dashed border-slate-300 my-1.5" />
                    <div className="text-center font-bold text-sm">TOTALE: E 38,00</div>
                    <div className="text-center text-[11px] text-slate-500">
                      PAGAMENTO: CONTANTI
                    </div>
                    <div className="border-t border-dashed border-slate-300 my-1.5" />
                    <div className="text-center text-[11px]">{settings.footerText}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════
              TAB 5: SETUP CASSE, STAMPANTI & DIAGNOSTICA SPOOLER NATIVO
             ════════════════════════════════════════════════════════════════ */}
          {activeTab === "SETUP" && (
            <div className="space-y-6">
              {/* Native Print Agent Speed Diagnostic Card */}
              <div className="bg-white rounded-[26px] p-6 border border-black/[0.05] shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      localAgentHealth?.status === "ok"
                        ? "bg-[#CCF35A] text-[#141519]"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Zap className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-black text-[#141519]">
                        Motore di Stampa Locale (Print Agent)
                      </h2>
                      {localAgentHealth?.status === "ok" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                          Attivo su questa macchina ✓
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold">
                          Non rilevato su localhost:3002
                        </span>
                      )}
                    </div>
                    {localAgentHealth?.status === "ok" ? (
                      <p className="text-xs text-slate-600 mt-1">
                        Stampante selezionata:{" "}
                        <strong className="text-[#141519]">
                          {localAgentHealth.resolvedPrinter || "Auto-detect"}
                        </strong>
                        {localAgentHealth.platform === "win32" && (
                          <>
                            {" "}
                            · Spooler Win32 Nativo:{" "}
                            <strong>
                              {localAgentHealth.daemonReady
                                ? "Daemon Persistente (<5ms)"
                                : localAgentHealth.rawExeReady
                                ? "raw-print.exe pronto"
                                : "Fallback attivo"}
                            </strong>
                          </>
                        )}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">
                        Avvia SagraPOS tramite <code>SagraPOS.bat</code> (Windows) o{" "}
                        <code>SagraPOS.app</code> (macOS) per attivare la stampa termica diretta.
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={probeLocalPrintAgent}
                  className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-[#C8C3FF] text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verifica Stampante</span>
                </button>
              </div>

              {/* Connect Additional POS / Hotspot IPs */}
              <div className="bg-[#D4CFFF] rounded-[26px] p-6 border border-indigo-200/70 shadow-sm">
                <div className="flex items-center gap-2.5 mb-2">
                  <Wifi className="w-5 h-5 text-[#141519]" />
                  <h2 className="text-lg font-black text-[#141519]">
                    Collega Casse Aggiuntive, Tablet e Schermo Cucina (Anche Hotspot)
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#141519]/80 mb-4">
                  Connetti gli altri PC, iPad o smartphone allo stesso Wi-Fi o Hotspot della Cassa 1 e apri uno di questi indirizzi:
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(serverIPs.length > 0
                    ? serverIPs
                    : [typeof window !== "undefined" ? window.location.hostname : "127.0.0.1"]
                  ).map((ip) => {
                    const posUrl = `http://${ip}:3000`;
                    const kdsUrl = `http://${ip}:3000/kds`;
                    return (
                      <div key={ip} className="bg-white rounded-2xl p-4 space-y-2 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-extrabold uppercase text-indigo-600">
                              Cassa Aggiuntiva / Tablet
                            </div>
                            <div className="font-mono font-black text-sm text-[#141519]">
                              {posUrl}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(posUrl);
                              setCopiedIp(posUrl);
                              setTimeout(() => setCopiedIp(null), 1800);
                            }}
                            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-[#CCF35A] text-xs font-extrabold text-[#141519] inline-flex items-center gap-1"
                          >
                            {copiedIp === posUrl ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Copiato</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Copia</span>
                              </>
                            )}
                          </button>
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          Cucina KDS: <strong className="text-[#141519]">{kdsUrl}</strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Stations & Printers Management */}
              <div className="bg-white rounded-[26px] p-6 border border-black/[0.05] shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black text-[#141519]">
                      Postazioni Cassa &amp; Stampanti
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ogni postazione stampa automaticamente sulla propria stampante USB locale o su una stampante di rete IP (porta 9100).
                    </p>
                  </div>

                  <form onSubmit={handleAddStation} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newStationName}
                      onChange={(e) => setNewStationName(e.target.value)}
                      placeholder="Es. Cassa 2 / Cassa Bar..."
                      className="h-10 px-4 rounded-full bg-slate-100 text-xs font-bold text-[#141519] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newStationName.trim()}
                      className="h-10 px-4 rounded-full bg-[#141519] text-[#CCF35A] text-xs font-black disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Aggiungi Cassa</span>
                    </button>
                  </form>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {stations.map((st) => (
                    <div
                      key={st.id}
                      className="rounded-2xl p-4 bg-slate-50 border border-slate-200/70 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-xl bg-[#EAE7FF] text-[#141519] flex items-center justify-center">
                            <Monitor className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="font-extrabold text-base text-[#141519] flex items-center gap-2">
                              <span>{st.name}</span>
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  st.status === "ONLINE" ? "bg-emerald-500" : "bg-slate-300"
                                }`}
                              />
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              ID: {st.id.slice(0, 8)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setShowPrinterModal(st.id)}
                            className="px-3 py-1.5 rounded-full bg-white hover:bg-[#C8C3FF] border border-slate-200 text-xs font-extrabold text-[#141519] inline-flex items-center gap-1"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>+ Stampante</span>
                          </button>
                          {stations.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteStation(st.id)}
                              className="w-8 h-8 rounded-full bg-white hover:bg-rose-100 text-slate-500 hover:text-rose-600 flex items-center justify-center border border-slate-200"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {st.printerConfigs?.length > 0 ? (
                        <div className="space-y-1.5">
                          {st.printerConfigs.map((pr: any) => (
                            <div
                              key={pr.id}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-white text-xs border border-slate-200/60"
                            >
                              <div>
                                <span className="font-extrabold text-[#141519]">{pr.name}</span>
                                <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 font-bold text-[10px]">
                                  {pr.role}
                                </span>
                                <span className="ml-2 text-slate-500 font-mono text-[11px]">
                                  {pr.type === "NETWORK"
                                    ? `${pr.networkHost}:${pr.networkPort || 9100}`
                                    : pr.usbVendorId
                                    ? `USB ${pr.usbVendorId.toString(16)}:${pr.usbProductId?.toString(16)}`
                                    : "Spooler OS / USB Auto"}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeletePrinter(pr.id)}
                                className="text-rose-600 hover:underline font-bold"
                              >
                                Rimuovi
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500 bg-white/80 rounded-xl px-3 py-2">
                          Zero-Config attiva: usa automaticamente la stampante POS collegata al PC.
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ══════════════════════════════════════════════════════════════════════
          MODALS (Categories, Edit Product, Add Product, Rapid Import/Export, Printer)
         ══════════════════════════════════════════════════════════════════════ */}

      {/* Modal Categorie */}
      {showCategoriesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCategoriesModal(false)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-lg w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#141519]">Gestione Categorie Menu</h2>
              <button
                type="button"
                onClick={() => setShowCategoriesModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nome nuova categoria (es. Griglia)..."
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="flex-1 h-11 px-4 rounded-2xl bg-slate-100 text-sm font-bold text-[#141519]"
                />
                <button
                  type="submit"
                  disabled={!newCategoryName.trim()}
                  className="px-5 h-11 rounded-2xl bg-[#141519] text-[#CCF35A] font-black text-xs disabled:opacity-40"
                >
                  Aggiungi
                </button>
              </div>
              <input
                type="text"
                placeholder="Note rapide reparto separate da virgola (opzionale, es. Al sangue, Ben cotto)"
                value={newCategoryNotes}
                onChange={(e) => setNewCategoryNotes(e.target.value)}
                className="w-full h-9 px-3.5 rounded-xl bg-slate-50 text-xs font-medium text-slate-700 border border-slate-200/70"
              />
            </form>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {categories.map((c, index) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 bg-slate-50 rounded-2xl p-3 border border-slate-200/60"
                >
                  {editingCategory === c.id ? (
                    <input
                      type="text"
                      defaultValue={c.name}
                      autoFocus
                      onBlur={(e) =>
                        handleUpdateCategory(c.id, e.target.value, index, c.quickNotes)
                      }
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        handleUpdateCategory(c.id, e.currentTarget.value, index, c.quickNotes)
                      }
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-indigo-300 font-bold text-sm"
                    />
                  ) : (
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold text-sm text-[#141519]">{c.name}</div>
                      {c.quickNotes && (
                        <div className="text-[11px] text-slate-500 truncate">
                          Note: {c.quickNotes}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingCategory(c.id)}
                      className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-slate-600 hover:bg-[#C8C3FF]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c.id)}
                      className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveCategory(index, "UP")}
                      className="w-8 h-8 rounded-full bg-white flex items-center justify-center disabled:opacity-30"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === categories.length - 1}
                      onClick={() => moveCategory(index, "DOWN")}
                      className="w-8 h-8 rounded-full bg-white flex items-center justify-center disabled:opacity-30"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Modifica Prodotto */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEditingProduct(null)}
        >
          <form
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[28px] p-6 max-w-xl w-full shadow-2xl space-y-4 my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#141519]">Modifica Piatto</h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-extrabold text-slate-500 block mb-1">
                  Codice QR (1–63)
                </label>
                <input
                  type="number"
                  min="1"
                  max="63"
                  placeholder="Opz."
                  value={(editingProduct as any).code ?? (editingProduct as any).cod ?? ""}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, code: e.target.value } as any)
                  }
                  className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-mono font-bold text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-extrabold text-slate-500 block mb-1">
                  Categoria
                </label>
                <select
                  value={editingProduct.categoryId}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                  }
                  className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-extrabold text-slate-500 block mb-1">
                Nome Piatto
              </label>
              <input
                type="text"
                required
                value={editingProduct.name}
                onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                className="w-full h-11 px-4 rounded-2xl bg-slate-100 font-bold text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-extrabold text-slate-500 block mb-1">
                  Prezzo (€)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={Number.isFinite(Number(editingProduct.price)) ? editingProduct.price : ""}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      price: e.target.value === "" ? 0 : parseFloat(e.target.value),
                    })
                  }
                  className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-extrabold text-slate-500 block mb-1">
                  Scorta Magazzino
                </label>
                <input
                  type="number"
                  value={
                    Number.isFinite(Number(editingProduct.stock)) ? editingProduct.stock : 999
                  }
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stock: e.target.value === "" ? 0 : parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                />
              </div>
            </div>

            {/* Varianti */}
            <div className="bg-slate-50 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#141519]">Varianti (es. Bionda / Rossa)</span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      ...editingProduct,
                      variants: [
                        ...(editingProduct.variants || []),
                        {
                          id: Date.now().toString(),
                          productId: editingProduct.id,
                          name: "",
                          priceDelta: 0,
                        },
                      ],
                    })
                  }
                  className="px-3 py-1 rounded-full bg-[#EAE7FF] text-xs font-extrabold text-[#141519]"
                >
                  + Variante
                </button>
              </div>
              {(editingProduct.variants || []).map((v, i) => (
                <div key={v.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Nome variante"
                    value={v.name}
                    onChange={(e) => {
                      const nv = [...(editingProduct.variants || [])];
                      nv[i] = { ...nv[i], name: e.target.value };
                      setEditingProduct({ ...editingProduct, variants: nv });
                    }}
                    className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="+€"
                    value={Number.isFinite(Number(v.priceDelta)) ? v.priceDelta : 0}
                    onChange={(e) => {
                      const nv = [...(editingProduct.variants || [])];
                      nv[i] = {
                        ...nv[i],
                        priceDelta: e.target.value === "" ? 0 : parseFloat(e.target.value),
                      };
                      setEditingProduct({ ...editingProduct, variants: nv });
                    }}
                    className="w-20 h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        ...editingProduct,
                        variants: editingProduct.variants?.filter((x) => x.id !== v.id),
                      })
                    }
                    className="text-rose-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Combo */}
            <div className="bg-slate-50 rounded-2xl p-4 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-extrabold text-[#141519] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingProduct.isCombo)}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, isCombo: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#141519]"
                />
                <span>Menu Completo / Articolo Combo</span>
              </label>

              {editingProduct.isCombo && (
                <div className="space-y-2 pt-1">
                  {((editingProduct as any).comboItems || []).map((ci: any, idx: number) => {
                    const cp = products.find((p) => p.id === ci.componentId);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white text-xs font-bold"
                      >
                        <span>
                          {ci.quantity}× {cp?.name || "Prodotto"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const nc = [...((editingProduct as any).comboItems || [])];
                            nc.splice(idx, 1);
                            setEditingProduct({ ...editingProduct, comboItems: nc } as any);
                          }}
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}

                  <div className="flex gap-2">
                    <select
                      value={newComboCompId}
                      onChange={(e) => setNewComboCompId(e.target.value)}
                      className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                    >
                      <option value="">-- Aggiungi piatto al menu --</option>
                      {products
                        .filter((p) => !p.isCombo && p.id !== editingProduct.id)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={newComboQty}
                      onChange={(e) => setNewComboQty(parseInt(e.target.value, 10) || 1)}
                      className="w-16 h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newComboCompId) return;
                        setEditingProduct({
                          ...editingProduct,
                          comboItems: [
                            ...((editingProduct as any).comboItems || []),
                            { componentId: newComboCompId, quantity: newComboQty },
                          ],
                        } as any);
                        setNewComboCompId("");
                        setNewComboQty(1);
                      }}
                      className="px-3 h-9 rounded-xl bg-[#141519] text-white text-xs font-extrabold"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => {
                  handleDeleteProduct(editingProduct.id);
                  setEditingProduct(null);
                }}
                className="px-4 py-2.5 rounded-full bg-rose-100 text-rose-700 font-extrabold text-xs"
              >
                Elimina
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
                >
                  Salva Modifiche ✓
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal Aggiungi Prodotto */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-xl w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#141519]">Aggiungi Piatti al Menu</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-full">
              {(["MANUAL", "TEXT", "CSV"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setAddMode(m)}
                  className={`py-2 rounded-full text-xs font-extrabold transition ${
                    addMode === m ? "bg-[#141519] text-white" : "text-slate-600"
                  }`}
                >
                  {m === "MANUAL" ? "Singolo" : m === "TEXT" ? "Testo Multiplo" : "File CSV"}
                </button>
              ))}
            </div>

            {addMode === "MANUAL" && (
              <form onSubmit={handleAddManual} className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-extrabold text-slate-500 block mb-1">
                      Codice (1–63)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="63"
                      placeholder="Opz."
                      value={newProduct.code ?? ""}
                      onChange={(e) => setNewProduct({ ...newProduct, code: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-mono font-bold text-sm"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-extrabold text-slate-500 block mb-1">
                      Categoria
                    </label>
                    <select
                      required
                      value={newProduct.categoryId || categories[0]?.id || ""}
                      onChange={(e) => setNewProduct({ ...newProduct, categoryId: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-extrabold text-slate-500 block mb-1">
                    Nome Piatto
                  </label>
                  <input
                    required
                    type="text"
                    placeholder="Es. Risotto ai funghi"
                    value={newProduct.name}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    className="w-full h-11 px-4 rounded-2xl bg-slate-100 font-bold text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-extrabold text-slate-500 block mb-1">
                      Prezzo (€)
                    </label>
                    <input
                      required
                      type="number"
                      step="0.01"
                      value={Number.isFinite(Number(newProduct.price)) ? newProduct.price : ""}
                      onChange={(e) =>
                        setNewProduct({
                          ...newProduct,
                          price: e.target.value === "" ? 0 : parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-extrabold text-slate-500 block mb-1">
                      Scorta Iniziale
                    </label>
                    <input
                      required
                      type="number"
                      value={Number.isFinite(Number(newProduct.stock)) ? newProduct.stock : 999}
                      onChange={(e) =>
                        setNewProduct({
                          ...newProduct,
                          stock: e.target.value === "" ? 999 : parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full h-11 px-3.5 rounded-2xl bg-slate-100 font-bold text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
                  >
                    Inserisci Piatto ✓
                  </button>
                </div>
              </form>
            )}

            {addMode === "TEXT" && (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Formato per riga: <strong>Categoria | Nome | Prezzo | Scorta | Variante1 | Variante2</strong>
                </p>
                <textarea
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Cucina | Polenta e salsiccia | 8.50 | 120\nBirre | Birra Media | 5.00 | 300 | Chiara | Rossa"}
                  className="w-full h-44 p-3 rounded-2xl bg-slate-100 font-mono text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    onClick={handleAddBulkText}
                    className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
                  >
                    Carica Piatti ✓
                  </button>
                </div>
              </div>
            )}

            {addMode === "CSV" && (
              <label className="flex flex-col items-center justify-center h-44 border-2 border-dashed border-indigo-200 rounded-2xl bg-[#FAF9FF] cursor-pointer hover:bg-[#F1EFFF] transition">
                <Upload className="w-8 h-8 text-indigo-600 mb-2" />
                <span className="font-extrabold text-sm text-[#141519]">
                  Tocca per caricare un file .CSV o .TXT
                </span>
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>
      )}

      {/* Modal Importa / Esporta Rapido Listino */}
      {showRapidModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRapidModal(false)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-[#141519]">Importa / Esporta Listino</h2>
                <p className="text-xs text-slate-500">
                  Compatibile con formato Pro Loco, Excel CSV e JSON
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRapidModal(false)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-full">
              <button
                type="button"
                onClick={() => setRapidModalTab("IMPORT")}
                className={`py-2 rounded-full text-xs font-extrabold ${
                  rapidModalTab === "IMPORT" ? "bg-[#141519] text-white" : "text-slate-600"
                }`}
              >
                Importa Listino
              </button>
              <button
                type="button"
                onClick={() => setRapidModalTab("EXPORT")}
                className={`py-2 rounded-full text-xs font-extrabold ${
                  rapidModalTab === "EXPORT" ? "bg-[#141519] text-white" : "text-slate-600"
                }`}
              >
                Esporta Listino
              </button>
            </div>

            {rapidModalTab === "IMPORT" ? (
              <div className="space-y-3">
                <div className="bg-slate-50 rounded-2xl p-3 text-xs text-slate-600 space-y-1">
                  <div className="font-extrabold text-[#141519]">Esempi formati accettati:</div>
                  <div>• <code>1: Stinco con patate (€ 14,00) [Cucina]</code></div>
                  <div>• <code>1 | Stinco con patate | 14.00 | Cucina</code></div>
                  <div>• <code>1;Stinco con patate;14.00;Cucina;999</code></div>
                </div>

                <textarea
                  value={rapidImportText}
                  onChange={(e) => setRapidImportText(e.target.value)}
                  placeholder={"1: Pasta al ragù (€ 6,50) [Primi]\n2: Salamella alla piastra (€ 4,50) [Griglia]"}
                  className="w-full h-48 p-3.5 rounded-2xl bg-slate-100 font-mono text-xs"
                />

                <div className="flex flex-wrap gap-4 text-xs font-bold text-[#141519]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={rapidImportMode === "REPLACE"}
                      onChange={() => setRapidImportMode("REPLACE")}
                      className="accent-[#141519]"
                    />
                    <span>Sostituisci listino attuale (consigliato per nuova festa)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={rapidImportMode === "APPEND"}
                      onChange={() => setRapidImportMode("APPEND")}
                      className="accent-[#141519]"
                    />
                    <span>Aggiungi in coda</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRapidModal(false)}
                    className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
                  >
                    Annulla
                  </button>
                  <button
                    type="button"
                    disabled={!rapidImportText.trim()}
                    onClick={handleExecuteRapidImport}
                    className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs disabled:opacity-40"
                  >
                    Importa Ora ✓
                  </button>
                </div>
              </div>
            ) : (
              (() => {
                const sorted = [...products].sort(
                  (a, b) => (a.code ?? a.cod ?? 9999) - (b.code ?? b.cod ?? 9999),
                );
                let outText = "";
                if (rapidExportFormat === "CSV") {
                  const header = "Codice;Nome;Prezzo;Categoria;Stock";
                  const rows = sorted.map(
                    (p) =>
                      `${(p.code ?? p.cod) || ""};"${p.name.replace(/"/g, '""')}";${p.price.toFixed(
                        2,
                      )};"${(p as any).category?.name || "Cucina"}";${p.stock ?? 999}`,
                  );
                  outText = [header, ...rows].join("\n");
                } else if (rapidExportFormat === "JSON") {
                  outText = JSON.stringify(
                    sorted.map((p) => ({
                      code: (p.code ?? p.cod) || null,
                      name: p.name,
                      price: p.price,
                      category: (p as any).category?.name || "Cucina",
                      stock: p.stock ?? 999,
                    })),
                    null,
                    2,
                  );
                } else {
                  outText = sorted
                    .map((p) => {
                      const cod = p.code ?? p.cod;
                      const cat = (p as any).category?.name || "Cucina";
                      return `${cod ? `${cod}: ` : ""}${p.name} (€ ${p.price.toFixed(2)}) [${cat}]`;
                    })
                    .join("\n");
                }

                return (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-600">Formato:</span>
                      <div className="inline-flex gap-1 bg-slate-100 p-1 rounded-full">
                        {(["TEXT", "CSV", "JSON"] as const).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setRapidExportFormat(fmt)}
                            className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                              rapidExportFormat === fmt
                                ? "bg-[#141519] text-white"
                                : "text-slate-600"
                            }`}
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      readOnly
                      value={outText}
                      className="w-full h-52 p-3.5 rounded-2xl bg-slate-100 font-mono text-xs"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(outText);
                          showToast("Listino copiato negli appunti ✓", "success");
                        }}
                        className="px-5 py-2.5 rounded-full bg-slate-100 hover:bg-[#C8C3FF] text-xs font-extrabold text-[#141519] inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copia Testo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const ext =
                            rapidExportFormat === "CSV"
                              ? "csv"
                              : rapidExportFormat === "JSON"
                              ? "json"
                              : "txt";
                          const blob = new Blob([outText], { type: "text/plain;charset=utf-8" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `listino_${eventName
                            .toLowerCase()
                            .replace(/[^a-z0-9]/g, "_")}.${ext}`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] text-xs font-black inline-flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Scarica File</span>
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Modal Aggiungi Stampante */}
      {showPrinterModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowPrinterModal(null)}
        >
          <div
            className="bg-white rounded-[28px] p-6 max-w-md w-full shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-[#141519]">Configura Stampante</h2>
              <button
                type="button"
                onClick={() => setShowPrinterModal(null)}
                className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-extrabold text-slate-500 block mb-1">
                  Nome Windows/CUPS
                </label>
                <input
                  type="text"
                  value={newPrinter.name}
                  onChange={(e) => setNewPrinter((p) => ({ ...p, name: e.target.value }))}
                  placeholder="es. POS-80"
                  className="w-full h-10 px-3 rounded-xl bg-slate-100 font-bold text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-extrabold text-slate-500 block mb-1">Ruolo</label>
                <select
                  value={newPrinter.role}
                  onChange={(e) => setNewPrinter((p) => ({ ...p, role: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl bg-slate-100 font-bold text-xs"
                >
                  <option value="CASHIER">Scontrino Cassa</option>
                  <option value="KITCHEN">Cucina</option>
                  <option value="BAR">Bar</option>
                  <option value="PREP">Preparazione</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["USB", "NETWORK"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewPrinter((p) => ({ ...p, type: t }))}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                    newPrinter.type === t
                      ? "bg-[#141519] text-white border-[#141519]"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  {t === "USB" ? "USB / Spooler PC" : "Rete LAN (IP:9100)"}
                </button>
              ))}
            </div>

            {newPrinter.type === "USB" ? (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-500">
                  Su Windows e macOS basta inserire sopra il nome della stampante (es.{" "}
                  <strong>POS-80</strong>) lasciando VID/PID vuoti.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="VID hex (opz.)"
                    value={newPrinter.usbVendorId}
                    onChange={(e) => setNewPrinter((p) => ({ ...p, usbVendorId: e.target.value }))}
                    className="h-9 px-3 rounded-xl bg-slate-100 font-mono text-xs"
                  />
                  <input
                    type="text"
                    placeholder="PID hex (opz.)"
                    value={newPrinter.usbProductId}
                    onChange={(e) => setNewPrinter((p) => ({ ...p, usbProductId: e.target.value }))}
                    className="h-9 px-3 rounded-xl bg-slate-100 font-mono text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="192.168.1.200"
                  value={newPrinter.networkHost}
                  onChange={(e) => setNewPrinter((p) => ({ ...p, networkHost: e.target.value }))}
                  className="col-span-2 h-10 px-3 rounded-xl bg-slate-100 font-mono text-xs font-bold"
                />
                <input
                  type="number"
                  value={newPrinter.networkPort}
                  onChange={(e) => setNewPrinter((p) => ({ ...p, networkPort: e.target.value }))}
                  className="h-10 px-3 rounded-xl bg-slate-100 font-mono text-xs font-bold"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPrinterModal(null)}
                className="px-5 py-2.5 rounded-full bg-slate-100 text-slate-700 font-extrabold text-xs"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleAddPrinter}
                className="px-6 py-2.5 rounded-full bg-[#141519] text-[#CCF35A] font-black text-xs"
              >
                Salva Stampante ✓
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
