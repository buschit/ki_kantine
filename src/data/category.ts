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
    description: "Architektourist - Der Podcast für Architektur, Bautechnik und Baukultur"
  }
];
