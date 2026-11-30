import { createClient } from "@supabase/supabase-js";

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "4.5mb",
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Método no permitido" });
  }

  const mediaApiKey = process.env.MEDIA_SERVER_API_KEY;
  if (!mediaApiKey) {
    return res.status(500).json({
      error:
        "Falta configurar MEDIA_SERVER_API_KEY en las variables de entorno de Vercel.",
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
        error:
          "El Personal Media Server está desconectado o sin URL pública activa.",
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
      payload = { error: text || `HTTP ${upstreamRes.status}` };
    }

    return res.status(upstreamRes.status).json(payload);
  } catch (err) {
    console.error("Error en /api/media-upload:", err);
    return res.status(502).json({
      error: err.message || "Error al conectar con el Personal Media Server",
    });
  }
}
