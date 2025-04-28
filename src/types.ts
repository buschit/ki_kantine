export interface Author {
  slug: string;
  name: string;
  image?: string;
}

export interface Category {
  slug: string;
  title: string;
  color?: string;
}

export interface BlogPost {
  title: string;
  publishDate: string;
  author: string;
  category: string;
  image?: string;
  excerpt?: string;
  description?: string;
  duration?: string;
}

export interface Menu {
  label: string;
  href: string;
  external?: boolean;
  badge?: string;
}
