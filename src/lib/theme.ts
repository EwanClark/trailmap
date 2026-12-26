export const THEMES = [
  { value: 'device', label: 'Device default' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

// The app starts with the first one
export const ACCENTS = ['#4c82f7', '#2f9e44', '#f76707', '#9c5cf0', '#e64980'];

export const STAR = '#f5a623';
export const RAIN = '#3d9be9';

export const TYPE_COLOURS = [
  '#d9480f', '#f59f00', '#2f9e44', '#0ca678', '#1c7ed6',
  '#7048e8', '#e64980', '#c92a2a', '#8d6e63', '#6b7078',
];

export function getColours(theme: 'dark' | 'light', accent: string) {
  if (theme === 'dark') {
    return { background: '#121417', surface: '#1f2227', text: '#e8e9ec', muted: '#9aa0a8', line: '#33373e', accent };
  }
  return { background: '#f6f5f2', surface: '#ffffff', text: '#1d1f23', muted: '#6b7078', line: '#e2e2de', accent };
}

// For anything that deletes
export const DANGER = '#d63939';
