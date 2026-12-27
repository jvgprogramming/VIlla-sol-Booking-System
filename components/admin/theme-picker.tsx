"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

const key = "villa-sol.dashboard.theme";

// Run during HTML parsing, before the dashboard or its loading state can paint.
export function ThemeBootstrap() {
  return <script dangerouslySetInnerHTML={{ __html: `
    try {
      const mode = localStorage.getItem("${key}");
      if (mode === "light" || mode === "dark") document.currentScript.parentElement.dataset.theme = mode;
    } catch {}
  ` }}/>;
}

export function ThemePicker() {
  const ref = useRef<HTMLSelectElement>(null);

  useLayoutEffect(() => {
    const picker = ref.current!;
    const shell = picker.closest<HTMLElement>(".admin-shell")!;
    // Client-side navigation skips the parser script. Also sync open tabs.
    function sync() {
      let mode = "system";
      try { mode = localStorage.getItem(key) ?? mode; } catch { /* Storage is optional. */ }
      picker.value = shell.dataset.theme = mode === "dark" || mode === "light" ? mode : "system";
    }
    // Next keeps visited layouts mounted but hides them with React Activity.
    // Release document-level colors while another route is visible.
    delete shell.dataset.inactive;
    sync();
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) sync();
    }
    window.addEventListener("storage", onStorage);
    return () => {
      shell.dataset.inactive = "";
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return <label className="rail-item theme-picker" data-tip="Dashboard theme">
    <Monitor data-mode="system"/><Sun data-mode="light"/><Moon data-mode="dark"/>
    <span className="rail-label">Theme</span>
    <select aria-label="Dashboard theme" ref={ref} defaultValue="system" onChange={event => {
      const picker = event.currentTarget;
      picker.closest<HTMLElement>(".admin-shell")!.dataset.theme = picker.value;
      try { localStorage.setItem(key, picker.value); } catch { /* Keep this session usable. */ }
    }}>
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  </label>;
}
