import { defineConfig } from "vite";

const backend = "http://localhost:3000";
export default defineConfig({
  publicDir: false,
  build: { assetsDir: "ui" },
  server: {
    open: "/index.html",
    proxy: Object.fromEntries(
      [
        "/student-records.csv",
        "/api",
        "/docs",
        "/openapi.json",
        "/uploads",
        "/assets",
        "/css",
        "/js",
        "/index.html",
      ].map((path) => [path, backend]),
    ),
  },
  plugins: [
    {
      name: "page-links",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url === "/") req.url = "/index.html";
          else if (
            /^\/pages\/(login|register|dashboard|account|list-item|my-listings|requests|exchanges|staff|about|privacy)\.html/.test(
              req.url,
            )
          ) {
            req.url = "/";
          }
          next();
        });
      },
    },
  ],
});
