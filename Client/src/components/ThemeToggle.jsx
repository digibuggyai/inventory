import { useState } from "react";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

// same key as public/theme.js, which applies the saved theme on page load
const THEME_STORAGE_KEY = "product-operations-manager.theme";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  function toggleTheme() {
    const nextIsDark = !isDark;
    document.documentElement.classList.toggle("dark", nextIsDark);
    setIsDark(nextIsDark);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextIsDark ? "dark" : "light");
    } catch {
      // Keep the switch working if browser storage is unavailable.
    }
  }

  return (
    <Button type="button" variant="ghost" size="icon" aria-label={label} title={label} onClick={toggleTheme}>
      {isDark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
