// Servidor de Proyecto Delta (Cloudflare Worker).
// Sirve la página (carpeta public) y la API de cuentas en /api/*.
// Base de datos: KV "CUENTAS". Contraseñas guardadas como hash SHA-256 + salt.

const DEMO = [
  { usuario: "andres", correo: "andres@delta.com", clave: "1234" },
  { usuario: "profe",  correo: "profe@delta.com",  clave: "delta2026" },
  { usuario: "admin",  correo: "admin@delta.com",  clave: "admin" },
  { usuario: "demo",   correo: "demo@delta.com",   clave: "demo" },
];

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

async function hashear(salt, pass) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(salt + ":" + pass));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function crearCuenta(env, usuario, correo, clave) {
  const salt = crypto.randomUUID();
  const cuenta = { usuario, correo, salt, hash: await hashear(salt, clave), record: 0, sector: 0, fecha: Date.now() };
  await env.CUENTAS.put("user:" + usuario.toLowerCase(), JSON.stringify(cuenta));
  await env.CUENTAS.put("mail:" + correo.toLowerCase(), usuario.toLowerCase());
  return cuenta;
}

// las cuentas de prueba se crean solas la primera vez
async function sembrarDemo(env) {
  if (await env.CUENTAS.get("sembrado")) return;
  for (const c of DEMO) if (!(await env.CUENTAS.get("user:" + c.usuario))) await crearCuenta(env, c.usuario, c.correo, c.clave);
  await env.CUENTAS.put("sembrado", "1");
}

async function nuevaSesion(env, usuario) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await env.CUENTAS.put("ses:" + token, usuario.toLowerCase(), { expirationTtl: 60 * 60 * 24 * 30 }); // 30 días
  return token;
}

async function usuarioDeToken(env, req) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return t ? await env.CUENTAS.get("ses:" + t) : null;
}

async function api(req, env, ruta) {
  if (ruta === "/api/ping") return json({ ok: !!env.CUENTAS });
  if (!env.CUENTAS) return json({ ok: false, error: "El servidor no tiene base de datos conectada." }, 500);
  await sembrarDemo(env);

  let body = {};
  if (req.method === "POST") { try { body = await req.json(); } catch (e) { return json({ ok: false, error: "Datos inválidos." }, 400); } }

  if (ruta === "/api/registro" && req.method === "POST") {
    const usuario = (body.usuario || "").trim(), correo = (body.correo || "").trim(), clave = body.clave || "";
    if (!/^[\w.\-]{3,20}$/.test(usuario)) return json({ ok: false, error: "Usuario de 3 a 20 letras, números, punto o guion." });
    if (!/^\S+@\S+\.\S+$/.test(correo)) return json({ ok: false, error: "Poné un correo válido." });
    if (clave.length < 4) return json({ ok: false, error: "La contraseña necesita al menos 4 caracteres." });
    if (await env.CUENTAS.get("user:" + usuario.toLowerCase())) return json({ ok: false, error: "Ese usuario ya existe." });
    if (await env.CUENTAS.get("mail:" + correo.toLowerCase())) return json({ ok: false, error: "Ese correo ya está registrado." });
    await crearCuenta(env, usuario, correo, clave);
    return json({ ok: true, usuario, correo, token: await nuevaSesion(env, usuario) });
  }

  if (ruta === "/api/login" && req.method === "POST") {
    const dato = (body.dato || "").trim().toLowerCase(), clave = body.clave || "";
    if (!dato || !clave) return json({ ok: false, error: "Completá usuario y contraseña." });
    let raw = await env.CUENTAS.get("user:" + dato);
    if (!raw) { const u = await env.CUENTAS.get("mail:" + dato); if (u) raw = await env.CUENTAS.get("user:" + u); }
    if (!raw) return json({ ok: false, error: "Esa cuenta no existe." });
    const c = JSON.parse(raw);
    if ((await hashear(c.salt, clave)) !== c.hash) return json({ ok: false, error: "Contraseña incorrecta." });
    return json({ ok: true, usuario: c.usuario, correo: c.correo, token: await nuevaSesion(env, c.usuario) });
  }

  // estadísticas del juego por cuenta (necesita sesión)
  if (ruta === "/api/stats") {
    const u = await usuarioDeToken(env, req);
    if (!u) return json({ ok: false, error: "Sesión vencida, volvé a iniciar sesión." }, 401);
    const raw = await env.CUENTAS.get("user:" + u);
    if (!raw) return json({ ok: false, error: "Cuenta no encontrada." }, 404);
    const c = JSON.parse(raw);
    if (req.method === "POST") {
      c.record = Math.max(c.record || 0, Math.floor(+body.record || 0));
      c.sector = Math.min(10, Math.max(c.sector || 0, Math.floor(+body.sector || 0)));
      await env.CUENTAS.put("user:" + u, JSON.stringify(c));
    }
    return json({ ok: true, record: c.record || 0, sector: c.sector || 0 });
  }

  return json({ ok: false, error: "Ruta no encontrada." }, 404);
}

export default {
  async fetch(req, env) {
    const ruta = new URL(req.url).pathname;
    if (ruta.startsWith("/api/")) {
      try { return await api(req, env, ruta); }
      catch (e) { return json({ ok: false, error: "Error del servidor." }, 500); }
    }
    return env.ASSETS.fetch(req); // la página
  },
};
