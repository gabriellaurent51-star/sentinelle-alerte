// Accès du robot : base de données, IA et contrôle du secret d'appel. Les valeurs viennent des secrets Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

export const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
export const CLE_IA = Deno.env.get("ANTHROPIC_API_KEY");
export const MODELE = Deno.env.get("CLAUDE_MODEL") ?? "claude-haiku-5-5";

export function appelIA(corps: unknown): Promise<Response> {
  return fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", signal: AbortSignal.timeout(60000),
    headers: { "x-api-key": CLE_IA!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify(corps),
  });
}

export async function appelAutorise(req: Request): Promise<boolean> {
  const s = req.headers.get("x-veille-secret") ?? "";
  const { data } = await db.rpc("verifier_secret_veille", { p: s });
  return !!data;
}
