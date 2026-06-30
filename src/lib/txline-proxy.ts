const txlineEndpoints = {
  odds: "https://txline.txodds.com/api/odds/stream",
  scores: "https://txline.txodds.com/api/scores/stream",
} as const;

type TxlineStream = keyof typeof txlineEndpoints;

const streamHeaders = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};

function eventStreamError(stream: TxlineStream, message: string, status = 502) {
  const payload = JSON.stringify({
    stream,
    message,
    ts: Date.now(),
  });

  return new Response(`event: txline-error\ndata: ${payload}\n\n`, {
    status,
    headers: streamHeaders,
  });
}

export async function proxyTxlineStream(stream: TxlineStream, request: Request) {
  const jwt = process.env.TXLINE_JWT;
  const apiToken = process.env.TXLINE_API_TOKEN;

  if (!jwt || !apiToken) {
    return eventStreamError(
      stream,
      "TxLINE credentials are not configured on the server.",
      503,
    );
  }

  try {
    const upstream = await fetch(txlineEndpoints[stream], {
      cache: "no-store",
      signal: request.signal,
      headers: {
        Authorization: `Bearer ${jwt}`,
        "X-Api-Token": apiToken,
        Accept: "text/event-stream",
        "Cache-Control": "no-cache",
      },
    });

    if (!upstream.ok || !upstream.body) {
      return eventStreamError(
        stream,
        `TxLINE ${stream} stream is unavailable.`,
        upstream.status || 502,
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: streamHeaders,
    });
  } catch (error) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }

    return eventStreamError(
      stream,
      error instanceof Error
        ? "TxLINE stream connection failed."
        : "TxLINE stream connection failed unexpectedly.",
      502,
    );
  }
}
