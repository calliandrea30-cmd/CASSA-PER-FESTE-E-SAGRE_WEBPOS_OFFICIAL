"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  Loader2,
  Monitor,
  Printer,
  AlertCircle,
  Settings,
  CheckCircle2,
  ArrowRight,
  Wifi,
} from "lucide-react";

export default function SetupPage() {
  const router = useRouter();
  const [stations, setStations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [eventId, setEventId] = useState<string | null>(null);
  const [eventName, setEventName] = useState<string>("Evento");
  const [localPrinterInfo, setLocalPrinterInfo] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      try {
        const events = await apiFetch("/events");
        if (!events?.length) {
          setError("Nessun evento attivo trovato. Configura l'evento dall'Amministrazione.");
          setLoading(false);
          return;
        }

        const ev = events[0];
        setEventId(ev.id);
        setEventName(ev.name || "Evento");

        const stationsData = await apiFetch(`/stations?eventId=${ev.id}`);
        if (!stationsData?.length) {
          setError("Nessuna stazione cassa configurata per questo evento.");
        } else {
          setStations(stationsData);
        }
      } catch (e: any) {
        setError(`Errore di connessione al server: ${e?.message || "Impossibile caricare le stazioni"}`);
      } finally {
        setLoading(false);
      }
    }

    init();

    // Verifica opzionale del Print Agent locale (porta 3002)
    fetch("http://127.0.0.1:3002/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.status === "ok") {
          setLocalPrinterInfo(d.resolvedPrinter ? `Stampante rilevata: ${d.resolvedPrinter}` : "Print Agent locale attivo");
        }
      })
      .catch(() => {});
  }, []);

  const selectStation = (station: any) => {
    if (!eventId) return;
    localStorage.setItem(
      "pos_station",
      JSON.stringify({
        stationId: station.id,
        stationName: station.name,
        eventId,
      }),
    );

    try {
      fetch("http://127.0.0.1:3002/set-station", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stationId: station.id, stationName: station.name }),
      }).catch(() => {});
    } catch {}

    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen resto-shell flex flex-col items-center justify-center gap-4 text-white">
        <div className="w-16 h-16 rounded-3xl bg-[#C8C3FF]/20 border border-[#C8C3FF]/30 flex items-center justify-center">
          <Loader2 className="animate-spin w-8 h-8 text-[#C8C3FF]" />
        </div>
        <p className="text-white/75 font-semibold text-lg">Caricamento postazioni cassa...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen resto-shell p-3 sm:p-5 flex flex-col touch-screen-root">
      {/* Top Dark Bar */}
      <header className="flex items-center justify-between px-3 py-2.5 mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#C8C3FF] to-[#CCF35A] flex items-center justify-center text-[#141519] font-black text-lg shadow">
            S
          </div>
          <div>
            <div className="text-white font-extrabold text-lg tracking-tight leading-none">SagraPOS</div>
            <div className="text-white/50 text-xs font-medium mt-0.5">{eventName}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {localPrinterInfo && (
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#CCF35A]/15 text-[#CCF35A] border border-[#CCF35A]/30 text-xs font-bold">
              <Printer className="w-3.5 h-3.5" />
              {localPrinterInfo}
            </span>
          )}
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#252831] hover:bg-[#2F333F] text-white/90 text-xs font-bold border border-white/10 transition"
          >
            <Settings className="w-3.5 h-3.5" />
            Amministrazione
          </Link>
        </div>
      </header>

      {/* Main Pastel Rounded Canvas */}
      <div className="flex-1 resto-canvas rounded-[28px] p-6 sm:p-10 flex flex-col justify-between shadow-2xl">
        <div className="max-w-4xl mx-auto w-full my-auto">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 border border-black/5 text-xs font-bold text-slate-700 mb-3 shadow-sm">
              <Wifi className="w-3.5 h-3.5 text-indigo-600" />
              Configurazione Postazione Touch
            </span>
            <h1 className="text-3xl sm:text-4xl font-black text-[#141519] tracking-tight">
              Quale Cassa stai usando?
            </h1>
            <p className="text-slate-600 text-sm sm:text-base mt-2 max-w-xl mx-auto">
              Tocca la postazione da assegnare a questo schermo. Gli scontrini verranno indirizzati automaticamente alla stampante di questa cassa.
            </p>
          </div>

          {error ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-rose-200 shadow-sm max-w-lg mx-auto">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-7 h-7" />
              </div>
              <p className="text-lg font-bold text-[#141519] mb-4">{error}</p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => window.location.reload()}
                  className="px-5 py-3 rounded-full bg-[#141519] text-white font-bold text-sm"
                >
                  Riprova
                </button>
                <Link
                  href="/admin"
                  className="px-5 py-3 rounded-full bg-[#C8C3FF] text-[#141519] font-bold text-sm"
                >
                  Apri Admin
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stations.map((station, idx) => (
                <button
                  key={station.id}
                  onClick={() => selectStation(station)}
                  className="group bg-white hover:bg-[#FAF9FF] border-2 border-transparent hover:border-[#ABA3FF] rounded-[24px] p-6 text-left shadow-sm hover:shadow-xl transition-all active:scale-[0.98] flex flex-col justify-between min-h-[168px]"
                >
                  <div className="flex items-start justify-between w-full">
                    <div className="w-12 h-12 rounded-2xl bg-[#E5E2FF] group-hover:bg-[#C8C3FF] text-[#141519] flex items-center justify-center transition-colors">
                      <Monitor className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-[#EEF6CF] text-[#2B3A08] text-xs font-extrabold">
                      Postazione #{idx + 1}
                    </span>
                  </div>

                  <div className="mt-5">
                    <div className="text-xl font-black text-[#141519] tracking-tight flex items-center justify-between">
                      <span>{station.name}</span>
                      <span className="w-9 h-9 rounded-full bg-[#141519] text-white flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      {station.printerConfigs?.length
                        ? `${station.printerConfigs.length} stampante configurata`
                        : "Stampa automatica di sistema"}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <footer className="text-center text-xs text-slate-500 font-medium mt-8">
          La scelta viene memorizzata su questo dispositivo. Puoi cambiarla in ogni momento dalla barra superiore della cassa.
        </footer>
      </div>
    </div>
  );
}
