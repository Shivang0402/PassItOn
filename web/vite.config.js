import { defineConfig } from "vite";

const backend = "http://localhost:3000";
export default defineConfig({
  build: { assetsDir: "ui" },
  server: {
    open: "/pages/login.html",
    proxy: Object.fromEntries(
      ["/api", "/uploads", "/assets", "/css", "/js", "/index.html", "/pages/about.html"]
        .map(path => [path, backend])
    ),
    fs: { allow: [".", "../frontend/css"] },
  },
  plugins: [{
    name: "page-links",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (/^\/pages\/(login|register|dashboard|account|list-item|my-listings)\.html/.test(req.url)) {
          req.url = "/";
        }
        next();
      });
    },
  }],
});
