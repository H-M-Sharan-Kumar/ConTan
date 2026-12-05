// Design tokens. Contrast figures are against white (#FFFFFF) unless noted.
export const colors = {
  primary: '#1D4ED8', // 6.7:1 — primary actions, selected tab, links
  primaryPressed: '#1E40AF',
  primarySoft: '#E8F0FE', // tinted surfaces; primary text on it 6.0:1
  onPrimary: '#FFFFFF',
  bg: '#F5F7FB', // grouped background
  surface: '#FFFFFF',
  text: '#0B1B3F', // navy, 17:1
  textSecondary: '#475569', // 7.6:1
  textTertiary: '#64748B', // 4.8:1 — captions only
  border: '#E2E8F0',
  separator: '#EEF2F7',
  success: '#047857', // 5.5:1
  successSoft: '#E7F6EF',
  warning: '#B45309', // 5.0:1
  warningSoft: '#FEF3E2',
  danger: '#B91C1C', // 6.5:1
  dangerSoft: '#FDECEC',
  gold: '#B7791F',
  silver: '#64748B',
  bronze: '#9A4F24',
  overlay: 'rgba(11,27,63,0.55)',
} as const;

export const font = {
  largeTitle: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  title1: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  title2: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  subhead: { fontSize: 14, lineHeight: 19, fontWeight: '500' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

// One soft elevation for cards; flat everywhere else.
export const shadow = {
  shadowColor: '#0B1B3F',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

export const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 };
export const MIN_TOUCH = 44;
