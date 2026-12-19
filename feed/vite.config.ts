import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";

const api = "http://localhost:5180";
export default defineConfig({
  root: "web",
  plugins: [react()],
  build: {outDir: "../dist", emptyOutDir: true},
  server: {host: true, port: 5173, proxy: {"/api": api, "/media": api, "/thumbs": api}},
});
