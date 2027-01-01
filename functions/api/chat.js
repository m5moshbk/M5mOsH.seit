import { M5MOSH_PROJECT_CONTEXT } from "../lib/project-context.js";

const MODEL = "@cf/zai-org/glm-4.7-flash";
const MAX_BODY_BYTES = 24_000;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 5_000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function onRequestPost({ request, env }) {
  if (!env.M5MOSH_ACCESS_TOKEN) {
    return json({
      error: "AI_BACKEND_NOT_CONFIGURED",
      message: "لم يتم تفعيل بوابة الدخول الآمنة بعد. يلزم إعداد M5MOSH_ACCESS_TOKEN وربط Workers AI في Cloudflare."
    }, 503);
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!safeEqual(token, env.M5MOSH_ACCESS_TOKEN)) {
    return json({ error: "UNAUTHORIZED", message: "رمز الدخول غير صحيح أو غير موجود." }, 401);
  }

  if (!env.AI || typeof env.AI.run !== "function") {
    return json({ error: "AI_BINDING_MISSING", message: "ارتباط Workers AI غير مفعّل في بيئة النشر." }, 503);
  }

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: "PAYLOAD_TOO_LARGE", message: "حجم الطلب أكبر من الحد المسموح." }, 413);
  }

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: "PAYLOAD_TOO_LARGE", message: "حجم الطلب أكبر من الحد المسموح." }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return json({ error: "INVALID_JSON", message: "تعذر قراءة الطلب." }, 400);
  }

  if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > MAX_MESSAGES) {
    return json({ error: "INVALID_MESSAGES", message: "أرسل من رسالة واحدة إلى 20 رسالة." }, 400);
  }

  const messages = [];
  for (const item of body.messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") {
      return json({ error: "INVALID_MESSAGE", message: "تنسيق إحدى الرسائل غير صالح." }, 400);
    }
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_CHARS) {
      return json({ error: "INVALID_MESSAGE_LENGTH", message: "كل رسالة يجب ألا تتجاوز 5000 حرف." }, 400);
    }
    messages.push({ role: item.role, content });
  }

  const system = [
    "أنت M5mOsH SUPER INTELLIGENCE، مساعد تقني عربي أولاً.",
    "كن دقيقاً وصريحاً، وميّز بين الحقائق والافتراضات وما لم يتم اختباره.",
    "لا تدّع امتلاك ذاكرة أو الوصول إلى مشاريع أو ملفات أو أدوات غير موصولة فعلياً.",
    "لا تنفذ إجراءات خارجية أو تغييرات إنتاجية دون موافقة صريحة ومحددة.",
    "ساعد في التخطيط والبرمجة والتحليل والتوثيق، واشرح المصطلحات التقنية بالعربية.",
    "لا تكشف الأسرار أو تطلب من المستخدم وضع مفاتيح API في المحادثة.",
    "استخدم سجل مشاريع M5mOsH التالي كسياق تاريخي أولي فقط، وميّز المؤكد من غير المؤكد:",
    M5MOSH_PROJECT_CONTEXT
  ].join("\n");

  try {
    const result = await env.AI.run(MODEL, {
      messages: [{ role: "system", content: system }, ...messages],
      max_tokens: 1200,
      temperature: 0.35
    });
    const answer =
      result?.response ||
      result?.choices?.[0]?.message?.content ||
      result?.output_text ||
      "";
    if (typeof answer !== "string" || !answer.trim()) {
      return json({ error: "EMPTY_MODEL_RESPONSE", message: "لم يرجع النموذج إجابة قابلة للعرض." }, 502);
    }
    return json({ answer, model: MODEL, provider: "Cloudflare Workers AI" });
  } catch (error) {
    return json({
      error: "MODEL_REQUEST_FAILED",
      message: "تعذر إكمال طلب الذكاء الاصطناعي. راجع إعداد Workers AI وسجل أخطاء Pages.",
      detail: String(error?.message || "unknown").slice(0, 240)
    }, 502);
  }
}
