const theme = $state({ dark: false });

function apply() {
	document.documentElement.classList.toggle('dark', theme.dark);
}

export function initTheme() {
	const saved = localStorage.getItem('theme');
	theme.dark =
		saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
	apply();
}

export function toggleTheme() {
	theme.dark = !theme.dark;
	localStorage.setItem('theme', theme.dark ? 'dark' : 'light');
	apply();
}

export { theme };
