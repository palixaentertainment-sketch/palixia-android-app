import { createClient } from "npm:@supabase/supabase-js@2";

type NotificationRecord = {
  id: string;
  recipient_id: string;
  kind: string;
  message: string;
  link_url: string | null;
};

type WebhookPayload = {
  type: "INSERT";
  table: "notifications";
  schema: "public";
  record: NotificationRecord;
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const admin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  // The database webhook must authenticate with the project's service-role JWT.
  // A normal signed-in user must never be allowed to fan out push notifications.
  if (!serviceRoleKey || request.headers.get("Authorization") !== `Bearer ${serviceRoleKey}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: WebhookPayload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (payload?.type !== "INSERT" || payload?.schema !== "public" ||
      payload?.table !== "notifications" || !payload.record?.recipient_id ||
      !payload.record?.message) {
    return Response.json({ error: "Unsupported notification event" }, { status: 400 });
  }

  const { data: devices, error } = await admin
    .from("device_push_tokens")
    .select("expo_push_token")
    .eq("user_id", payload.record.recipient_id);

  if (error) {
    console.error("Could not load push devices", error.message);
    return Response.json({ error: "Could not load recipient devices" }, { status: 500 });
  }

  if (!devices?.length) {
    return Response.json({ ok: true, sent: 0, reason: "No registered devices" });
  }

  const title = payload.record.kind
    ? `Palixia · ${payload.record.kind.replaceAll("_", " ")}`
    : "Palixia";
  const messages = devices.map((device) => ({
    to: device.expo_push_token,
    title,
    body: payload.record.message.slice(0, 500),
    sound: "default",
    priority: "high",
    channelId: "palixia-updates",
    data: { link_url: payload.record.link_url ?? "/notifications" }
  }));

  const tickets: unknown[] = [];
  for (let offset = 0; offset < messages.length; offset += 100) {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(messages.slice(offset, offset + 100))
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("Expo push service rejected batch", response.status, result);
      return Response.json({ error: "Push provider rejected the request" }, { status: 502 });
    }
    if (Array.isArray(result.data)) tickets.push(...result.data);
  }

  return Response.json({ ok: true, sent: tickets.length, tickets });
});
