"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useSocket, ConnectionBadge } from "@/hooks/useSocket";
import {
  ChefHat,
  CheckCircle2,
  Clock,
  RefreshCw,
  ArrowLeft,
  Maximize2,
  Minimize2,
  UtensilsCrossed,
  Loader2,
  History,
  CheckCheck,
} from "lucide-react";

interface KdsOrder {
  id: string;
  orderNumber: number;
  status?: string;
  customerName?: string;
  createdAt: string;
  items: {
    id: string;
    quantity: number;
    variantName?: string;
    note?: string;
    product: {
      id: string;
      name: string;
      category?: { name: string };
    };
  }[];
}

export default function KDSPage() {
  const [orders, setOrders] = useState<KdsOrder[]>([]);
  const [recentCompleted, setRecentCompleted] = useState<KdsOrder[]>([]);
  const [showCompleted, setShowCompleted] = useState(false);
  const [eventId, setEventId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [activeDept, setActiveDept] = useState<string>("TUTTI");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const { status: connStatus, on } = useSocket({ eventId });

  useEffect(() => {
    const onFs = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {}
  };

  const fetchPending = useCallback(async (evId: string) => {
    try {
      const data = await apiFetch(`/orders?eventId=${evId}&status=PENDING`);
      const pending = (Array.isArray(data) ? data : []).filter(
        (o: any) => o.status === "PENDING",
      );
      setOrders(pending);
    } catch (e) {
      console.error("KDS fetchPending error:", e);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const events = await apiFetch("/events");
        if (events?.length) {
          const evId: string = events[0].id;
          setEventId(evId);
          await fetchPending(evId);
        }
      } catch (e) {
        console.error("KDS init error:", e);
      }
    }
    init();
  }, [fetchPending]);

  useEffect(() => {
    const unsubNew = on("new-order", (order: KdsOrder) => {
      // Ignora ordini sospesi o stornati!
      if (!order || order.status === "SUSPENDED" || order.status === "STORNATO") return;
      if (order.items?.length) {
        setOrders((prev) => {
          if (prev.some((o) => o.id === order.id)) return prev;
          return [order, ...prev];
        });
      }
    });

    const unsubStorno = on("order-stornato", (order: any) => {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
    });

    const unsubDone = on("order-completed", (order: any) => {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
    });

    const unsubCleared = on("kds-cleared", () => {
      setOrders([]);
    });

    return () => {
      unsubNew();
      unsubStorno();
      unsubDone();
      unsubCleared();
    };
  }, [on]);

  // Svuota velocemente tutta la coda KDS (segna tutti COMPLETED senza toccare gli incassi!)
  const clearAllKds = async () => {
    if (!eventId || orders.length === 0 || clearingAll) return;
    const ok = window.confirm(
      `Vuoi svuotare tutta la coda Cucina (${orders.length} ordini in attesa)?\nTutti gli ordini verranno segnati come SERVITI e gli incassi resteranno intatti.`,
    );
    if (!ok) return;

    setClearingAll(true);
    try {
      await apiFetch("/orders/ready-all", {
        method: "POST",
        body: JSON.stringify({ eventId }),
      });
      setRecentCompleted((prev) => [...orders.slice(0, 12), ...prev].slice(0, 12));
      setOrders([]);
    } catch (e) {
      console.error("clearAllKds error:", e);
    } finally {
      setClearingAll(false);
    }
  };

  // Marca ordine come PRONTO (usa /ready — NON storna l'incasso!)
  const markReady = async (order: KdsOrder) => {
    setMarkingId(order.id);
    try {
      await apiFetch(`/orders/${order.id}/ready`, { method: "POST" });
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      setRecentCompleted((prev) => [order, ...prev].slice(0, 12));
    } catch (e) {
      console.error("markReady error:", e);
    } finally {
      setMarkingId(null);
    }
  };

  // Reparti dinamici presenti negli ordini attivi
  const departments = Array.from(
    new Set(
      orders.flatMap((o) =>
        o.items.map((i) => i.product?.category?.name || "Cucina"),
      ),
    ),
  );

  const visibleOrders =
    activeDept === "TUTTI"
      ? orders
      : orders
          .map((o) => ({
            ...o,
            items: o.items.filter(
              (i) => (i.product?.category?.name || "Cucina") === activeDept,
            ),
          }))
          .filter((o) => o.items.length > 0);

  return (
    <div className="min-h-screen resto-shell p-2.5 sm:p-4 flex flex-col touch-screen-root">
      {/* Top Dark Bar (Resto Style) */}
      <header className="flex flex-wrap items-center justify-between gap-3 px-2 py-2 mb-2.5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#252831] hover:bg-[#303440] text-white/90 text-xs font-bold border border-white/10 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Cassa
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#CCF35A] text-[#141519] flex items-center justify-center shadow">
              <ChefHat className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-white font-extrabold text-base sm:text-lg tracking-tight leading-none">
                Cucina KDS
              </h1>
              <p className="text-white/50 text-[11px] font-medium mt-0.5">
                Comande in tempo reale
              </p>
            </div>
          </div>
        </div>

        {/* Center Filter Capsule */}
        <div className="flex items-center gap-1.5 bg-[#22242C] border border-white/10 rounded-full p-1 overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => {
              setShowCompleted(false);
              setActiveDept("TUTTI");
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition whitespace-nowrap ${
              !showCompleted && activeDept === "TUTTI"
                ? "bg-[#C8C3FF] text-[#141519]"
                : "text-white/75 hover:text-white"
            }`}
          >
            Tutti ({orders.length})
          </button>
          {departments.map((dept) => (
            <button
              key={dept}
              onClick={() => {
                setShowCompleted(false);
                setActiveDept(dept);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition whitespace-nowrap ${
                !showCompleted && activeDept === dept
                  ? "bg-[#C8C3FF] text-[#141519]"
                  : "text-white/75 hover:text-white"
              }`}
            >
              {dept}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {orders.length > 0 && (
            <button
              onClick={clearAllKds}
              disabled={clearingAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border-rose-400/35 transition whitespace-nowrap disabled:opacity-50"
              title="Segna tutti gli ordini in coda come serviti (senza toccare gli incassi)"
            >
              {clearingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
              <span>Svuota KDS ({orders.length})</span>
            </button>
          )}
          <button
            onClick={() => setShowCompleted((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-extrabold border transition whitespace-nowrap ${
              showCompleted
                ? "bg-[#CCF35A] text-[#141519] border-[#CCF35A]"
                : "bg-[#252831] text-white/90 border-white/10 hover:bg-[#303440]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Serviti ({recentCompleted.length})</span>
          </button>
          <ConnectionBadge status={connStatus} dark />
          {eventId && (
            <button
              onClick={() => fetchPending(eventId)}
              className="w-9 h-9 rounded-full bg-[#252831] hover:bg-[#303440] text-white/85 flex items-center justify-center border border-white/10"
              title="Aggiorna comande"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-full bg-[#252831] hover:bg-[#303440] text-white/85 flex items-center justify-center border border-white/10"
            title="Schermo intero"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Pastel Canvas */}
      <main className="flex-1 resto-canvas rounded-[26px] p-4 sm:p-6 overflow-y-auto touch-scroll shadow-2xl">
        {showCompleted ? (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-[#141519]">
                Ultimi ordini completati in questa sessione
              </h2>
              <button
                onClick={() => setShowCompleted(false)}
                className="px-4 py-2 rounded-full bg-[#141519] text-white text-xs font-bold"
              >
                Torna alla coda attiva
              </button>
            </div>
            {recentCompleted.length === 0 ? (
              <div className="bg-white/75 rounded-3xl p-12 text-center text-slate-500 font-semibold">
                Nessun ordine smarcato di recente.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {recentCompleted.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white/85 rounded-[22px] p-4 border border-black/5 opacity-80 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-xl text-[#141519]">
                        #{order.orderNumber}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-[#95D5F7] text-[#0D2C3D] text-xs font-extrabold">
                        Servito ✓
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-semibold">
                      {order.customerName || "Asporto"}
                    </div>
                    <div className="border-t border-slate-100 pt-2 text-sm space-y-1">
                      {order.items.map((it) => (
                        <div key={it.id} className="font-semibold text-slate-700">
                          {it.quantity}× {it.product?.name}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[55vh] text-center gap-3">
            <div className="w-20 h-20 rounded-3xl bg-white/80 border border-black/5 flex items-center justify-center shadow-sm text-slate-400">
              <UtensilsCrossed className="w-10 h-10" />
            </div>
            <p className="text-2xl font-black text-[#141519] tracking-tight">
              Cucina libera — Nessuna comanda in attesa
            </p>
            <p className="text-sm text-slate-600 max-w-md">
              Non appena una cassa registra un ordine, comparirà automaticamente qui con il timer di preparazione.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
            {visibleOrders.map((order) => (
              <article
                key={order.id}
                className="bg-white rounded-[24px] p-5 border border-black/[0.06] shadow-sm hover:shadow-lg transition-all flex flex-col gap-3.5"
              >
                {/* Header Card */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl font-black text-[#141519] tracking-tight">
                        #{order.orderNumber}
                      </span>
                      <span className="text-xs font-semibold text-slate-400">
                        {new Date(order.createdAt).toLocaleTimeString("it-IT", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {order.customerName && (
                      <span className="inline-block mt-1.5 px-3 py-1 rounded-full bg-[#E6E3FF] text-[#231B6B] text-xs font-extrabold">
                        {order.customerName}
                      </span>
                    )}
                  </div>
                  <WaitTimer since={order.createdAt} />
                </div>

                {/* Items List */}
                <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-[#F7F9FA] rounded-2xl px-3.5 py-2.5 border border-slate-100"
                    >
                      <div className="flex items-baseline gap-2">
                        <span className="inline-flex items-center justify-center min-w-[30px] h-7 px-2 rounded-full bg-[#141519] text-white font-black text-sm">
                          {item.quantity}×
                        </span>
                        <span className="font-extrabold text-[15px] text-[#141519] leading-snug">
                          {item.product?.name}
                        </span>
                      </div>
                      {item.variantName && (
                        <div className="mt-1 ml-9 inline-block px-2.5 py-0.5 rounded-lg bg-[#E4EEF3] text-[#1E3A4C] text-xs font-bold">
                          {item.variantName}
                        </div>
                      )}
                      {item.note && (
                        <div className="mt-1.5 ml-9 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold">
                          Nota: {item.note}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Complete Button */}
                <button
                  onClick={() => markReady(order)}
                  disabled={markingId === order.id}
                  className="mt-1 w-full h-12 rounded-full bg-[#141519] hover:bg-[#23262F] active:scale-[0.98] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-60"
                >
                  {markingId === order.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#CCF35A]" />
                      <span>Aggiornamento...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#CCF35A]" />
                      <span>PRONTO DA SERVIRE</span>
                    </>
                  )}
                </button>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function WaitTimer({ since }: { since: string }) {
  const [minutes, setMinutes] = useState(0);

  useEffect(() => {
    const calc = () => {
      const diff = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 60000));
      setMinutes(diff);
    };
    calc();
    const interval = setInterval(calc, 20000);
    return () => clearInterval(interval);
  }, [since]);

  const badgeStyle =
    minutes >= 10
      ? "bg-[#E77C73] text-white"
      : minutes >= 5
      ? "bg-amber-300 text-amber-950"
      : "bg-[#CCF35A] text-[#1D2804]";

  return (
    <div className={`inline-flex items-center gap-1 text-xs font-extrabold px-3 py-1 rounded-full ${badgeStyle}`}>
      <Clock className="w-3 h-3" />
      <span>{minutes} min</span>
    </div>
  );
}
