// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

// Augments Vite client env (used by `src/lib/api.ts`).
// biome-ignore lint/correctness/noUnusedVariables: ambient declaration merge for ImportMeta
interface ImportMetaEnv {
	readonly VITE_API_URL?: string;
	/** Set in vite.config when running `vite dev --mode tunnel` */
	readonly VITE_API_VIA_VITE_PROXY?: string;
}

export {};
