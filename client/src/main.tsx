import { createRoot } from "react-dom/client";
import "./i18n";
import App from "./App";
import "./index.css";
import "./styles/ui-fixpack-v3.css";
import "./styles/vv-theme-tokens.css";
import { loadTheme } from "./theme/themeStore";
import { applyCssVarsWeb } from "./theme/applyCssVarsWeb";

const theme = loadTheme();
applyCssVarsWeb(theme);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.error('[SW] Registration failed:', err);
    });
  });
}

createRoot(document.getElementById("root")!).render(<App />);
