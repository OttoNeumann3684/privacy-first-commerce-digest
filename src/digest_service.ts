import { createServer } from "node:http";
import { buildReceiptDigest, digestRequestSchema } from "./receipt_digest.js";

const port = Number(process.env.PORT ?? 3000);

createServer((request, response) => {
  if (request.method !== "POST" || request.url !== "/weekly-digest") {
    response.writeHead(404).end();
    return;
  }

  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    try {
      const parsed = digestRequestSchema.safeParse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      if (!parsed.success) {
        response.writeHead(400, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ error: "invalid_digest_request", issues: parsed.error.issues }));
        return;
      }

      const digest = buildReceiptDigest(parsed.data);
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(digest));
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "invalid_json" }));
    }
  });
}).listen(port, () => console.log(`Digest service listening on http://localhost:${port}`));
