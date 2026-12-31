
"use client";

import { useEffect, useState } from "react";

const storageKey = "expense-tracker-theme";
type Theme = "system" | "light" | "dark";

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    const initial = document.documentElement.dataset.theme;
    if (initial === "light" || initial === "dark") setTheme(initial);
  }, []);

  function changeTheme(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    setTheme(theme);
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // The active theme still applies when local storage is unavailable.
    }
  }

  return (
    <div className="theme-picker">
      <label htmlFor="dashboard-theme">Tema</label>
      <select id="dashboard-theme" className="theme-picker__select" value={theme}
        onChange={(event) => changeTheme(event.target.value as Theme)}>
        <option value="system">Sistema</option>
        <option value="light">Claro</option>
        <option value="dark">Oscuro</option>
      </select>
    </div>
  );
}
