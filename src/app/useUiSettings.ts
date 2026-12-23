import { useCallback, useEffect, useRef, useState } from 'react';
import { AppView, UiThemeId } from '../types/icon';

export function useUiSettings() {
  const [view, setView] = useState<AppView>('editor');
  const [uiTheme, setUiTheme] = useState<UiThemeId>(() => {
    try {
      const saved = localStorage.getItem('aeroicon_ui_theme_v1');
      if (saved === 'bauhaus' || saved === 'plasma' || saved === 'aero') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'aero';
  });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleChangeUiTheme = useCallback(
    (nextTheme: UiThemeId) => {
      setUiTheme(nextTheme);
      try {
        localStorage.setItem('aeroicon_ui_theme_v1', nextTheme);
      } catch {
        // Ignore storage errors
      }
      const label =
        nextTheme === 'bauhaus'
          ? 'Bauhaus Material'
          : nextTheme === 'plasma'
          ? 'KDE Plasma Breeze Light'
          : 'Windows 7 Frutiger Aero';
      showToast(`Switched workspace to ${label}`);
    },
    [showToast],
  );

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
  }, []);

  return { view, setView, uiTheme, handleChangeUiTheme, toast, showToast };
}
