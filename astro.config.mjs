// https://astro.build/config
import { defineConfig } from "astro/config";
import tailwind from "@astrojs/tailwind";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
const sitemapConfig = {};
import icon from "astro-icon";
import path from "path";
import rehypePluginImageNativeLazyLoading from 'rehype-plugin-image-native-lazy-loading';

import { remarkReadingTime } from "./src/utils/all";

export default defineConfig({
  site: "https://ki-kantine.de",
  markdown: {
    remarkPlugins: [remarkReadingTime],
    rehypePlugins: [rehypePluginImageNativeLazyLoading],
    extendDefaultPlugins: true,
  },
  integrations: [tailwind(), mdx(), sitemap(sitemapConfig), icon()],
  vite: {
    resolve: {
      alias: {
        "@": path.resolve("./src"),
      },
    },
  },
  redirects: {
    '/': '/de',
    '/index': '/de',
    '/index.html': '/de'
  },
});
