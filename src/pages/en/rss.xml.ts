import type { APIContext } from 'astro';
import { buildRssFeed } from '../../lib/pages/rss';

export const GET = (context: APIContext) => buildRssFeed('en', context);
