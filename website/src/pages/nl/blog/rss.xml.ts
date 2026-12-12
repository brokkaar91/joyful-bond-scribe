import type { APIRoute } from 'astro';
import { blogRss } from '../../../lib/rss';

export const GET: APIRoute = () => blogRss('nl');
