export async function onRequestGet({ env }) {
  const configured = Boolean(env.AI && typeof env.AI.run === "function");
  return new Response(JSON.stringify({
    service: "M5mOsH AI",
    status: configured ? "ready" : "setup_required",
    access_control: false,
    workers_ai: Boolean(env.AI && typeof env.AI.run === "function"),
    memory: "browser-local-only",
    project_knowledge: "not-connected",
    timestamp: new Date().toISOString()
  }), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}
