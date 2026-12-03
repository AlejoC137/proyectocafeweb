import { createClient } from "@supabase/supabase-js";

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

export default async function handler(req, res) {
  if (req.method === "POST") {
    return handleMediaUpload(req, res);
  }

  const { id } = req.query;

  // Si no hay id, redirige al inicio
  if (!id) {
    return res.redirect(302, "/");
  }

  // IMPORTANTE: En el entorno Node.js de Vercel, se usa process.env, no import.meta.env
  // Asegúrate de que estas variables estén configuradas en los Settings de tu proyecto en Vercel
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.warn("Variables de Supabase (VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY) no encontradas en el entorno del servidor API. Redirigiendo directo.");
    // Redirección directa como de costumbre si no está configurado el servidor en Vercel
    return res.redirect(302, `/inscripcion/${id}`);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    let resolveId = id;
    if (id.length < 36) {
      const { data: allIds } = await supabase.from("Agenda").select('_id');
      const match = allIds?.find(e => e._id && e._id.toString().toLowerCase().startsWith(id.toLowerCase()));
      if (match) resolveId = match._id;
    }

    if (resolveId.length < 36) {
       // Si no pudo resolver el ID, redirige directo para que el front-end maneje el NotFound. Esto previene un crash 400 del servidor.
       return res.redirect(302, `/inscripcion/${id}`);
    }

    const { data: evento, error } = await supabase
      .from("Agenda")
      .select("nombreES, bannerIMG, decripcion")
      .eq("_id", resolveId)
      .single();

    if (error || !evento) {
      return res.redirect(302, `/inscripcion/${id}`);
    }

    const title = evento.nombreES || "Inscripción de Evento";
    const description = (evento.decripcion && evento.decripcion.length > 0) ? evento.decripcion : "Te invitamos a este gran evento.";
    
    // Si no tiene imagen asignada, usa un logo/imagen vacía.
    const imageUrl = evento.bannerIMG || "https://proyectocafeweb.vercel.app/android-chrome-512x512.png"; // Usa una imagen genérica real si la tienes

    // Construimos la vista para el Robot de WhatsApp
    const html = `
      <!DOCTYPE html>
      <html lang="es">
      <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${title}</title>

          <!-- Open Graph / Social Meta Tags -->
          <meta property="og:title" content="🎟️ ${title}" />
          <meta property="og:description" content="${description}" />
          <meta property="og:image" content="${imageUrl}" />
          <meta property="og:image:secure_url" content="${imageUrl}" />
          <meta property="og:image:alt" content="Banner del Evento" />
          <meta property="og:url" content="https://proyectocafeweb.vercel.app/api/share?id=${id}" />
          <meta property="og:type" content="website" />
          
          <!-- Recomienda a WhatsApp/Twitter que muestre una tarjeta grande -->
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:image" content="${imageUrl}" />
          
          <!-- Redirección ultra rápida vía JavaScript -->
          <script>
            window.location.replace("/inscripcion/${id}");
          </script>
      </head>
      <body style="background-color: #fafafa; font-family: sans-serif; text-align: center; padding-top: 50px;">
          <p>Cargando información del evento...</p>
          <a href="/inscripcion/${id}" style="color: #ff6600; text-decoration: none; font-weight: bold;">
            Haz clic aquí si no eres redirigido automáticamente
          </a>
      </body>
      </html>
    `;

    res.setHeader("Content-Type", "text/html");
    // Memoria caché para que el enlace comparta muy rápido y Vercel no sufra
    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).send(html);

  } catch (err) {
    console.error("Error grave en api/share:", err);
    return res.redirect(302, `/inscripcion/${id}`);
  }
}
