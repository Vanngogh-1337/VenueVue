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

createRoot(document.getElementById("root")!).render(<App />);
