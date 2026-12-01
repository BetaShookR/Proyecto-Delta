// Servidor de REGISTRO de cuentas (Cloudflare Pages Function).
// Guarda cada cuenta en la base de datos KV "CUENTAS".
// La contraseña nunca se guarda tal cual: se guarda su hash SHA-256 + salt.

function responder(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json" },
  });
}

// mezcla salt + contraseña y devuelve el hash en texto hexadecimal
async function hashear(salt, pass) {
  const datos = new TextEncoder().encode(salt + ":" + pass);
  const buf = await crypto.subtle.digest("SHA-256", datos);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function onRequestPost({ request, env }) {
  if (!env.CUENTAS) return responder({ ok: false, error: "El servidor no tiene base de datos conectada." }, 500);

  let body;
  try { body = await request.json(); }
  catch (e) { return responder({ ok: false, error: "Datos inválidos." }, 400); }

  const usuario = (body.usuario || "").trim();
  const correo = (body.correo || "").trim();
  const clave = body.clave || "";

  // validaciones en el servidor (no se confía solo en la página)
  if (usuario.length < 3) return responder({ ok: false, error: "El usuario necesita al menos 3 letras." });
  if (!/^[\w.\-]{3,20}$/.test(usuario)) return responder({ ok: false, error: "El usuario solo puede tener letras, números, punto o guion." });
  if (!correo.includes("@")) return responder({ ok: false, error: "Poné un correo válido." });
  if (clave.length < 4) return responder({ ok: false, error: "La contraseña necesita al menos 4 caracteres." });

  const claveUser = "user:" + usuario.toLowerCase();
  const claveMail = "mail:" + correo.toLowerCase();

  // ¿ya existe el usuario o el correo?
  if (await env.CUENTAS.get(claveUser)) return responder({ ok: false, error: "Ese usuario ya existe." });
  if (await env.CUENTAS.get(claveMail)) return responder({ ok: false, error: "Ese correo ya está registrado." });

  const salt = crypto.randomUUID();
  const hash = await hashear(salt, clave);
  const cuenta = { usuario, correo, hash, salt, fecha: Date.now() };

  await env.CUENTAS.put(claveUser, JSON.stringify(cuenta));
  await env.CUENTAS.put(claveMail, usuario.toLowerCase()); // índice para poder entrar con el correo

  return responder({ ok: true, usuario, correo });
}
