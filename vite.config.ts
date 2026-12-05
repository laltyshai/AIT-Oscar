import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // "/" for local dev and Firebase Hosting; the GitHub Pages workflow sets BASE_PATH=/AIT-Oscar/.
  base: process.env.BASE_PATH || "/",
  plugins: [react()],
  server: { port: 5173 },
});
