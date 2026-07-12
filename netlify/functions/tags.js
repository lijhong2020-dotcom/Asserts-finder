const SUPABASE_URL = "https://qubumwoojyugbrjwjbjx.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF1YnVtd29vanl1Z2JyandqYmp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM3NjcyMjcsImV4cCI6MjA5OTM0MzIyN30.3PZPKQe1_D68jvHzJ1NGUArR0JpWT0L96rZ8UWJsSDs";
const https = require("https");

const headers = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "content-type": "application/json",
};

async function supabaseRpc(name, body) {
  const payload = JSON.stringify(body || {});
  const url = new URL(`${SUPABASE_URL}/rest/v1/rpc/${name}`);
  const text = await new Promise((resolve, reject) => {
    const request = https.request(
      {
        hostname: url.hostname,
        path: url.pathname,
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "content-type": "application/json",
          "content-length": Buffer.byteLength(payload),
          prefer: "return=representation",
        },
        timeout: 12000,
      },
      (response) => {
        let output = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          output += chunk;
        });
        response.on("end", () => {
          if (response.statusCode < 200 || response.statusCode >= 300) {
            reject(new Error(`Supabase ${response.statusCode}: ${output}`));
            return;
          }
          resolve(output);
        });
      },
    );
    request.on("timeout", () => request.destroy(new Error("Supabase request timed out")));
    request.on("error", reject);
    request.write(payload);
    request.end();
  });
  return text ? JSON.parse(text) : null;
}

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  try {
    if (event.httpMethod === "GET") {
      const data = await supabaseRpc("asset_finder_list_tags", {});
      return { statusCode: 200, headers, body: JSON.stringify(data || []) };
    }

    if (event.httpMethod === "POST") {
      const payload = JSON.parse(event.body || "{}");
      await supabaseRpc("asset_finder_set_tag", {
        p_asset_id: payload.assetId,
        p_tag: payload.tag,
        p_status: payload.status,
      });
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true }) };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: String(error?.message || error),
        code: error?.code || error?.cause?.code || "",
        cause: error?.cause ? String(error.cause?.message || error.cause) : "",
      }),
    };
  }
};
