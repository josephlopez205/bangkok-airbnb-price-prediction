// Talat type: Trirong (display, Thai + Latin serif) over Anuphan (body, Thai + Latin sans).
import "@fontsource/anuphan/400.css";
import "@fontsource/anuphan/500.css";
import "@fontsource/anuphan/600.css";
import "@fontsource/anuphan/700.css";
import "@fontsource/trirong/500.css";
import "@fontsource/trirong/600.css";
import "@fontsource/trirong/700.css";
import "@fontsource/trirong/600-italic.css";
import "leaflet/dist/leaflet.css";
import "./theme.css";
import "./styles.css";
import "./landing.css";
import "./river.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { migrateStorage } from "./storage";

migrateStorage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
