import { useState } from 'react';

export function ThemeButton() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? '');
  const dark = theme ? theme === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  return (
    <button type="button" onClick={() => {
      const next = dark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch { /* ohne Speicher gilt die Wahl nur jetzt */ }
      setTheme(next);
    }}>{dark ? '☀ Hell' : '☾ Dunkel'}</button>
  );
}
