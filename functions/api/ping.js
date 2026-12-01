// Dice si el servidor de cuentas está listo (si hay base de datos KV conectada).
// Si no hay KV, la página usa el guardado local del navegador como respaldo.
export const onRequestGet = ({ env }) =>
  new Response(JSON.stringify({ ok: !!env.CUENTAS }), {
    headers: { "content-type": "application/json" },
  });
