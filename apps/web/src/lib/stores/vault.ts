import { writable } from 'svelte/store';

export const masterKeyStore = writable<CryptoKey | null>(null);
