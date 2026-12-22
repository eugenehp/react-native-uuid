// sitemap.xml, prerendered with the rest of the site
import { SITE_URL } from '../../lib/site';

export const prerender = true;

const paths = [
	'/',
	'/playground/',
	'/benchmarks/',
	'/changelog/',
	'/contributors/',
	'/api/js/',
	'/api/rust/react_native_uuid/'
];

export const GET = () =>
	new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join('\n')}
</urlset>
`,
		{ headers: { 'Content-Type': 'application/xml' } }
	);
