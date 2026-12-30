import { logCspReports } from "../../../lib/csp.ts";
import { REPORT_ONLY_CSP } from "../../../lib/security-headers.ts";

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (!REPORT_ONLY_CSP.enabled) return new Response(null, { status: 404 });

  const type = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (type !== "application/reports+json" && type !== "application/csp-report") {
    return new Response(null, { status: 415 });
  }
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }
  if (!request.body) return new Response(null, { status: 400 });

  // Bound the actual bytes even when the browser or proxy omits Content-Length.
  let payload: unknown;
  try {
    const bytes = new Uint8Array(MAX_BODY_BYTES);
    let size = 0;
    for await (const chunk of request.body) {
      if (size + chunk.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
      bytes.set(chunk, size);
      size += chunk.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size));
    payload = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }

  logCspReports(payload);

  return new Response(null, { status: 204 });
}
