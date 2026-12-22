import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// GitHub Pages serves the site from /<repo>; the workflow sets BASE_PATH
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Fully static site for GitHub Pages
			adapter: adapter({ strict: true }),
			paths: { base },
			prerender: {
				handleHttpError: ({ path, message }) => {
					// The API reference (TypeDoc, rustdoc) is generated separately and
					// copied into build/api/ (scripts/build-api-docs.sh)
					if (path.startsWith(`${base}/api/`)) return;
					throw new Error(message);
				}
			}
		})
	]
});
