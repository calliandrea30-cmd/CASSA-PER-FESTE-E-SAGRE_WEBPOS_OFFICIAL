import { FastifyInstance } from 'fastify';
import crypto from 'crypto';
import prisma from '../lib/prisma';
import { getCachedSettings, getCachedPrintersForEvent } from '../lib/printCache';

export default async function (fastify: FastifyInstance) {

  // ── GET /orders/suspended ─────────────────────────────────────────────────
  fastify.get('/orders/suspended', async (request: any, reply) => {
    const { eventId, stationId } = request.query;
    if (!eventId) return reply.code(400).send({ error: 'eventId required' });

    // Se stationId è specificato, mostra solo i sospesi di quella cassa.
    // Senza stationId mostra tutti (utile per l'admin).
    const where: any = { eventId, status: 'SUSPENDED' };
    if (stationId) where.stationId = stationId;

    return prisma.order.findMany({
      where,
      include: { items: { include: { product: { include: { category: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  });

  // ── DELETE /orders/:id ────────────────────────────────────────────────────
  fastify.delete('/orders/:id', async (request: any, reply) => {
    const { id } = request.params;
    try {
      await prisma.order.delete({ where: { id } });
      return { ok: true };
    } catch (e: any) {
      return reply.code(404).send({ error: 'Order not found' });
    }
  });

  // ── POST /orders/:id/reprint ──────────────────────────────────────────────
  fastify.post('/orders/:id/reprint', async (request: any, reply) => {
    const { id } = request.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
              },
            },
          },
        },
      },
    });
    if (!order) return reply.code(404).send({ error: 'Order not found' });

    const settings = await getCachedSettings();
    const printerConfigs = await getCachedPrintersForEvent(order.eventId);
    const printJob = await prisma.printJob.create({
      data: {
        orderId: order.id,
        stationId: order.stationId,
        printerId: 'CASHIER',
        payload: JSON.stringify({ ...order, isReprint: true, settings, printerConfigs }),
      },
    });

    // Invia alla stanza del print-agent di quella stazione, oppure broadcast
    const room = `print-agent:${order.stationId}`;
    const rooms = fastify.io.sockets.adapter.rooms;
    if (rooms.has(room)) {
      fastify.io.to(room).emit('print-job', printJob);
    } else {
      fastify.io.emit('print-job', printJob); // fallback broadcast
    }

    return { ok: true };
  });

  // ── POST /orders/:id/reprint-item/:itemId ─────────────────────────────────
  fastify.post('/orders/:id/reprint-item/:itemId', async (request: any, reply) => {
    const { id, itemId } = request.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          where: { id: itemId },
          include: {
            product: {
              include: {
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
              },
            },
          },
        },
      },
    });
    if (!order) return reply.code(404).send({ error: 'Order not found' });

    const settings = await getCachedSettings();
    const printerConfigs = await getCachedPrintersForEvent(order.eventId);
    const printJob = await prisma.printJob.create({
      data: {
        orderId: order.id,
        stationId: order.stationId,
        printerId: 'CASHIER',
        payload: JSON.stringify({ ...order, isReprint: true, settings, isSingleItemReprint: true, printerConfigs }),
      },
    });

    const room = `print-agent:${order.stationId}`;
    const rooms = fastify.io.sockets.adapter.rooms;
    if (rooms.has(room)) {
      fastify.io.to(room).emit('print-job', printJob);
    } else {
      fastify.io.emit('print-job', printJob);
    }

    return { ok: true };
  });

  // ── POST /orders/:id/storno ───────────────────────────────────────────────
  fastify.post('/orders/:id/storno', async (request: any, reply) => {
    const { id } = request.params;

    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) return reply.code(404).send({ error: 'Order not found' });
    if (existing.status === 'STORNATO') {
      return reply.code(409).send({ error: 'Ordine già stornato' });
    }

    const order = await prisma.order.update({
      where: { id },
      data: { status: 'STORNATO' },
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
              },
            },
          },
        },
      },
    });

    const settings = await getCachedSettings();
    const printerConfigs = await getCachedPrintersForEvent(order.eventId);

    // Stampa storno solo se l'ordine era già completato (non sospeso)
    if (existing.status !== 'SUSPENDED') {
      const printJob = await prisma.printJob.create({
        data: {
          orderId: order.id,
          stationId: order.stationId,
          printerId: 'CASHIER',
          payload: JSON.stringify({ type: 'STORNO', order, settings, printerConfigs }),
        },
      });
      const room = `print-agent:${order.stationId}`;
      const rooms = fastify.io.sockets.adapter.rooms;
      if (rooms.has(room)) {
        fastify.io.to(room).emit('print-job', printJob);
      } else {
        fastify.io.emit('print-job', printJob);
      }
    }

    fastify.io.to(`event:${order.eventId}`).emit('order-stornato', order);
    return order;
  });

  // ── POST /orders/:id/ready (Segna ordine PRONTO in Cucina KDS senza stornare!) ──
  fastify.post('/orders/:id/ready', async (request: any, reply) => {
    const { id } = request.params;
    const existing = await prisma.order.findUnique({ where: { id } });
    if (!existing) return reply.code(404).send({ error: 'Order not found' });

    const updated = await prisma.order.update({
      where: { id },
      data: { status: 'COMPLETED' },
      include: {
        items: {
          include: {
            product: { include: { category: true } },
          },
        },
      },
    });

    fastify.io.to(`event:${updated.eventId}`).emit('order-completed', updated);
    return updated;
  });

  // ── POST /orders/ready-all (Svuota velocemente la coda KDS senza stornare gli incassi) ──
  fastify.post('/orders/ready-all', async (request: any, reply) => {
    const { eventId } = (request.body || {}) as { eventId?: string };
    if (!eventId) return reply.code(400).send({ error: 'eventId required' });

    const result = await prisma.order.updateMany({
      where: { eventId, status: 'PENDING' },
      data: { status: 'COMPLETED' },
    });

    fastify.io.to(`event:${eventId}`).emit('kds-cleared', { eventId, count: result.count });
    return { ok: true, count: result.count };
  });

  // ── POST /orders ──────────────────────────────────────────────────────────
  fastify.post('/orders', async (request, reply) => {
    const {
      eventId, stationId, userId, items,
      paymentType, customerName,
      status = 'PENDING',
      discount = 0,
    } = request.body as any;

    if (!eventId || !stationId || !userId || !Array.isArray(items) || items.length === 0) {
      return reply.code(400).send({ error: 'eventId, stationId, userId e items sono obbligatori' });
    }

    try {
      // ── Calcolo orderNumber atomico e progressivo ─────────────────────────
      // Usiamo una transazione per garantire assenza di duplicati anche sotto carico.
      const order = await prisma.$transaction(async (tx) => {
        // Trova o crea la sessione aperta
        let activeSession = await tx.cashSession.findFirst({
          where: { eventId, status: 'OPEN' },
        });
        if (!activeSession) {
          activeSession = await tx.cashSession.create({
            data: { eventId, status: 'OPEN' },
          });
        }

        // Numero ordine = max nella sessione corrente + 1 (atomico dentro la transazione)
        const lastOrder = await tx.order.findFirst({
          where: { sessionId: activeSession.id },
          orderBy: { orderNumber: 'desc' },
          select: { orderNumber: true },
        });
        const orderNumber = (lastOrder?.orderNumber ?? 0) + 1;

        const parsedDiscount = Math.round((Number(discount) || 0) * 100) / 100;
        const grossCalculated = items.reduce(
          (sum: number, item: any) => sum + (Math.round((Number(item.price) || 0) * 100) / 100) * item.quantity,
          0,
        );
        const totalAmount = Math.max(0, Math.round((grossCalculated - parsedDiscount) * 100) / 100);

        // Crea ordine
        const newOrder = await tx.order.create({
          data: {
            eventId,
            stationId,
            userId,
            status,
            customerName: customerName || null,
            paymentType: status === 'SUSPENDED' ? null : paymentType,
            sessionId: activeSession.id,
            totalAmount,
            discount: parsedDiscount,
            orderNumber,
            items: {
              create: items.map((item: any) => ({
                productId: item.productId,
                variantId: item.variantId || null,
                variantName: item.variantName || null,
                note: item.note || null,
                quantity: item.quantity,
                priceAtTime: Math.round((Number(item.price) || 0) * 100) / 100,
              })),
            },
          },
          include: {
            items: {
              include: {
                product: {
                  include: {
                    category: true,
                    comboItems: { include: { component: { include: { category: true } } } },
                  },
                },
              },
            },
          },
        });

        // Decrementa stock e incrementa popolarità (solo per ordini reali, non sospesi)
        if (status !== 'SUSPENDED') {
          await Promise.all(
            items.map((item: any) =>
              tx.product.update({
                where: { id: item.productId },
                data: {
                  stock: { decrement: item.quantity },
                  popularity: { increment: item.quantity },
                },
              }),
            ),
          );
        }

        return newOrder;
      });

      // ── Stampa ultra-rapida e notifiche real-time ─────────────────────────
      if (status === 'SUSPENDED') {
        fastify.io.to(`event:${eventId}`).emit('suspended-order-updated', order);
      } else {
        const [settings, printerConfigs] = await Promise.all([
          getCachedSettings(),
          getCachedPrintersForEvent(eventId),
        ]);
        const payloadStr = JSON.stringify({ ...order, settings, printerConfigs });
        const cashierJobId = crypto.randomUUID();
        const cashierJob = {
          id: cashierJobId,
          orderId: order.id,
          stationId,
          printerId: 'CASHIER',
          status: 'QUEUED',
          payload: payloadStr,
        };

        // 1. Emetti SUBITO il job di stampa al print-agent prima di qualsiasi altra operazione
        const rooms = fastify.io.sockets.adapter.rooms;
        if (stationId && rooms.has(`print-agent:${stationId}`)) {
          fastify.io.to(`print-agent:${stationId}`).emit('print-job', cashierJob);
        } else if (rooms.has('print-agents')) {
          fastify.io.to('print-agents').emit('print-job', cashierJob);
        } else {
          fastify.io.emit('print-job', cashierJob);
        }

        let kitchenJobId: string | null = null;
        if (settings?.printToDepartments) {
          kitchenJobId = crypto.randomUUID();
          const kitchenJob = {
            id: kitchenJobId,
            orderId: order.id,
            stationId,
            printerId: 'KITCHEN',
            status: 'QUEUED',
            payload: payloadStr,
          };
          if (rooms.has('print-agents')) {
            fastify.io.to('print-agents').emit('print-job', kitchenJob);
          } else {
            fastify.io.emit('print-job', kitchenJob);
          }
        }

        // 2. Notifica client POS e KDS
        fastify.io.to(`event:${eventId}`).emit('new-order', order);

        // 3. Salva i PrintJob su SQLite in background (zero attesa per il cassiere!)
        setImmediate(() => {
          prisma.printJob.create({
            data: {
              id: cashierJobId,
              orderId: order.id,
              stationId,
              printerId: 'CASHIER',
              payload: payloadStr,
            },
          }).catch((err) => fastify.log.warn(`[PrintJob Persist] ${err?.message}`));

          if (kitchenJobId) {
            prisma.printJob.create({
              data: {
                id: kitchenJobId,
                orderId: order.id,
                stationId,
                printerId: 'KITCHEN',
                payload: payloadStr,
              },
            }).catch((err) => fastify.log.warn(`[PrintJob Kitchen Persist] ${err?.message}`));
          }
        });
      }

      return reply.code(201).send(order);
    } catch (e: any) {
      fastify.log.error(e);
      return reply.code(500).send({ error: 'Creazione ordine fallita', detail: e?.message });
    }
  });

  // ── GET /orders ───────────────────────────────────────────────────────────
  fastify.get('/orders', async (request, reply) => {
    const { eventId, date, status } = request.query as { eventId: string; date?: string; status?: string };
    if (!eventId) return reply.code(400).send({ error: 'eventId required' });

    const where: any = { eventId };
    if (status) {
      where.status = status;
    } else {
      where.status = { not: 'SUSPENDED' };
    }
    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(date);
      end.setHours(23, 59, 59, 999);
      where.createdAt = { gte: start, lte: end };
    }

    return prisma.order.findMany({
      where,
      include: {
        items: {
          include: {
            product: {
              include: {
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  });
}
