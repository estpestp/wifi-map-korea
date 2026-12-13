import React from "react";
import ReactDOM from "react-dom/client";
import "./style.css";
import App from "./App";
import AiCheckPage from "./AiCheckPage";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {window.location.pathname === "/ai-check" ? <AiCheckPage /> : <App />}
  </React.StrictMode>
);