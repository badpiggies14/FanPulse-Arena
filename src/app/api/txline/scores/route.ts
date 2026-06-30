import { proxyTxlineStream } from "@/lib/txline-proxy";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  return proxyTxlineStream("scores", request);
}
