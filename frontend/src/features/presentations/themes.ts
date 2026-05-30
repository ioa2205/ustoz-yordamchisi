/**
 * Pre-built slide themes. Each is a small CSS-variable bundle applied to the
 * slide preview iframe so the slide chrome stays isolated from the app
 * accent token (architecture §16). Values map to the 8-color palette spec.
 */

export interface SlideTheme {
  id: SlideThemeId
  label: string
  vars: Record<string, string>
}

export const SLIDE_THEME_IDS = [
  'ocean',
  'forest',
  'sunset',
  'midnight',
  'sakura',
  'citrus',
  'graphite',
  'rose',
] as const
export type SlideThemeId = (typeof SLIDE_THEME_IDS)[number]

export const SLIDE_THEMES: Record<SlideThemeId, SlideTheme> = {
  ocean: {
    id: 'ocean',
    label: 'themeOcean',
    vars: {
      '--slide-bg': '#0c4a6e',
      '--slide-fg': '#f0f9ff',
      '--slide-accent': '#7dd3fc',
      '--slide-muted': '#bae6fd',
    },
  },
  forest: {
    id: 'forest',
    label: 'themeForest',
    vars: {
      '--slide-bg': '#14532d',
      '--slide-fg': '#f0fdf4',
      '--slide-accent': '#86efac',
      '--slide-muted': '#bbf7d0',
    },
  },
  sunset: {
    id: 'sunset',
    label: 'themeSunset',
    vars: {
      '--slide-bg': '#7c2d12',
      '--slide-fg': '#fff7ed',
      '--slide-accent': '#fdba74',
      '--slide-muted': '#fed7aa',
    },
  },
  midnight: {
    id: 'midnight',
    label: 'themeMidnight',
    vars: {
      '--slide-bg': '#0f172a',
      '--slide-fg': '#f8fafc',
      '--slide-accent': '#a78bfa',
      '--slide-muted': '#cbd5e1',
    },
  },
  sakura: {
    id: 'sakura',
    label: 'themeSakura',
    vars: {
      '--slide-bg': '#fdf2f8',
      '--slide-fg': '#831843',
      '--slide-accent': '#f472b6',
      '--slide-muted': '#fce7f3',
    },
  },
  citrus: {
    id: 'citrus',
    label: 'themeCitrus',
    vars: {
      '--slide-bg': '#fefce8',
      '--slide-fg': '#713f12',
      '--slide-accent': '#facc15',
      '--slide-muted': '#fef9c3',
    },
  },
  graphite: {
    id: 'graphite',
    label: 'themeGraphite',
    vars: {
      '--slide-bg': '#fafafa',
      '--slide-fg': '#171717',
      '--slide-accent': '#525252',
      '--slide-muted': '#e5e5e5',
    },
  },
  rose: {
    id: 'rose',
    label: 'themeRose',
    vars: {
      '--slide-bg': '#fff1f2',
      '--slide-fg': '#881337',
      '--slide-accent': '#fb7185',
      '--slide-muted': '#fecdd3',
    },
  },
}
