// UI texts in several languages. A visitor sees: the language chosen in the switcher, else the browser language
// (if it is listed here), else "uiLang" from config/site.json. To add a language, copy one block below.
import site from "../config/site.json";

const DICT = {
  pl: {
    readMore: "Czytaj całość w Threads",
    showResults: "Pokaż wyniki ({n})",
    search: "Szukaj w postach…",
    topic: "Temat",
    type: "Typ",
    photo: "Zdjęcie",
    text: "Tekst",
    clearAll: "Wyczyść filtry",
    filters: "Filtry",
    year: "Rok",
    other: "Inne",
    all: "Wszystkie",
    results: "{n} z {total} postów",
    noResults: "Brak wyników. Zmień wyszukiwane słowa lub filtry.",
    openThreads: "Otwórz w Threads",
    details: "Szczegóły",
    translations: "Wersje językowe",
    original: "Oryginał",
    threadParts: "Dalsza część wątku",
    close: "Zamknij",
    back: "← Wszystkie posty",
    languages: "Języki",
    updated: "Aktualizacja",
    gallery: "Galeria",
    video: "Wideo",
    uiLanguage: "Język strony",
  },
  en: {
    readMore: "Read the full post on Threads",
    showResults: "Show results ({n})",
    search: "Search posts…",
    topic: "Topic",
    type: "Type",
    photo: "Photo",
    text: "Text",
    clearAll: "Clear filters",
    filters: "Filters",
    year: "Year",
    other: "Other",
    all: "All",
    results: "{n} of {total} posts",
    noResults: "No results. Change the search words or the filters.",
    openThreads: "Open on Threads",
    details: "Details",
    translations: "Languages",
    original: "Original",
    threadParts: "Rest of the thread",
    close: "Close",
    back: "← All posts",
    languages: "Languages",
    updated: "Updated",
    gallery: "Gallery",
    video: "Video",
    uiLanguage: "Site language",
  },
  uk: {
    readMore: "Читати повністю в Threads",
    showResults: "Показати результати ({n})",
    search: "Шукати в дописах…",
    topic: "Тема",
    type: "Тип",
    photo: "Фото",
    text: "Текст",
    clearAll: "Скинути фільтри",
    filters: "Фільтри",
    year: "Рік",
    other: "Інше",
    all: "Усі",
    results: "{n} із {total} дописів",
    noResults: "Нічого не знайдено. Змініть слова пошуку або фільтри.",
    openThreads: "Відкрити в Threads",
    details: "Докладніше",
    translations: "Мовні версії",
    original: "Оригінал",
    threadParts: "Продовження гілки",
    close: "Закрити",
    back: "← Усі дописи",
    languages: "Мови",
    updated: "Оновлено",
    gallery: "Галерея",
    video: "Відео",
    uiLanguage: "Мова сайту",
  },
  de: {
    readMore: "Ganzen Beitrag auf Threads lesen",
    showResults: "Ergebnisse anzeigen ({n})",
    search: "Beiträge durchsuchen…",
    topic: "Thema",
    type: "Typ",
    photo: "Foto",
    text: "Text",
    clearAll: "Filter zurücksetzen",
    filters: "Filter",
    year: "Jahr",
    other: "Sonstiges",
    all: "Alle",
    results: "{n} von {total} Beiträgen",
    noResults: "Keine Treffer. Ändere die Suchbegriffe oder die Filter.",
    openThreads: "Auf Threads öffnen",
    details: "Details",
    translations: "Sprachversionen",
    original: "Original",
    threadParts: "Weiter im Thread",
    close: "Schließen",
    back: "← Alle Beiträge",
    languages: "Sprachen",
    updated: "Aktualisiert",
    gallery: "Galerie",
    video: "Video",
    uiLanguage: "Sprache der Seite",
  },
  fr: {
    readMore: "Lire le post en entier sur Threads",
    showResults: "Voir les résultats ({n})",
    search: "Rechercher dans les posts…",
    topic: "Thème",
    type: "Type",
    photo: "Photo",
    text: "Texte",
    clearAll: "Réinitialiser les filtres",
    filters: "Filtres",
    year: "Année",
    other: "Autre",
    all: "Tous",
    results: "{n} sur {total} posts",
    noResults: "Aucun résultat. Modifiez les mots recherchés ou les filtres.",
    openThreads: "Ouvrir sur Threads",
    details: "Détails",
    translations: "Versions linguistiques",
    original: "Original",
    threadParts: "Suite du fil",
    close: "Fermer",
    back: "← Tous les posts",
    languages: "Langues",
    updated: "Mis à jour",
    gallery: "Galerie",
    video: "Vidéo",
    uiLanguage: "Langue du site",
  },
};

/** Names shown in the language switcher (each in its own language). */
export const uiLangs = { pl: "Polski", en: "English", uk: "Українська", de: "Deutsch", fr: "Français" };

function pick() {
  const fallback = DICT[site.uiLang] ? site.uiLang : "en";
  if (typeof window === "undefined") return fallback; // static build (post pages): the site language
  try {
    const saved = localStorage.getItem("ui-lang");
    if (DICT[saved]) return saved;
  } catch {
    /* storage blocked: ignore */
  }
  for (const l of navigator.languages || [navigator.language]) {
    const code = String(l || "").slice(0, 2).toLowerCase();
    if (DICT[code]) return code;
  }
  return fallback;
}

export const uiLang = pick();
if (typeof document !== "undefined") document.documentElement.lang = uiLang;

export function setUiLang(code) {
  if (!DICT[code]) return;
  try {
    localStorage.setItem("ui-lang", code);
  } catch {
    /* storage blocked: the choice only lasts until reload */
  }
  location.reload();
}

export function t(key, vars = {}) {
  const s = DICT[uiLang][key] ?? DICT.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
