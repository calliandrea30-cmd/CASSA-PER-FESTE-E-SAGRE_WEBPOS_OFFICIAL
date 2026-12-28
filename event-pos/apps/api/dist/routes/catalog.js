"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = default_1;
const prisma_1 = __importDefault(require("../lib/prisma"));
async function default_1(fastify) {
    // ── GET /categories ───────────────────────────────────────────────────────
    fastify.get('/categories', async (request, reply) => {
        const { eventId } = request.query;
        if (!eventId)
            return reply.code(400).send({ error: 'eventId required' });
        return prisma_1.default.category.findMany({
            where: { eventId },
            orderBy: { orderIndex: 'asc' },
        });
    });
    // ── GET /products ─────────────────────────────────────────────────────────
    fastify.get('/products', async (request, reply) => {
        const { eventId, all } = request.query;
        if (!eventId)
            return reply.code(400).send({ error: 'eventId required' });
        const where = { eventId, deleted: false };
        if (all !== 'true')
            where.available = true;
        const list = await prisma_1.default.product.findMany({
            where,
            include: {
                variants: true,
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
            },
            orderBy: [
                { category: { orderIndex: 'asc' } },
                { name: 'asc' },
            ],
        });
        // Ordina i prodotti: prima quelli con codice numerico crescente (1..63), poi gli altri
        const sorted = [...list].sort((a, b) => {
            const codeA = a.code ?? 9999;
            const codeB = b.code ?? 9999;
            if (codeA !== codeB)
                return codeA - codeB;
            return a.name.localeCompare(b.name);
        });
        // Aggiungi alias 'cod' per massima compatibilità con il menù del sito
        return sorted.map(p => ({ ...p, cod: p.code }));
    });
    // ── PUT /products/:id ─────────────────────────────────────────────────────
    fastify.put('/products/:id', async (request, reply) => {
        const { id } = request.params;
        const { name, categoryId, price, stock, available, variants, isCombo, comboItems, code, cod } = request.body;
        const current = await prisma_1.default.product.findUnique({ where: { id } });
        if (!current)
            return reply.code(404).send({ error: 'Prodotto non trovato' });
        // Gestione e validazione del codice articolo (1..63)
        const rawCode = code !== undefined ? code : cod;
        let parsedCode = null;
        if (rawCode !== undefined && rawCode !== null && rawCode !== '') {
            parsedCode = parseInt(rawCode, 10);
            if (isNaN(parsedCode) || parsedCode < 1 || parsedCode > 63) {
                return reply.code(400).send({ error: 'Il codice prodotto deve essere un numero intero compreso tra 1 e 63' });
            }
            // Controllo univocità codice per l'evento attivo
            const duplicate = await prisma_1.default.product.findFirst({
                where: {
                    eventId: current.eventId,
                    code: parsedCode,
                    id: { not: id },
                    deleted: false,
                },
            });
            if (duplicate) {
                return reply.code(400).send({
                    error: `Il codice ${parsedCode} è già utilizzato dal prodotto "${duplicate.name}"`,
                });
            }
        }
        const updatedProduct = await prisma_1.default.product.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(categoryId !== undefined && { categoryId }),
                ...(price !== undefined && { price: Math.round(parseFloat(price) * 100) / 100 }),
                ...(stock !== undefined && { stock: parseInt(stock) }),
                ...(available !== undefined && { available }),
                ...(isCombo !== undefined && { isCombo: Boolean(isCombo) }),
                ...(rawCode !== undefined && { code: parsedCode }),
            },
        });
        if (variants !== undefined && Array.isArray(variants)) {
            await prisma_1.default.productVariant.deleteMany({ where: { productId: id } });
            if (variants.length > 0) {
                await prisma_1.default.productVariant.createMany({
                    data: variants.map((v) => ({
                        productId: id,
                        name: v.name,
                        priceDelta: Math.round(parseFloat(v.priceDelta || 0) * 100) / 100,
                    })),
                });
            }
        }
        if (isCombo && comboItems !== undefined && Array.isArray(comboItems)) {
            await prisma_1.default.comboItem.deleteMany({ where: { comboId: id } });
            if (comboItems.length > 0) {
                await prisma_1.default.comboItem.createMany({
                    data: comboItems.map((ci) => ({
                        comboId: id,
                        componentId: ci.componentId,
                        quantity: parseInt(ci.quantity) || 1,
                    })),
                });
            }
        }
        else if (!isCombo) {
            await prisma_1.default.comboItem.deleteMany({ where: { comboId: id } });
        }
        const fullProduct = await prisma_1.default.product.findUnique({
            where: { id },
            include: {
                variants: true,
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
            },
        });
        const enriched = fullProduct ? { ...fullProduct, cod: fullProduct.code } : updatedProduct;
        fastify.io.to(`event:${updatedProduct.eventId}`).emit('product-updated', {
            productId: id,
            stock: updatedProduct.stock,
            available: updatedProduct.available,
            name: updatedProduct.name,
            price: updatedProduct.price,
            code: updatedProduct.code,
            cod: updatedProduct.code,
        });
        return enriched;
    });
    // ── DELETE /products/:id ──────────────────────────────────────────────────
    fastify.delete('/products/:id', async (request, reply) => {
        const { id } = request.params;
        const product = await prisma_1.default.product.findUnique({ where: { id }, select: { eventId: true, name: true } });
        if (!product)
            return reply.code(404).send({ error: 'Prodotto non trovato' });
        try {
            // Prova eliminazione fisica se il prodotto non ha referenze bloccanti in ordini
            await prisma_1.default.product.delete({ where: { id } });
        }
        catch {
            // Se è presente nello storico degli ordini (vincolo Foreign Key), esegui soft-delete:
            // impostiamo deleted: true e azzeriamo code (così il codice 1..63 torna subito libero!)
            await prisma_1.default.product.update({
                where: { id },
                data: {
                    deleted: true,
                    available: false,
                    code: null,
                },
            });
        }
        fastify.io.to(`event:${product.eventId}`).emit('product-deleted', { productId: id });
        return reply.code(200).send({ success: true, message: `Prodotto "${product.name}" rimosso dal catalogo` });
    });
    // ── POST /products ────────────────────────────────────────────────────────
    fastify.post('/products', async (request, reply) => {
        const { eventId, categoryId, name, price, stock, variants, isCombo, comboItems, code, cod } = request.body;
        if (!eventId || !name)
            return reply.code(400).send({ error: 'eventId e name required' });
        // Gestione e validazione del codice articolo (1..63)
        const rawCode = code !== undefined ? code : cod;
        let parsedCode = null;
        if (rawCode !== undefined && rawCode !== null && rawCode !== '') {
            parsedCode = parseInt(rawCode, 10);
            if (isNaN(parsedCode) || parsedCode < 1 || parsedCode > 63) {
                return reply.code(400).send({ error: 'Il codice prodotto deve essere un numero intero compreso tra 1 e 63' });
            }
            // Controllo univocità codice per l'evento attivo
            const duplicate = await prisma_1.default.product.findFirst({
                where: {
                    eventId,
                    code: parsedCode,
                    deleted: false,
                },
            });
            if (duplicate) {
                return reply.code(400).send({
                    error: `Il codice ${parsedCode} è già utilizzato dal prodotto "${duplicate.name}"`,
                });
            }
        }
        let cid = categoryId;
        if (!cid) {
            const cat = await prisma_1.default.category.findFirst({ where: { eventId } });
            if (!cat)
                return reply.code(400).send({ error: 'Nessuna categoria disponibile per questo evento' });
            cid = cat.id;
        }
        const product = await prisma_1.default.product.create({
            data: {
                eventId,
                categoryId: cid,
                name,
                code: parsedCode,
                price: Math.round((parseFloat(price) || 0) * 100) / 100,
                stock: parseInt(stock) ?? 999,
                isCombo: Boolean(isCombo),
                comboItems: isCombo && comboItems?.length > 0
                    ? { create: comboItems.map((ci) => ({ componentId: ci.componentId, quantity: parseInt(ci.quantity) || 1 })) }
                    : undefined,
                variants: variants?.length > 0
                    ? { create: variants.map((v) => ({ name: v.name, priceDelta: Math.round(parseFloat(v.priceDelta || 0) * 100) / 100 })) }
                    : undefined,
            },
            include: {
                variants: true,
                category: true,
                comboItems: { include: { component: { include: { category: true } } } },
            },
        });
        const enriched = { ...product, cod: product.code };
        fastify.io.to(`event:${eventId}`).emit('new-product', enriched);
        return reply.code(201).send(enriched);
    });
    // ── POST /products/bulk ───────────────────────────────────────────────────
    fastify.post('/products/bulk', async (request, reply) => {
        const { eventId, products } = request.body;
        if (!eventId || !Array.isArray(products)) {
            return reply.code(400).send({ error: 'eventId e products[] required' });
        }
        const created = [];
        for (const p of products) {
            let cid = p.categoryId;
            if (!cid && p.categoryName) {
                let cat = await prisma_1.default.category.findFirst({ where: { eventId, name: p.categoryName } });
                if (!cat) {
                    cat = await prisma_1.default.category.create({
                        data: { eventId, name: p.categoryName, orderIndex: 0 },
                    });
                }
                cid = cat.id;
            }
            if (!cid) {
                let cat = await prisma_1.default.category.findFirst({ where: { eventId } });
                if (!cat)
                    cat = await prisma_1.default.category.create({ data: { eventId, name: 'Generale', orderIndex: 0 } });
                cid = cat.id;
            }
            const rawCode = p.code !== undefined ? p.code : p.cod;
            const parsedCode = rawCode ? parseInt(rawCode, 10) : null;
            const prod = await prisma_1.default.product.create({
                data: {
                    eventId,
                    categoryId: cid,
                    name: p.name,
                    code: parsedCode && parsedCode >= 1 && parsedCode <= 63 ? parsedCode : null,
                    price: Math.round((parseFloat(p.price) || 0) * 100) / 100,
                    stock: parseInt(p.stock) ?? 999,
                    variants: p.variants?.length > 0
                        ? { create: p.variants.map((v) => ({ name: v.name, priceDelta: Math.round(parseFloat(v.priceDelta || 0) * 100) / 100 })) }
                        : undefined,
                },
                include: {
                    variants: true,
                    category: true,
                    comboItems: { include: { component: { include: { category: true } } } },
                },
            });
            created.push({ ...prod, cod: prod.code });
        }
        fastify.io.to(`event:${eventId}`).emit('bulk-products-created', { count: created.length });
        return reply.code(201).send(created);
    });
    // ── POST /products/replace-catalog ────────────────────────────────────────
    // Sostituisce l'intero listino in un colpo solo (ideale per cambio evento / festa)
    fastify.post('/products/replace-catalog', async (request, reply) => {
        const { eventId, products } = request.body;
        if (!eventId || !Array.isArray(products)) {
            return reply.code(400).send({ error: 'eventId e products[] required' });
        }
        // Normalizza e valida i prodotti
        const normalizedProducts = [];
        const usedCodes = new Set();
        // Primo passaggio: raccogli codici già specificati
        for (let i = 0; i < products.length; i++) {
            const p = products[i];
            const rawCode = p.cod !== undefined && p.cod !== null ? p.cod : p.code;
            if (rawCode !== undefined && rawCode !== null && rawCode !== "") {
                const c = Number(rawCode);
                if (isNaN(c) || c < 1 || c > 63) {
                    return reply.code(400).send({
                        error: `Riga ${i + 1}: Codice ${rawCode} non valido per "${p.nome || p.name}". Deve essere un numero tra 1 e 63.`,
                    });
                }
                if (usedCodes.has(c)) {
                    return reply.code(400).send({
                        error: `Riga ${i + 1}: Codice duplicato #${c} per il prodotto "${p.nome || p.name}".`,
                    });
                }
                usedCodes.add(c);
            }
        }
        // Secondo passaggio: assegna codici progressivi liberi (1..63) a chi non ne ha
        let nextFreeCode = 1;
        for (let i = 0; i < products.length; i++) {
            const p = products[i];
            const rawCode = p.cod !== undefined && p.cod !== null ? p.cod : p.code;
            const rawName = (p.nome !== undefined ? p.nome : p.name) || `Prodotto ${i + 1}`;
            const rawPrice = parseFloat(p.prezzo !== undefined ? p.prezzo : p.price) || 0;
            const rawCat = (p.categoria !== undefined ? p.categoria : (p.categoryName || p.category || 'Cucina')) || 'Cucina';
            const rawStock = parseInt(p.stock !== undefined ? p.stock : 999, 10) || 999;
            let codeNum;
            if (rawCode !== undefined && rawCode !== null && rawCode !== "") {
                codeNum = Number(rawCode);
            }
            else {
                while (usedCodes.has(nextFreeCode) && nextFreeCode <= 63) {
                    nextFreeCode++;
                }
                if (nextFreeCode > 63) {
                    return reply.code(400).send({
                        error: `Raggiunto il limite massimo di 63 codici per il listino sagra. Impossibile assegnare un codice automatico a "${rawName}".`,
                    });
                }
                codeNum = nextFreeCode;
                usedCodes.add(codeNum);
            }
            normalizedProducts.push({
                cod: codeNum,
                nome: String(rawName).trim(),
                prezzo: Math.round(Number(rawPrice) * 100) / 100,
                categoria: String(rawCat).trim(),
                stock: rawStock,
            });
        }
        // 2. Disattiva / archivia tutti i prodotti attuali dell'evento (libera i codici)
        const existing = await prisma_1.default.product.findMany({
            where: { eventId, deleted: false },
            select: { id: true },
        });
        for (const ep of existing) {
            try {
                await prisma_1.default.comboItem.deleteMany({ where: { OR: [{ comboId: ep.id }, { componentId: ep.id }] } });
                await prisma_1.default.productVariant.deleteMany({ where: { productId: ep.id } });
                await prisma_1.default.product.delete({ where: { id: ep.id } });
            }
            catch {
                // Se referenziato da ordini passati, contrassegna come eliminato e azzera il codice
                await prisma_1.default.product.update({
                    where: { id: ep.id },
                    data: { deleted: true, available: false, code: null },
                });
            }
        }
        // 3. Assicura la presenza di tutte le categorie necessarie con indice ordinato
        const categoryCache = new Map();
        const existingCats = await prisma_1.default.category.findMany({ where: { eventId } });
        existingCats.forEach(c => categoryCache.set(c.name.trim().toLowerCase(), c.id));
        let catOrder = existingCats.length;
        for (const p of normalizedProducts) {
            const catName = p.categoria || 'Generale';
            const catKey = catName.toLowerCase();
            if (!categoryCache.has(catKey)) {
                const newCat = await prisma_1.default.category.create({
                    data: {
                        eventId,
                        name: catName,
                        orderIndex: catOrder++,
                    },
                });
                categoryCache.set(catKey, newCat.id);
            }
        }
        // 4. Inserimento dei nuovi prodotti del listino
        const createdProducts = [];
        for (const p of normalizedProducts) {
            const catName = p.categoria || 'Generale';
            const categoryId = categoryCache.get(catName.toLowerCase());
            const created = await prisma_1.default.product.create({
                data: {
                    eventId,
                    categoryId,
                    code: p.cod,
                    name: p.nome,
                    price: p.prezzo,
                    stock: p.stock,
                    available: true,
                    deleted: false,
                },
                include: {
                    category: true,
                    variants: true,
                },
            });
            createdProducts.push({ ...created, cod: created.code });
        }
        // 5. Notifica real-time a tutti i client cassa
        fastify.io.to(`event:${eventId}`).emit('bulk-products-created', { count: createdProducts.length });
        return reply.code(201).send(createdProducts);
    });
}
