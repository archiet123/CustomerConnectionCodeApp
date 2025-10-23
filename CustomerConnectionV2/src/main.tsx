import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import PowerProvider from "./PowerProvider.tsx";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PowerProvider>
      <App />
    </PowerProvider>
  </StrictMode>
);
