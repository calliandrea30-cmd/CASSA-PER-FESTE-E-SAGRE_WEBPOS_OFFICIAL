"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCachedSettings = getCachedSettings;
exports.setCachedSettings = setCachedSettings;
exports.invalidateSettingsCache = invalidateSettingsCache;
exports.getCachedPrintersForEvent = getCachedPrintersForEvent;
exports.getCachedAllPrinters = getCachedAllPrinters;
exports.invalidatePrintersCache = invalidatePrintersCache;
const prisma_1 = __importDefault(require("./prisma"));
let cachedSettings = null;
let cachedPrintersByEvent = new Map();
let cachedAllPrinters = null;
async function getCachedSettings() {
    if (cachedSettings)
        return cachedSettings;
    cachedSettings = await prisma_1.default.setting.upsert({
        where: { id: 'default' },
        update: {},
        create: { id: 'default' },
    });
    return cachedSettings;
}
function setCachedSettings(next) {
    cachedSettings = next;
}
function invalidateSettingsCache() {
    cachedSettings = null;
}
async function getCachedPrintersForEvent(eventId) {
    const hit = cachedPrintersByEvent.get(eventId);
    if (hit)
        return hit;
    const rows = await prisma_1.default.printerConfig.findMany({
        where: { station: { eventId } },
    });
    cachedPrintersByEvent.set(eventId, rows);
    return rows;
}
async function getCachedAllPrinters() {
    if (cachedAllPrinters)
        return cachedAllPrinters;
    cachedAllPrinters = await prisma_1.default.printerConfig.findMany();
    return cachedAllPrinters;
}
function invalidatePrintersCache() {
    cachedPrintersByEvent.clear();
    cachedAllPrinters = null;
}
