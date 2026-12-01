// Servidor de INICIO DE SESIÓN (Cloudflare Pages Function).
// Busca la cuenta en la base de datos KV "CUENTAS" (por usuario o por correo)
// y verifica la contraseña volviendo a calcular el hash con el salt guardado.

function responder(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json" },
  });
}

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

  const dato = (body.dato || "").trim().toLowerCase();
  const clave = body.clave || "";
  if (!dato || !clave) return responder({ ok: false, error: "Completá usuario y contraseña." });

  // 1) buscamos por nombre de usuario
  let raw = await env.CUENTAS.get("user:" + dato);
  // 2) si no está, probamos como correo (el índice nos da el usuario)
  if (!raw) {
    const user = await env.CUENTAS.get("mail:" + dato);
    if (user) raw = await env.CUENTAS.get("user:" + user);
  }
  if (!raw) return responder({ ok: false, error: "Esa cuenta no existe." });

  const cuenta = JSON.parse(raw);
  const hash = await hashear(cuenta.salt, clave);
  if (hash !== cuenta.hash) return responder({ ok: false, error: "Contraseña incorrecta." });

  return responder({ ok: true, usuario: cuenta.usuario, correo: cuenta.correo });
}
