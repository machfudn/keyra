import { writable } from 'svelte/store';

export interface ToastItem {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
}

const { subscribe, update } = writable<ToastItem[]>([]);
let nextId = 1;

export const toasts = {
  subscribe,
  show(message: string, type: 'info' | 'success' | 'error' = 'info', duration = 2600) {
    const id = nextId++;
    update((list) => [...list, { id, message, type }]);
    setTimeout(() => {
      update((list) => list.filter((t) => t.id !== id));
    }, duration);
  },
  dismiss(id: number) {
    update((list) => list.filter((t) => t.id !== id));
  },
};
