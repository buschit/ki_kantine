export function getPreferredLocale(acceptLanguage: string | null): string {
  const supportedLocales = ["de", "en"];
  const defaultLocale = "de";

  if (!acceptLanguage) {
    return defaultLocale;
  }

  const languages = acceptLanguage.split(",").map(lang => {
    const [locale, q = "1"] = lang.split(";");
    return { locale: locale.trim(), q: parseFloat(q.split("=")[1]) };
  });

  languages.sort((a, b) => b.q - a.q);

  for (const { locale } of languages) {
    const lang = locale.split("-")[0];
    if (supportedLocales.includes(lang)) {
      return lang;
    }
  }

  return defaultLocale;
} 