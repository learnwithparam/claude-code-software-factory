// The board's dev server. It sends every /api call to the api on port 3000,
// so the page and the api look like one site, just like in production.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:3000" },
  },
});
