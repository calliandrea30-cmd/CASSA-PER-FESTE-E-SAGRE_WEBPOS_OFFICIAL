"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const socket_io_1 = require("socket.io");
const os_1 = __importDefault(require("os"));
const prisma_1 = __importDefault(require("./lib/prisma"));
const tlsCert_1 = require("./lib/tlsCert");
const catalog_1 = __importDefault(require("./routes/catalog"));
const categories_1 = __importDefault(require("./routes/categories"));
const users_1 = __importDefault(require("./routes/users"));
const settings_1 = __importDefault(require("./routes/settings"));
const orders_1 = __importDefault(require("./routes/orders"));
const sessions_1 = __importDefault(require("./routes/sessions"));
const events_1 = __importDefault(require("./routes/events"));
const realtime_1 = __importDefault(require("./routes/realtime"));
const print_jobs_1 = __importDefault(require("./routes/print-jobs"));
const display_1 = require("./routes/display");
const server = (0, fastify_1.default)({ logger: { level: process.env.LOG_LEVEL || 'info' } });
// ── CORS ──────────────────────────────────────────────────────────────────────
server.register(cors_1.default, { origin: true });
// ── Tolerate empty JSON bodies on DELETE / GET ────────────────────────────────
server.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, defaultDone) => {
    if (!body || (typeof body === 'string' && body.trim().length === 0)) {
        return defaultDone(null, {});
    }
    try {
        const json = JSON.parse(body);
        defaultDone(null, json);
    }
    catch (err) {
        err.statusCode = 400;
        defaultDone(err, undefined);
    }
});
// ── Health check ──────────────────────────────────────────────────────────────
server.get('/health', async () => ({ status: 'ok', ts: Date.now() }));
const httpsPort = parseInt(process.env.HTTPS_PORT || '3443', 10);
let httpsActive = false;
// ── Server Info (usato dal launcher e dal modal Display/Scanner per rilevare IP locale) ──
server.get('/api/server-info', async () => {
    const { localIPs } = (0, tlsCert_1.getLocalNetworkIPs)();
    return {
        status: 'ok',
        version: '2.0.0',
        localIPs,
        port: parseInt(process.env.PORT || '3001', 10),
        httpsPort,
        httpsActive,
        hostname: os_1.default.hostname(),
    };
});
// ── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new socket_io_1.Server({
    cors: { origin: '*', methods: ['GET', 'POST'] },
    pingTimeout: 20000,
    pingInterval: 10000,
});
server.decorate('io', io);
// ── Routes ────────────────────────────────────────────────────────────────────
server.register(catalog_1.default, { prefix: '/api' });
server.register(categories_1.default, { prefix: '/api' });
server.register(users_1.default, { prefix: '/api' });
server.register(settings_1.default, { prefix: '/api' });
server.register(orders_1.default, { prefix: '/api' });
server.register(sessions_1.default, { prefix: '/api' });
server.register(events_1.default, { prefix: '/api' });
server.register(realtime_1.default, { prefix: '/api' });
server.register(print_jobs_1.default, { prefix: '/api' });
server.register(display_1.registerDisplayAndScannerRoutes, { httpsPort });
// ── Auto-seed: crea evento + stazione + utente di default se il DB è vuoto ───
async function autoSeed() {
    try {
        const eventCount = await prisma_1.default.event.count();
        if (eventCount > 0)
            return; // già inizializzato
        server.log.info('[AutoSeed] Nessun evento trovato. Creo configurazione di default...');
        const event = await prisma_1.default.event.create({
            data: {
                name: 'Evento Default',
                active: true,
                stations: {
                    create: [{ name: 'Cassa 1', status: 'ONLINE' }],
                },
                users: {
                    create: [{ username: 'admin', password: 'admin', pin: '1234', role: 'ADMIN' }],
                },
                categories: {
                    create: [
                        { name: 'Bar', orderIndex: 0 },
                        { name: 'Cucina', orderIndex: 1 },
                    ],
                },
            },
        });
        // Impostazioni di default
        await prisma_1.default.setting.upsert({
            where: { id: 'default' },
            update: {},
            create: { id: 'default' },
        });
        server.log.info(`[AutoSeed] ✅ Evento default creato: ${event.id}`);
    }
    catch (err) {
        server.log.error(`[AutoSeed] Errore durante auto-seed: ${String(err)}`);
    }
}
// ── Socket logic ──────────────────────────────────────────────────────────────
function setupSocketHandlers() {
    io.on('connection', (socket) => {
        server.log.info(`[Socket] Client connesso: ${socket.id}`);
        // Il client si unisce alla stanza del proprio evento per ricevere
        // solo gli aggiornamenti rilevanti.
        socket.on('join-event', (eventId) => {
            socket.join(`event:${eventId}`);
            server.log.info(`[Socket] ${socket.id} joined event:${eventId}`);
        });
        socket.on('join-station', (stationId) => {
            if (!stationId)
                return;
            socket.join(`station:${stationId}`);
            server.log.info(`[Socket] ${socket.id} joined station:${stationId}`);
        });
        socket.on('station-online', (data) => {
            if (data?.stationId) {
                socket.join(`station:${data.stationId}`);
            }
            if (data?.eventId) {
                socket.join(`event:${data.eventId}`);
            }
        });
        // Il print-agent si registra con la propria stationId (supporta entrambi i nomi evento)
        const handlePrintAgentRegister = (data) => {
            const stationId = data?.stationId || '';
            if (stationId) {
                socket.join(`print-agent:${stationId}`);
            }
            socket.join('print-agents'); // stanza globale per stampe broadcast
            server.log.info(`[Socket] Print agent ${data?.agentId || socket.id} registrato per stazione "${stationId || 'broadcast'}"`);
            socket.emit('print-agent-ack', { ok: true, stationId });
        };
        socket.on('print-agent-register', handlePrintAgentRegister);
        socket.on('register-print-agent', handlePrintAgentRegister);
        socket.on('disconnect', (reason) => {
            server.log.info(`[Socket] Client disconnesso: ${socket.id} (${reason})`);
        });
    });
}
// ── Boot ─────────────────────────────────────────────────────────────────────
const start = async () => {
    try {
        // Attiva SQLite WAL + synchronous NORMAL per azzerare la latenza di commit su Windows NTFS
        try {
            await prisma_1.default.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
            await prisma_1.default.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
            await prisma_1.default.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
            server.log.info('[SQLite] Modalità WAL + synchronous=NORMAL attivata.');
        }
        catch (pragmaErr) {
            server.log.warn(`[SQLite] Impossibile impostare PRAGMA WAL: ${String(pragmaErr)}`);
        }
        const port = parseInt(process.env.PORT || '3001', 10);
        setupSocketHandlers();
        await server.listen({ port, host: '0.0.0.0' });
        server.log.info('Listen resolved!');
        io.attach(server.server);
        await autoSeed();
        server.log.info(`[Boot] API server in ascolto su porta ${port}`);
        // Avvia server HTTPS locale companion per accesso fotocamera QR su iPad/smartphone
        try {
            const tls = await (0, tlsCert_1.ensureLocalTlsCert)();
            const httpsServer = (0, fastify_1.default)({
                logger: { level: process.env.LOG_LEVEL || 'warn' },
                https: { key: tls.key, cert: tls.cert },
            });
            httpsServer.register(cors_1.default, { origin: true });
            httpsServer.decorate('io', io);
            httpsServer.get('/health', async () => ({ status: 'ok', https: true, ts: Date.now() }));
            httpsServer.get('/api/server-info', async () => {
                const { localIPs } = (0, tlsCert_1.getLocalNetworkIPs)();
                return {
                    status: 'ok',
                    version: '2.0.0',
                    localIPs,
                    port,
                    httpsPort,
                    httpsActive: true,
                    hostname: os_1.default.hostname(),
                };
            });
            httpsServer.register(display_1.registerDisplayAndScannerRoutes, { httpsPort });
            await httpsServer.listen({ port: httpsPort, host: '0.0.0.0' });
            httpsActive = true;
            server.log.info(`[Boot] HTTPS Camera/Scanner server attivo su porta ${httpsPort}`);
        }
        catch (httpsErr) {
            server.log.warn(`[Boot] HTTPS companion non avviato: ${String(httpsErr)}`);
        }
    }
    catch (err) {
        server.log.error(err);
        process.exit(1);
    }
};
start();
