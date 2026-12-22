// Build-time access to the repository the site lives in (site/ is one level
// down). Only used by +page.server.ts loads, which run when pages are
// prerendered, so nothing here reaches the browser.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { marked } from 'marked';

export const REPO_URL = 'https://github.com/eugenehp/react-native-uuid';

// `vite build` and `vite dev` run in site/
const root = resolve(process.cwd(), '..');

export const readRepoFile = (path: string): string => readFileSync(resolve(root, path), 'utf8');

export const readRepoJson = <T>(path: string): T => JSON.parse(readRepoFile(path)) as T;

/**
 * Markdown from the repository to HTML. Repo-relative links (`](src/x.ts)`,
 * `](./README.md#a)`) point at the files on GitHub; absolute URLs and
 * `#anchors` are left alone.
 */
export const renderRepoMarkdown = (markdown: string, ref = 'master'): string => {
	const linked = markdown.replace(
		/\]\((?:\.\/)?([A-Za-z0-9_.-][^):]*)\)/g,
		(_, path: string) => `](${REPO_URL}/blob/${ref}/${path})`
	);
	return marked.parse(linked, { async: false });
};
