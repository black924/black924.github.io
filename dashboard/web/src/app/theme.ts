import { useState } from 'react';

export type Theme = 'system' | 'light' | 'dark';
const KEY = 'hnh.theme'; // also read by the inline script in index.html

function read(): Theme {
  const t = document.documentElement.dataset.theme;
  return t === 'light' || t === 'dark' ? t : 'system';
}

/** Light, dark, or whatever the OS uses. Remembered per browser when storage is available. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(read);
  const set = (t: Theme) => {
    if (t === 'system') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
    try {
      if (t === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, t);
    } catch {
      // Storage blocked: the choice lasts until reload.
    }
    setTheme(t);
  };
  return [theme, set];
}
