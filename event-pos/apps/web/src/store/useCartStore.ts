import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Product, ProductVariant, CartItem } from '@event-pos/shared-types';

function buildCartItemId(productId: string, variantId?: string, note?: string): string {
  const vPart = variantId && variantId !== 'note' ? `::v:${variantId}` : '';
  const cleanNote = (note || '').trim();
  const nPart = cleanNote ? `::n:${cleanNote.toLowerCase()}` : '';
  return `${productId}${vPart}${nPart}`;
}

interface CartState {
  items: CartItem[];
  addItem: (product: Product, variant?: ProductVariant, quantity?: number, note?: string) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  setNote: (id: string, note: string) => void;
  appendNote: (id: string, note: string) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, variant, quantity = 1, note) => {
        const qty = Math.max(1, quantity);
        const realVariant = variant && variant.id !== 'note' ? variant : undefined;
        const legacyNote = variant && variant.id === 'note' ? variant.name : undefined;
        const finalNote = (note ?? legacyNote ?? '').trim() || undefined;
        const cartId = buildCartItemId(product.id, realVariant?.id, finalNote);

        const existing = get().items.find(i => i.id === cartId);
        if (existing) {
          set({
            items: get().items.map(i =>
              i.id === cartId ? { ...i, quantity: i.quantity + qty } : i,
            ),
          });
        } else {
          set({
            items: [
              ...get().items,
              {
                id: cartId,
                product,
                variant: realVariant,
                note: finalNote,
                quantity: qty,
              },
            ],
          });
        }
      },

      removeItem: (id) => {
        set({ items: get().items.filter(i => i.id !== id) });
      },

      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          set({ items: get().items.filter(i => i.id !== id) });
          return;
        }
        set({
          items: get().items.map(i => (i.id === id ? { ...i, quantity } : i)),
        });
      },

      clearCart: () => set({ items: [] }),

      setNote: (id, rawNote) => {
        const cleanNote = (rawNote || '').trim() || undefined;
        const items = get().items;
        const target = items.find(i => i.id === id);
        if (!target) return;

        // Ripulisci eventuale vecchia nota salvata come finta variante { id: 'note' }
        const realVariant =
          target.variant && target.variant.id !== 'note' ? target.variant : undefined;
        const nextId = buildCartItemId(target.product.id, realVariant?.id, cleanNote);

        if (nextId === id) {
          set({
            items: items.map(i =>
              i.id === id ? { ...i, variant: realVariant, note: cleanNote } : i,
            ),
          });
          return;
        }

        // Se esiste già una riga con la stessa combinazione prodotto+variante+nota, unisci le quantità
        const collision = items.find(i => i.id === nextId && i.id !== id);
        if (collision) {
          set({
            items: items
              .filter(i => i.id !== id)
              .map(i =>
                i.id === nextId ? { ...i, quantity: i.quantity + target.quantity } : i,
              ),
          });
        } else {
          set({
            items: items.map(i =>
              i.id === id
                ? { ...i, id: nextId, variant: realVariant, note: cleanNote }
                : i,
            ),
          });
        }
      },

      appendNote: (id, note) => {
        const target = get().items.find(i => i.id === id);
        if (!target) return;
        const current = target.note || (target.variant?.id === 'note' ? target.variant.name : '');
        const combined = current ? `${current}, ${note}` : note;
        get().setNote(id, combined);
      },
    }),
    {
      name: 'sagrapos-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
