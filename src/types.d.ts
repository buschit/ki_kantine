export {};

declare module "@/components/container.astro";
declare module "@/components/postlist.astro";
declare module "@/layouts/Layout.astro";
declare module "@/utils/content";
declare module "@/utils/all";
declare module "@/data/authors";
declare module "@/data/category";
declare module "@/components/ui/label.astro";
declare module "@/components/authorcard.astro";

export interface BlogPost {
  title: string;
  excerpt: string;
  description: string;
  publishDate: string;
  image: string;
  category: string;
  author: string;
  tags: string[];
  duration?: string;
  episode: number;
  link: string;
}

interface Author {
  name: string;
  slug: string;
  image: string;
  bio: string;
}

interface Category {
  title: string;
  slug: string;
  color: string;
}

interface Menu {
  label: string;
  href: string;
  external?: boolean;
  badge?: string;
}
