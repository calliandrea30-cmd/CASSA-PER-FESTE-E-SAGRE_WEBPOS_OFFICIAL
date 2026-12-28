"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = default_1;
const prisma_1 = __importDefault(require("../lib/prisma"));
const printCache_1 = require("../lib/printCache");
async function default_1(fastify) {
    const getCurrentSession = async (eventId, stationId) => {
        let session = await prisma_1.default.cashSession.findFirst({
            where: { eventId, status: 'OPEN' },
            include: {
                orders: {
                    where: {
                        status: { notIn: ['STORNATO', 'SUSPENDED'] },
                        ...(stationId ? { stationId } : {}),
                    },
                    include: {
                        items: {
                            include: { product: { include: { category: true } } },
                        },
                    },
                },
            },
        });
        if (!session) {
            session = await prisma_1.default.cashSession.create({
                data: { eventId, status: 'OPEN' },
                include: {
                    orders: {
                        include: { items: { include: { product: { include: { category: true } } } } },
                    },
                },
            });
        }
        return session;
    };
    const calculateSessionMetrics = (session) => {
        let totalGross = 0;
        let totalNet = 0;
        let totalDiscount = 0;
        const categoryBreakdown = {};
        const productStats = {};
        const paymentBreakdown = { CASH: 0, CARD: 0 };
        session.orders.forEach((o) => {
            let orderGross = 0;
            o.items.forEach((item) => {
                const itemPrice = Math.round((Number(item.priceAtTime) || 0) * 100) / 100;
                const lineTotal = Math.round(itemPrice * item.quantity * 100) / 100;
                orderGross += lineTotal;
                const catName = item.product.category?.name || 'Generico';
                categoryBreakdown[catName] = Math.round(((categoryBreakdown[catName] ?? 0) + lineTotal) * 100) / 100;
                const prodName = item.variantName
                    ? `${item.product.name} [${item.variantName}]`
                    : item.product.name;
                if (!productStats[prodName])
                    productStats[prodName] = { qty: 0, total: 0 };
                productStats[prodName].qty += item.quantity;
                productStats[prodName].total = Math.round((productStats[prodName].total + lineTotal) * 100) / 100;
            });
            totalGross = Math.round((totalGross + orderGross) * 100) / 100;
            const orderNet = Math.round((Number(o.totalAmount) || 0) * 100) / 100;
            totalNet = Math.round((totalNet + orderNet) * 100) / 100;
            if (o.paymentType && paymentBreakdown[o.paymentType] !== undefined) {
                paymentBreakdown[o.paymentType] = Math.round((paymentBreakdown[o.paymentType] + orderNet) * 100) / 100;
            }
        });
        totalDiscount = Math.max(0, Math.round((totalGross - totalNet) * 100) / 100);
        return {
            id: session.id,
            openedAt: session.openedAt,
            initialCash: Math.round((Number(session.initialCash) || 0) * 100) / 100,
            orderCount: session.orders.length,
            totalGross: Math.round(totalGross * 100) / 100,
            totalNet: Math.round(totalNet * 100) / 100,
            totalDiscount,
            paymentBreakdown,
            categoryBreakdown,
            productStats,
        };
    };
    // ── GET /sessions/current ─────────────────────────────────────────────────
    fastify.get('/sessions/current', async (request, reply) => {
        const { eventId, stationId } = request.query;
        if (!eventId)
            return reply.code(400).send({ error: 'eventId required' });
        const session = await getCurrentSession(eventId, stationId || undefined);
        return calculateSessionMetrics(session);
    });
    // ── POST /sessions/print-x ────────────────────────────────────────────────
    fastify.post('/sessions/print-x', async (request, reply) => {
        const { eventId, initialCash = 0 } = request.body;
        if (!eventId)
            return reply.code(400).send({ error: 'eventId required' });
        const session = await getCurrentSession(eventId);
        const metrics = calculateSessionMetrics(session);
        metrics.initialCash = Number(initialCash);
        const [settings, printerConfigs] = await Promise.all([
            (0, printCache_1.getCachedSettings)(),
            (0, printCache_1.getCachedPrintersForEvent)(eventId),
        ]);
        const printJob = await prisma_1.default.printJob.create({
            data: {
                orderId: 'REPORT-X',
                printerId: 'CASHIER',
                payload: JSON.stringify({ type: 'REPORT_X', reportData: metrics, settings, printerConfigs }),
            },
        });
        // Emetti il job ai print-agent connessi
        const rooms = fastify.io.sockets.adapter.rooms;
        if (rooms.has('print-agents')) {
            fastify.io.to('print-agents').emit('print-job', printJob);
        }
        else {
            fastify.io.emit('print-job', printJob);
        }
        // Se nessun agent connesso, il job è in DB con status QUEUED.
        return { status: 'ok' };
    });
    // ── POST /sessions/close ──────────────────────────────────────────────────
    fastify.post('/sessions/close', async (request, reply) => {
        const { eventId, initialCash = 0 } = request.body; // ← BUG FIX: initialCash era undefined
        if (!eventId)
            return reply.code(400).send({ error: 'eventId required' });
        const session = await getCurrentSession(eventId);
        const metrics = calculateSessionMetrics(session);
        metrics.initialCash = Number(initialCash);
        // Chiudi la sessione
        await prisma_1.default.cashSession.update({
            where: { id: session.id },
            data: {
                status: 'CLOSED',
                closedAt: new Date(),
                initialCash: Number(initialCash), // ← BUG FIX: ora è definita
            },
        });
        // Stampa Z
        const [settings, printerConfigs] = await Promise.all([
            (0, printCache_1.getCachedSettings)(),
            (0, printCache_1.getCachedPrintersForEvent)(eventId),
        ]);
        const printJob = await prisma_1.default.printJob.create({
            data: {
                orderId: 'REPORT-Z',
                printerId: 'CASHIER',
                payload: JSON.stringify({ type: 'REPORT_Z', reportData: metrics, settings, printerConfigs }),
            },
        });
        // Emetti il job ai print-agent connessi
        const rooms2 = fastify.io.sockets.adapter.rooms;
        if (rooms2.has('print-agents')) {
            fastify.io.to('print-agents').emit('print-job', printJob);
        }
        else {
            fastify.io.emit('print-job', printJob);
        }
        // Apri nuova sessione
        await prisma_1.default.cashSession.create({ data: { eventId, status: 'OPEN' } });
        return { status: 'closed', metrics };
    });
}
