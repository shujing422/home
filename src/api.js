const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "x-content-type-options": "nosniff",
};

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

/**
 * Shared edge API router used by both Cloudflare Workers (`src/worker.js`)
 * and Cloudflare Pages Functions (`functions/api/[[path]].js`).
 */
export async function handleApiRequest(request, env, runtime = "cloudflare-workers") {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: JSON_HEADERS });
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return jsonResponse({ error: "Method Not Allowed" }, 405, {
      allow: "GET, HEAD, OPTIONS",
    });
  }

  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, "");

  if (pathname === "/api/health") {
    return jsonResponse(
      {
        status: "ok",
        runtime,
        colo: request.cf?.colo ?? "local",
        timestamp: new Date().toISOString(),
      },
      200,
      { "cache-control": "no-store" }
    );
  }

  if (pathname === "/api/profile") {
    if (!env?.ASSETS?.fetch) {
      return jsonResponse({ error: "Static assets binding unavailable" }, 500);
    }

    const dataUrl = new URL("/data.json", url.origin);
    const assetRes = await env.ASSETS.fetch(new Request(dataUrl.toString(), { method: "GET" }));
    if (!assetRes.ok) {
      return jsonResponse({ error: "Failed to load profile data" }, assetRes.status);
    }

    const body = request.method === "HEAD" ? null : await assetRes.text();
    return new Response(body, {
      status: 200,
      headers: {
        ...JSON_HEADERS,
        "cache-control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    });
  }

  return jsonResponse(
    {
      error: "Not Found",
      endpoints: ["/api/health", "/api/profile"],
    },
    404
  );
}
