// Локальный просмотр: раздаёт содержимое public/.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const publicDirectory = fileURLToPath(new URL("./public", import.meta.url));
const port = Number(process.env.PORT ?? 3504);
const contentTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".woff2": "font/woff2", ".webp": "image/webp",
};

http.createServer(async (request, response) => {
  try {
    const pathname = path.posix.normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
    const file = path.join(publicDirectory, pathname === "/" ? "index.html" : pathname);
    if (!file.startsWith(publicDirectory + path.sep)) throw new Error("Путь вне public/");
    const body = await readFile(file);
    response.writeHead(200, {
      "content-type": contentTypes[path.extname(file)] ?? "application/octet-stream",
      "cache-control": "no-cache",
    }).end(body);
  } catch {
    response.writeHead(404).end("404");
  }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}/`));
