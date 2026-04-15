import { createServer } from "node:http";
import { env } from "./config/env.js";
import { uploadEvidenceAsset, uploadEvidenceFile } from "./controllers/fileController.js";

type JsonResponse = {
  status: number;
  body: Record<string, unknown>;
};

function createJsonResponse(status: number, body: Record<string, unknown>): JsonResponse {
  return { status, body };
}

async function parseJsonBody(request: import("node:http").IncomingMessage) {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return null;
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

export function createApp() {
  return createServer(async (request, response) => {
    response.setHeader("Access-Control-Allow-Origin", env.frontendOrigin);
    response.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
    response.setHeader("Content-Type", "application/json");

    if (request.method === "OPTIONS") {
      response.writeHead(204);
      response.end();
      return;
    }

    let result: JsonResponse;

    try {
      if (request.method === "GET" && request.url === "/health") {
        result = createJsonResponse(200, { ok: true, app: env.appName });
      } else if (request.method === "POST" && request.url === "/api/pinata/report") {
        const body = await parseJsonBody(request);
        const upload = await uploadEvidenceFile(body);
        result = createJsonResponse(200, { ok: true, upload });
      } else if (request.method === "POST" && request.url === "/api/pinata/evidence") {
        const body = await parseJsonBody(request);
        const upload = await uploadEvidenceAsset(body);
        result = createJsonResponse(200, { ok: true, upload });
      } else {
        result = createJsonResponse(404, { ok: false, error: "Route not found." });
      }
    } catch (error) {
      const appError = error as Error;
      result = createJsonResponse(500, { ok: false, error: appError.message || "Unexpected backend error." });
    }

    response.writeHead(result.status);
    response.end(JSON.stringify(result.body));
  });
}
