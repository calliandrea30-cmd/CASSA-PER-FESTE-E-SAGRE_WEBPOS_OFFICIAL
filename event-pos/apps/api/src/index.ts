import fastify from 'fastify';
import cors from '@fastify/cors';
import { Server } from 'socket.io';
import os from 'os';

import prisma from './lib/prisma';
import { ensureLocalTlsCert, getLocalNetworkIPs } from './lib/tlsCert';

import catalogRoutes from './routes/catalog';
import categoryRoutes from './routes/categories';
import userRoutes from './routes/users';
import settingsRoutes from './routes/settings';
import orderRoutes from './routes/orders';
import sessionRoutes from './routes/sessions';
import eventRoutes from './routes/events';
import realtimeRoutes from './routes/realtime';
import printJobRoutes from './routes/print-jobs';
import { registerDisplayAndScannerRoutes } from './routes/display';

const server = fastify({ logger: { level: process.env.LOG_LEVEL || 'info' } });

// ── CORS ──────────────────────────────────────────────────────────────────────
server.register(cors, { origin: true });

// ── Tolerate empty JSON bodies on DELETE / GET ────────────────────────────────
server.addContentTypeParser('application/json', { parseAs: 'string' }, (req, body, defaultDone) => {
  if (!body || (typeof body === 'string' && body.trim().length === 0)) {
    return defaultDone(null, {});
  }
  try {
    const json = JSON.parse(body as string);
    defaultDone(null, json);
  } catch (err: any) {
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
  const { localIPs } = getLocalNetworkIPs();
  return {
    status: 'ok',
    version: '2.0.0',
    localIPs,
    port: parseInt(process.env.PORT || '3001', 10),
    httpsPort,
    httpsActive,
    hostname: os.hostname(),
  };
});



// ── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new Server({
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 20000,
  pingInterval: 10000,
});
server.decorate('io', io);

// ── Routes ────────────────────────────────────────────────────────────────────
server.register(catalogRoutes,  { prefix: '/api' });
server.register(categoryRoutes, { prefix: '/api' });
server.register(userRoutes,     { prefix: '/api' });
server.register(settingsRoutes, { prefix: '/api' });
server.register(orderRoutes,    { prefix: '/api' });
server.register(sessionRoutes,  { prefix: '/api' });
server.register(eventRoutes,    { prefix: '/api' });
server.register(realtimeRoutes, { prefix: '/api' });
server.register(printJobRoutes, { prefix: '/api' });
server.register(registerDisplayAndScannerRoutes, { httpsPort });

// ── Auto-seed: crea evento + stazione + utente di default se il DB è vuoto ───
async function autoSeed() {
  try {
    const eventCount = await prisma.event.count();
    if (eventCount > 0) return; // già inizializzato

    server.log.info('[AutoSeed] Nessun evento trovato. Creo configurazione di default...');

    const event = await prisma.event.create({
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
    await prisma.setting.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });

    server.log.info(`[AutoSeed] ✅ Evento default creato: ${event.id}`);
  } catch (err) {
    server.log.error(`[AutoSeed] Errore durante auto-seed: ${String(err)}`);
  }
}

// ── Socket logic ──────────────────────────────────────────────────────────────
function setupSocketHandlers() {
  io.on('connection', (socket) => {
    server.log.info(`[Socket] Client connesso: ${socket.id}`);

    // Il client si unisce alla stanza del proprio evento per ricevere
    // solo gli aggiornamenti rilevanti.
    socket.on('join-event', (eventId: string) => {
      socket.join(`event:${eventId}`);
      server.log.info(`[Socket] ${socket.id} joined event:${eventId}`);
    });

    socket.on('join-station', (stationId: string) => {
      if (!stationId) return;
      socket.join(`station:${stationId}`);
      server.log.info(`[Socket] ${socket.id} joined station:${stationId}`);
    });

    socket.on('station-online', (data: { stationId?: string; eventId?: string }) => {
      if (data?.stationId) {
        socket.join(`station:${data.stationId}`);
      }
      if (data?.eventId) {
        socket.join(`event:${data.eventId}`);
      }
    });

    // Il print-agent si registra con la propria stationId (supporta entrambi i nomi evento)
    const handlePrintAgentRegister = (data: { stationId?: string; agentId?: string }) => {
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
      await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
      await prisma.$queryRawUnsafe('PRAGMA synchronous = NORMAL;');
      await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
      server.log.info('[SQLite] Modalità WAL + synchronous=NORMAL attivata.');
    } catch (pragmaErr) {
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
      const tls = await ensureLocalTlsCert();
      const httpsServer = fastify({
        logger: { level: process.env.LOG_LEVEL || 'warn' },
        https: { key: tls.key, cert: tls.cert },
      });
      httpsServer.register(cors, { origin: true });
      httpsServer.decorate('io', io);
      httpsServer.get('/health', async () => ({ status: 'ok', https: true, ts: Date.now() }));
      httpsServer.get('/api/server-info', async () => {
        const { localIPs } = getLocalNetworkIPs();
        return {
          status: 'ok',
          version: '2.0.0',
          localIPs,
          port,
          httpsPort,
          httpsActive: true,
          hostname: os.hostname(),
        };
      });
      httpsServer.register(registerDisplayAndScannerRoutes, { httpsPort });
      await httpsServer.listen({ port: httpsPort, host: '0.0.0.0' });
      httpsActive = true;
      server.log.info(`[Boot] HTTPS Camera/Scanner server attivo su porta ${httpsPort}`);
    } catch (httpsErr) {
      server.log.warn(`[Boot] HTTPS companion non avviato: ${String(httpsErr)}`);
    }
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
