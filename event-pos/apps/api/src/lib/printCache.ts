import prisma from './prisma';

let cachedSettings: any | null = null;
let cachedPrintersByEvent = new Map<string, any[]>();
let cachedAllPrinters: any[] | null = null;

export async function getCachedSettings() {
  if (cachedSettings) return cachedSettings;
  cachedSettings = await prisma.setting.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default' },
  });
  return cachedSettings;
}

export function setCachedSettings(next: any) {
  cachedSettings = next;
}

export function invalidateSettingsCache() {
  cachedSettings = null;
}

export async function getCachedPrintersForEvent(eventId: string) {
  const hit = cachedPrintersByEvent.get(eventId);
  if (hit) return hit;
  const rows = await prisma.printerConfig.findMany({
    where: { station: { eventId } },
  });
  cachedPrintersByEvent.set(eventId, rows);
  return rows;
}

export async function getCachedAllPrinters() {
  if (cachedAllPrinters) return cachedAllPrinters;
  cachedAllPrinters = await prisma.printerConfig.findMany();
  return cachedAllPrinters;
}

export function invalidatePrintersCache() {
  cachedPrintersByEvent.clear();
  cachedAllPrinters = null;
}
