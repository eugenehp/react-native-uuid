import { readRepoFile, renderRepoMarkdown } from '../../lib/server/repo';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const markdown = readRepoFile('CHANGELOG.md')
		// Drop the file's own title; the page has one
		.replace(/^# Changelog\s*\n/, '')
		// and an empty "Unreleased" section
		.replace(/^## \[Unreleased\]\s*\n(?=## \[)/m, '');

	const versions: { version: string; date: string }[] = [];
	// "## [4.0.0] - 2026-12-22": give each release heading an anchor (#4.0.0)
	const html = renderRepoMarkdown(markdown).replace(
		/<h2>\[([^\]]+)\](?: - ([^<]*))?<\/h2>/g,
		(_: string, version: string, date = '') => {
			if (version !== 'Unreleased') versions.push({ version, date: date.trim() });
			return `<h2 id="${version}">${version}${date ? ` <small>${date}</small>` : ''}</h2>`;
		}
	);
	return { html, versions };
};
