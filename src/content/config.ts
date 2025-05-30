import { defineCollection, z } from "astro:content";

const blog = defineCollection({
  schema: z.object({
    title: z.string(),
    excerpt: z.string(),
    description: z.string().optional(),
    publishDate: z.string(),
    image: z.string().optional(),
    category: z.string(),
    author: z.string(),
    tags: z.array(z.string()).optional(),
    duration: z.string().optional(),
    link: z.string().optional(),
    episode: z.number().optional(),
    audioUrl: z.string().optional(),
    display: z.number().optional()
  }),
});

export const collections = { blog };
