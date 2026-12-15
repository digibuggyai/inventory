// Runs before the page is drawn, so a refresh in dark mode doesn't flash white.
// It's a file, not an inline script, because the server's security policy (helmet) blocks inline scripts.
try {
  if (localStorage.getItem("product-operations-manager.theme") === "dark") {
    document.documentElement.classList.add("dark");
  }
} catch {
  // storage unavailable: stay on the light theme
}
