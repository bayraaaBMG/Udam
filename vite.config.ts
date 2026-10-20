import { defineConfig, type Plugin, type ViteDevServer } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import { grokPwaPlugin } from "./scripts/grok-pwa-plugin.mjs";
import { appEnvPlugin } from "./scripts/app-env-plugin.mjs";

/** Convert a Node request into a Fetch `Request` (dev middleware only). */
function toFetchRequest(req: IncomingMessage): Request {
  const proto = (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0] ?? "http";
  const host = (req.headers["x-forwarded-host"] as string | undefined) ?? req.headers.host ?? "localhost:8080";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  return new Request(`${proto}://${host}${req.url ?? "/"}`, { method: req.method, headers });
}

/** Write a Fetch `Response` back through Node's `res`, keeping multiple Set-Cookie headers. */
async function sendFetchResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

/**
 * Serves `/auth/popup` (live-preview sign-in popup) from `popup.server.ts`
 * during `npm run dev`, before TanStack Start's SSR middleware so the popup
 * never paints the app shell. Also finishes DB bootstrap at dev startup.
 */
function authPopupPlugin(): Plugin {
  return {
    name: "app-builder:auth-popup",
    apply: "serve",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const pathOnly = (req.url ?? "").split("?", 1)[0];
        if (pathOnly !== "/auth/popup" || (req.method ?? "GET").toUpperCase() !== "GET") {
          next();
          return;
        }
        try {
          const mod = (await server.ssrLoadModule("/src/lib/auth/popup.server.ts")) as {
            handleAuthPopupRequest: (request: Request) => Promise<Response>;
          };
          await sendFetchResponse(res, await mod.handleAuthPopupRequest(toFetchRequest(req)));
        } catch (err) {
          next(err);
        }
      });
      void server
        .ssrLoadModule("/src/lib/db.ts")
        .then((mod) => (mod as { ensureDbReady: () => Promise<void> }).ensureDbReady())
        .catch((err) => console.error("[db] dev bootstrap failed:", err));
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { host: "0.0.0.0", port: 8080, strictPort: true },
  preview: { host: "127.0.0.1", port: 8081, strictPort: true },
  plugins: [
    appEnvPlugin() as Plugin,
    authPopupPlugin(),
    grokPwaPlugin() as Plugin,
    tailwindcss(),
    tanstackStart(),
    // Nitro only for build/preview: in dev it would open a second server port.
    ...(command === "build" || isPreview ? [nitro({ preset: "vercel", serverDir: "./server" })] : []),
    viteReact(),
  ],
}));
