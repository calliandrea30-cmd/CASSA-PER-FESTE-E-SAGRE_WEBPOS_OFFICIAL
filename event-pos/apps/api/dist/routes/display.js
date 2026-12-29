"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerDisplayAndScannerRoutes = registerDisplayAndScannerRoutes;
const fs_1 = __importDefault(require("fs"));
const prisma_1 = __importDefault(require("../lib/prisma"));
const displayStore_1 = require("../lib/displayStore");
const displayPage_1 = require("../templates/displayPage");
const scannerPage_1 = require("../templates/scannerPage");
let cachedJsQrSource = null;
function loadJsQrSource() {
    if (cachedJsQrSource !== null)
        return cachedJsQrSource;
    try {
        const p = require.resolve('jsqr/dist/jsQR.js');
        cachedJsQrSource = fs_1.default.readFileSync(p, 'utf8');
        return cachedJsQrSource;
    }
    catch {
        return null;
    }
}
let stationsCache = {
    fetchedAt: 0,
    list: [],
};
async function getActiveStationsMeta() {
    const now = Date.now();
    if (now - stationsCache.fetchedAt < 2500 && stationsCache.list.length > 0) {
        return stationsCache.list;
    }
    try {
        const activeEvent = await prisma_1.default.event.findFirst({
            where: { active: true },
            orderBy: { createdAt: 'desc' },
            include: {
                stations: { orderBy: { createdAt: 'asc' } },
            },
        });
        const list = (activeEvent?.stations || []).map((s) => ({
            id: s.id,
            name: s.name,
            eventId: activeEvent.id,
            eventName: activeEvent.name,
        }));
        stationsCache = { fetchedAt: now, list };
        return list;
    }
    catch {
        return stationsCache.list;
    }
}
async function registerDisplayAndScannerRoutes(fastify, opts) {
    const { httpsPort } = opts;
    // ── Standalone Customer Display Page (Unified 2-in-1 Display + On-Demand QR Cam) ──
    fastify.get('/display', async (_request, reply) => {
        reply
            .header('Content-Type', 'text/html; charset=utf-8')
            .header('Cache-Control', 'no-store');
        return reply.send((0, displayPage_1.renderDisplayPage)(httpsPort));
    });
    // ── Standalone Camera QR Scanner Page (HTTPS live + HTTP photo fallback) ───
    fastify.get('/scanner', async (_request, reply) => {
        reply
            .header('Content-Type', 'text/html; charset=utf-8')
            .header('Cache-Control', 'no-store');
        return reply.send((0, scannerPage_1.renderScannerPage)(httpsPort));
    });
    // ── Offline jsQR Browser Bundle ────────────────────────────────────────────
    fastify.get('/assets/jsqr.js', async (_request, reply) => {
        const src = loadJsQrSource();
        if (!src) {
            return reply.code(404).send('// jsQR bundle not found');
        }
        reply
            .header('Content-Type', 'application/javascript; charset=utf-8')
            .header('Cache-Control', 'public, max-age=86400');
        return reply.send(src);
    });
    // ── Offline QR SVG Generator (for POS Pairing Modal) ───────────────────────
    fastify.get('/api/qr-svg', async (request, reply) => {
        const { text } = request.query;
        const value = (text || '').trim();
        if (!value || value.length > 512) {
            return reply.code(400).send({ error: 'Invalid text parameter' });
        }
        try {
            // eslint-disable-next-line @typescript-eslint/no-var-requires
            const qr = require('qr-image');
            const svg = qr.imageSync(value, { type: 'svg', ec_level: 'M', margin: 2 });
            reply
                .header('Content-Type', 'image/svg+xml; charset=utf-8')
                .header('Cache-Control', 'public, max-age=3600');
            return reply.send(svg);
        }
        catch (err) {
            return reply.code(500).send({ error: err?.message || 'QR generation failed' });
        }
    });
    // ── POS → Server: Push Live Cart / Checkout / Completed Order State ────────
    fastify.post('/api/display/:stationId', async (request, reply) => {
        const { stationId } = request.params;
        const body = (request.body || {});
        if (!stationId) {
            return reply.code(400).send({ error: 'stationId required' });
        }
        const updated = (0, displayStore_1.setDisplayState)(stationId, {
            ...body,
            stationId,
        });
        fastify.io.to(`display:${stationId}`).emit('display-updated', updated);
        return { ok: true, updatedAt: updated.updatedAt };
    });
    // ── Display / Scanner → Server: Poll Merged Stations + Reservation State ───
    fastify.get('/api/display/state', async () => {
        const dbStations = await getActiveStationsMeta();
        const liveMap = new Map();
        for (const s of (0, displayStore_1.getAllDisplayStates)()) {
            liveMap.set(s.stationId, s);
        }
        const merged = [];
        const seen = new Set();
        for (const meta of dbStations) {
            seen.add(meta.id);
            const live = liveMap.get(meta.id);
            if (live) {
                merged.push({
                    ...live,
                    stationName: live.stationName || meta.name,
                    eventId: live.eventId || meta.eventId,
                    eventName: live.eventName || meta.eventName,
                });
            }
            else {
                merged.push({
                    stationId: meta.id,
                    stationName: meta.name,
                    eventId: meta.eventId,
                    eventName: meta.eventName,
                    items: [],
                    subtotal: 0,
                    discount: 0,
                    total: 0,
                    totalPieces: 0,
                    completedOrder: null,
                    updatedAt: 0,
                    lastActiveAt: 0,
                });
            }
        }
        // Also include any live station pushed to memory that wasn't in the DB cache yet
        for (const live of liveMap.values()) {
            if (!seen.has(live.stationId)) {
                merged.push(live);
            }
        }
        return {
            stations: merged,
            reservation: (0, displayStore_1.getScannerReservation)(),
            recentScans: (0, displayStore_1.getRecentScans)().slice(0, 5),
            serverTime: Date.now(),
        };
    });
    // ── POS → Server: Reserve Shared Camera Scanner ("Prenota Scanner") ────────
    fastify.post('/api/scanner/reserve', async (request, reply) => {
        const body = (request.body || {});
        if (!body.stationId) {
            return reply.code(400).send({ error: 'stationId required' });
        }
        const dbStations = await getActiveStationsMeta();
        const matched = dbStations.find((s) => s.id === body.stationId);
        const stationName = body.stationName || matched?.name || 'Cassa';
        const reservation = (0, displayStore_1.reserveScanner)(body.stationId, stationName, body.durationMs || 25000);
        fastify.io.emit('scanner-reservation', reservation);
        return { ok: true, reservation };
    });
    fastify.delete('/api/scanner/reserve', async (request) => {
        const { stationId } = (request.query || {});
        (0, displayStore_1.clearScannerReservation)(stationId);
        fastify.io.emit('scanner-reservation', null);
        return { ok: true };
    });
    // ── Camera Scanner → Server → Target POS (via Socket.IO) ───────────────────
    fastify.post('/api/scanner/scan', async (request, reply) => {
        const body = (request.body || {});
        const normalized = (0, displayStore_1.normalizeProLocoCode)(body.code || '');
        if (!normalized) {
            return reply.code(400).send({ error: 'Codice QR vuoto o non valido' });
        }
        const dbStations = await getActiveStationsMeta();
        const reservation = (0, displayStore_1.getScannerReservation)();
        let targetStationId = body.stationId || '';
        if (!targetStationId && reservation) {
            targetStationId = reservation.stationId;
        }
        if (!targetStationId && dbStations.length === 1) {
            targetStationId = dbStations[0].id;
        }
        if (!targetStationId) {
            return reply.code(400).send({
                error: 'choose_station',
                code: normalized,
            });
        }
        const matchedDb = dbStations.find((s) => s.id === targetStationId);
        const liveState = (0, displayStore_1.getDisplayState)(targetStationId);
        const stationName = matchedDb?.name || liveState?.stationName || 'Cassa';
        const eventId = matchedDb?.eventId || liveState?.eventId;
        const payload = {
            code: normalized,
            rawCode: body.code || normalized,
            stationId: targetStationId,
            stationName,
            ts: Date.now(),
        };
        (0, displayStore_1.recordScan)({
            code: normalized,
            stationId: targetStationId,
            stationName,
            ts: payload.ts,
        });
        (0, displayStore_1.clearScannerReservation)(targetStationId);
        // Single chained .to().emit() guarantees Socket.IO deduplicates if client is in both rooms
        if (eventId) {
            fastify.io.to(`station:${targetStationId}`).to(`event:${eventId}`).emit('scanner-qr-code', payload);
        }
        else {
            fastify.io.to(`station:${targetStationId}`).emit('scanner-qr-code', payload);
        }
        return {
            ok: true,
            ...payload,
        };
    });
}
