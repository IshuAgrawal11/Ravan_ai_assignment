export function getAgentscopeUrl(): string {
  return (process.env.AGENTSCOPE_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  );
}

export function getAgentscopeHeaders(
  options: { json?: boolean } = { json: true }
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (options.json !== false) {
    headers["Content-Type"] = "application/json";
  }
  const internalToken = process.env.AGENTSCOPE_INTERNAL_TOKEN?.trim();
  if (internalToken) {
    headers["x-internal-token"] = internalToken;
  }
  return headers;
}
