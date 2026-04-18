import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Tunnel script sets TUNNEL_API_PORT (default 3002) so the API is not on 3001 — Bun + Vite in the
// same repo can otherwise try to Bun.serve() on 3001 twice. `mode tunnel` + `.env.tunnel` clears
// VITE_API_URL; define forces same-origin `/api` → proxy for trycloudflare.
export default defineConfig(({ mode }) => {
	const apiPort = process.env.TUNNEL_API_PORT ?? '3001';
	const apiProxy = {
		'/api': {
			target: `http://127.0.0.1:${apiPort}`,
			changeOrigin: true,
		},
	};

	return {
		plugins: [tailwindcss(), sveltekit()],
		define: {
			'import.meta.env.VITE_API_VIA_VITE_PROXY': JSON.stringify(mode === 'tunnel' ? 'true' : ''),
		},
		server: {
			// Tunnel / reverse-proxy: listen on all interfaces; allow any Host (trycloudflare, etc.).
			...(mode === 'tunnel'
				? {
						host: true,
						allowedHosts: true,
					}
				: {}),
			proxy: { ...apiProxy },
		},
		// `vite preview` (production tunnel script) — same /api → Bun as dev.
		preview: {
			host: true,
			allowedHosts: true,
			proxy: { ...apiProxy },
		},
	};
});
