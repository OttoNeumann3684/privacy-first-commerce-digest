import { createHash } from "node:crypto";

const BASE_URL = "https://api.infrai.cc";
const MAX_ATTEMPTS = 4;

type InfraiErrorBody = { code?: string; message?: string; hint?: string };
type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: InfraiErrorBody;
  metadata?: unknown;
};

export class InfraiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(error: InfraiErrorBody | undefined, status: number) {
    super(error?.message ?? error?.hint ?? "Infrai request was rejected");
    this.name = "InfraiError";
    this.code = error?.code ?? "INFRAI_REQUEST_REJECTED";
    this.status = status;
  }
}

function retryDelay(response: Response, attempt: number): number {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return seconds * 1_000;
    const dateDelay = Date.parse(retryAfter) - Date.now();
    if (dateDelay > 0) return dateDelay;
  }
  return 250 * 2 ** attempt;
}

const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

async function request<T>(path: string, body: unknown, idempotencyKey: string): Promise<T> {
  const apiKey = process.env.INFRAI_API_KEY;
  if (!apiKey) throw new Error("Set INFRAI_API_KEY before registering the digest");

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey
      },
      body: JSON.stringify(body)
    });

    const envelope = (await response.json()) as Envelope<T>;
    if (response.status === 429 && attempt < MAX_ATTEMPTS - 1) {
      await sleep(retryDelay(response, attempt));
      continue;
    }
    if (!envelope.ok) throw new InfraiError(envelope.error, response.status);
    if (response.status >= 500) throw new Error(`Infrai transport response ${response.status}`);
    if (envelope.data === undefined) throw new Error("Infrai response did not contain data");
    return envelope.data;
  }
  throw new Error("Retry attempts exhausted");
}

type CronCreateBody = { cron_expr: string; task: string };
type CronCreateData = { job_id: string };

export const infrai = {
  cron: {
    create(body: CronCreateBody): Promise<CronCreateData> {
      const key = createHash("sha256")
        .update(`${body.cron_expr}\n${body.task}`)
        .digest("hex");
      return request<CronCreateData>("/v1/cron/create", body, key);
    }
  }
};
