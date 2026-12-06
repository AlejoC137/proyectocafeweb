import { createClient } from "@supabase/supabase-js";
import { handleCommerceRequest } from "./_commerce/handlers.js";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "4.5mb",
    },
  },
};

async function handleMediaUpload(req, res) {
  const mediaApiKey = process.env.MEDIA_SERVER_API_KEY;
  if (!mediaApiKey) {
    return res.status(500).json({
      error: "Falta configurar MEDIA_SERVER_API_KEY en las variables de entorno de Vercel.",
    });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: "Variables de Supabase no configuradas en el servidor.",
    });
  }

  const { fileName, dataBase64, folder, subfolder, overwrite } = req.body || {};
  if (!fileName || !dataBase64) {
    return res.status(400).json({
      error: "Se requieren fileName y dataBase64 para subir la imagen.",
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data: cfg, error: cfgError } = await supabase
      .from("media_server_config")
      .select("public_url, online")
      .eq("id", "default")
      .single();

    const baseUrl = cfg?.public_url?.trim().replace(/\/+$/, "");
    if (cfgError || !cfg?.online || !baseUrl) {
      return res.status(503).json({
        error: "El Personal Media Server está desconectado o sin URL pública activa.",
      });
    }

    const upstreamRes = await fetch(`${baseUrl}/api/admin/upload`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": mediaApiKey,
      },
      body: JSON.stringify({
        fileName,
        dataBase64,
        folder: folder || "proyectocafe-galeria",
        ...(subfolder ? { subfolder } : {}),
        ...(overwrite !== undefined ? { overwrite } : {}),
      }),
    });

    const text = await upstreamRes.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      const looksLikeHtml = /<!doctype\s+html|<html[\s>]/i.test(text);
      const cfErrorMatch = text.match(/Error\s+(\d{3,4})/i);
      const errorMsg = looksLikeHtml
        ? `El túnel del Personal Media Server no responde (HTTP ${upstreamRes.status}${cfErrorMatch ? `, Cloudflare ${cfErrorMatch[1]}` : ""}). Verifica que el servidor local esté encendido.`
        : text || `HTTP ${upstreamRes.status}`;
      payload = { error: errorMsg };
    }

    return res.status(upstreamRes.status).json(payload);
  } catch (err) {
    console.error("Error en media upload proxy:", err);
    return res.status(502).json({
      error: err.message || "Error al conectar con el Personal Media Server",
    });
  }
}

const DEFAULT_OG_IMAGE =
  "https://gmothqjjqvbxshvvlbrq.supabase.co/storage/v1/object/public/assets/banner_social.jpg";

const MEDIA_REF_REGEX =
  /^(?:media:\/\/|(?:https?:\/\/(?:[a-z0-9-]+\.trycloudflare\.com|localhost:4880|127\.0\.0\.1:4880)\/media\/))(img|thumb)\/([a-f0-9]+)/i;

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractMediaId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const match = rawUrl.trim().match(MEDIA_REF_REGEX);
  return match ? match[2] : null;
}

async function resolveOgImage(supabase, rawBanner) {
  const trimmed = typeof rawBanner === "string" ? rawBanner.trim() : "";
  if (!trimmed) {
    return { url: DEFAULT_OG_IMAGE, type: "image/jpeg" };
  }

  const mediaId = extractMediaId(trimmed);
  if (mediaId) {
    try {
      const { data: cfg, error: cfgError } = await supabase
        .from("media_server_config")
        .select("public_url, online")
        .eq("id", "default")
        .single();

      const baseUrl = cfg?.public_url?.trim().replace(/\/+$/, "");
      if (!cfgError && cfg?.online && baseUrl && baseUrl.startsWith("https://")) {
        return {
          url: `${baseUrl}/media/thumb/${mediaId}?w=1200&fmt=jpeg`,
          type: "image/jpeg",
        };
      }
    } catch (err) {
      console.warn("No se pudo consultar media_server_config en api/share:", err?.message);
    }
    return { url: DEFAULT_OG_IMAGE, type: "image/jpeg" };
  }

  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return { url: trimmed, type: null };
  }

  return { url: DEFAULT_OG_IMAGE, type: "image/jpeg" };
}

function formatEventDate(fecha) {
  if (!fecha) return "";
  try {
    const parsed = new Date(`${fecha}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return fecha;
    return parsed.toLocaleDateString("es-CO", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch {
    return fecha;
  }
}

function buildOgDescription(evento) {
  const metaParts = [];
  const formattedDate = formatEventDate(evento.fecha);
  if (formattedDate) {
    metaParts.push(`📅 ${formattedDate}${evento.horaInicio ? ` · ${evento.horaInicio}` : ""}`);
  }
  if (evento.valor && String(evento.valor).trim()) {
    metaParts.push(`🎟️ ${String(evento.valor).trim()}`);
  }

  const header = metaParts.join(" | ");
  const body = (evento.decripcion || "").trim() || "Te invitamos a este evento en Proyecto Café.";
  const combined = header ? `${header} — ${body}` : body;

  if (combined.length <= 220) return combined;
  return `${combined.slice(0, 217).trimEnd()}...`;
}

export default async function handler(req, res) {
  if (req.query?.commerce) {
    return handleCommerceRequest(req, res);
  }

  if (req.method === "POST") {
    return handleMediaUpload(req, res);
  }

  const { id, from } = req.query;

  // Si no hay id, redirige al inicio
  if (!id) {
    return res.redirect(302, "/");
  }

  const targetPath = from === "EventosOffer" ? `/EventosOffer?id=${encodeURIComponent(id)}` : `/inscripcion/${encodeURIComponent(id)}`;
  const host = req.headers["x-forwarded-host"] || req.headers.host || "proyectocafeweb.vercel.app";
  const proto = req.headers["x-forwarded-proto"] || "https";
  const canonicalUrl = `${proto}://${host}${targetPath}`;

  // IMPORTANTE: En el entorno Node.js de Vercel, se usa process.env, no import.meta.env
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.warn("Variables de Supabase (VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY) no encontradas en el entorno del servidor API. Redirigiendo directo.");
    return res.redirect(302, targetPath);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    let resolveId = id;
    if (id.length < 36) {
      const { data: allIds } = await supabase.from("Agenda").select("_id");
      const match = allIds?.find((e) => e._id && e._id.toString().toLowerCase().startsWith(id.toLowerCase()));
      if (match) resolveId = match._id;
    }

    if (resolveId.length < 36) {
      return res.redirect(302, targetPath);
    }

    const { data: evento, error } = await supabase
      .from("Agenda")
      .select("nombreES, bannerIMG, decripcion, fecha, horaInicio, valor")
      .eq("_id", resolveId)
      .single();

    if (error || !evento) {
      return res.redirect(302, targetPath);
    }

    const rawTitle = evento.nombreES || "Inscripción de Evento";
    const rawDescription = buildOgDescription(evento);
    const { url: rawImageUrl, type: imageMimeType } = await resolveOgImage(supabase, evento.bannerIMG);

    const title = escapeHtml(rawTitle);
    const description = escapeHtml(rawDescription);
    const imageUrl = escapeHtml(rawImageUrl);
    const safeCanonicalUrl = escapeHtml(canonicalUrl);
    const safeTargetPath = escapeHtml(targetPath);

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} | Proyecto Café</title>

  <!-- Open Graph / WhatsApp / Facebook -->
  <meta property="og:site_name" content="Proyecto Café" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="🎟️ ${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${imageUrl}" />
  <meta property="og:image:secure_url" content="${imageUrl}" />
  ${imageMimeType ? `<meta property="og:image:type" content="${imageMimeType}" />` : ""}
  <meta property="og:image:alt" content="${title}" />
  <meta property="og:url" content="${safeCanonicalUrl}" />

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="🎟️ ${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${imageUrl}" />

  <script>
    window.location.replace(${JSON.stringify(targetPath)});
  </script>
</head>
<body style="background-color: #fafafa; font-family: sans-serif; text-align: center; padding-top: 50px;">
  <p>Cargando información del evento...</p>
  <a href="${safeTargetPath}" style="color: #ff6600; text-decoration: none; font-weight: bold;">
    Haz clic aquí si no eres redirigido automáticamente
  </a>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).send(html);
  } catch (err) {
    console.error("Error grave en api/share:", err);
    return res.redirect(302, targetPath);
  }
}
