import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

/**
 * Blog articles: one Markdown file per language in src/content/blog/.
 * The frontmatter matches what the growth team's blog-writer produces, so an
 * article can be dropped in as-is. Only `status: live` is built; `concept`
 * shows up in `astro dev` only, so drafts can be previewed but never ship.
 * See website/README.md, "Blog".
 */
const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string().min(10).max(80),
    description: z.string().min(50).max(200),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lowercase words joined by hyphens'),
    lang: z.enum(['en', 'nl']),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    /** Slug of the same article in the other language, if there is one. */
    translation: z.string().optional(),
    keyword: z.string().optional(),
    /** EXP-003 label from the growth team (A or B); not shown on the page. */
    angle: z.string().optional(),
    status: z.enum(['concept', 'live']).default('concept'),
  }),
});

export const collections = { blog };
