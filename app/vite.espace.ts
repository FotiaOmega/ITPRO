import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

// Seule l'interface client est livrée par le Worker. Les services Node restent dans leur environnement.
export default defineConfig({
	root: fileURLToPath(new URL('./espace', import.meta.url)),
	base: '/portail/',
	plugins: [svelte()],
	build: { outDir: fileURLToPath(new URL('../dist-cloudflare/portail', import.meta.url)), emptyOutDir: true }
});
