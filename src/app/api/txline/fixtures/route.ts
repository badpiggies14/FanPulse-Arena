export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const fixturesEndpoint = "https://txline.txodds.com/api/fixtures/snapshot";

export async function GET() {
  const jwt = process.env.TXLINE_JWT;
  const apiToken = process.env.TXLINE_API_TOKEN;

  if (!jwt || !apiToken) {
    return Response.json(
      { error: "TxLINE credentials are not configured on the server." },
      { status: 503 },
    );
  }

  try {
    const upstream = await fetch(fixturesEndpoint, {
      cache: "no-store",
      headers: {
        Authorization: `Bearer ${jwt}`,
        "X-Api-Token": apiToken,
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
    });

    if (!upstream.ok) {
      return Response.json(
        { error: "TxLINE fixtures snapshot is unavailable." },
        { status: upstream.status || 502 },
      );
    }

    const payload = await upstream.json();

    return Response.json(payload, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { error: "TxLINE fixtures snapshot request failed." },
      { status: 502 },
    );
  }
}
