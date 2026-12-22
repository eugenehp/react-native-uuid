import { REPO_URL } from '../../lib/server/repo';
import type { PageServerLoad } from './$types';

type Contributor = {
	login: string;
	avatar_url: string;
	html_url: string;
	contributions: number;
	type: string;
};

// Fetched when the site is built (each deploy), not in the browser
export const load: PageServerLoad = async () => {
	const headers: Record<string, string> = {
		Accept: 'application/vnd.github+json',
		'User-Agent': 'react-native-uuid-site'
	};
	// The Pages workflow passes its token (higher rate limit)
	if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

	try {
		const res = await fetch(
			'https://api.github.com/repos/eugenehp/react-native-uuid/contributors?per_page=100',
			{ headers }
		);
		if (!res.ok) throw new Error(`GitHub API: ${res.status} ${res.statusText}`);
		const all = (await res.json()) as Contributor[];
		const contributors = all
			.filter((c) => c.type !== 'Bot' && !c.login.endsWith('[bot]'))
			.map(({ login, avatar_url, html_url, contributions }) => ({
				login,
				avatar: `${avatar_url}${avatar_url.includes('?') ? '&' : '?'}s=96`,
				url: html_url,
				contributions
			}));
		return { contributors, error: '', graphUrl: `${REPO_URL}/graphs/contributors` };
	} catch (e) {
		// Don't fail the whole site build over this page
		console.warn(`contributors: ${e}`);
		return { contributors: [], error: String(e), graphUrl: `${REPO_URL}/graphs/contributors` };
	}
};
