// The board's dev server, on port 8821. It sends every /api call to the api on
// port 8820, so the page and the api look like one site, just like in production.
// The ports come from config/ports.ts; tests/ports.test.ts keeps them in step.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 8821,
    strictPort: true,
    proxy: { "/api": "http://localhost:8820" },
  },
});
