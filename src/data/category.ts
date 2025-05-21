export interface Category {
  title: string;
  slug: string;
  color: string;
  description: string;
}

export const categories: Category[] = [
  {
    title: "Podcast",
    slug: "podcast",
    color: "purple",
    description: "KI Katine - Der Podcast für die Mittagspause"
  },
  {
    title: "Blog",
    slug: "blog",
    color: "red",
    description: "KI Katine - Der Podcast für die Mittagspause"
  }
];
