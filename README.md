# Proyecto Delta — Buscador web (Basado en Google Chrome)

Buscador web propio hecho para la entrega de **El Polo Educativo**.
Desarrollado por **Alpha SK Studios y Lukas**.

**Página online:** [https://betashookr.github.io/proyecto-delta/](https://betashookr.github.io/Proyecto-Delta/#inicio)

## ¿Qué hace?
- **Inicio** animado con buscador que te lleva a búsquedas reales (Web, Videos y Imágenes).
- **Iniciar sesión** y **Registrarse** con validaciones reales.
- **Base de datos de cuentas** (guardada en el navegador con `localStorage`; las contraseñas se guardan hasheadas con SHA-256).
- Modo claro / oscuro y accesos directos a sitios conocidos.

## Estructura
```
proyecto-delta/
├── index.html                 # Toda la página (HTML + CSS + JavaScript en un archivo)
├── README.md                  # Este archivo
└── .github/workflows/deploy.yml  # Publica solo en GitHub Pages cada vez que se sube un cambio
```

## Tecnologías
HTML, CSS y JavaScript puro. Sin librerías externas (solo las fuentes de Google Fonts).

---
Alpha SK Studios · 2026

## Servidor de cuentas (opcional, Cloudflare)
La página funciona sola con guardado local. Para cuentas reales en la nube:
1. Cloudflare → Workers & Pages → KV → **Create namespace** llamado `delta_cuentas`.
2. En el proyecto Pages `proyecto-delta` → **Settings → Functions → KV namespace bindings** → Add:
   - Variable name: `CUENTAS`  ·  KV namespace: `delta_cuentas`
3. Redeploy. Listo: registro e inicio de sesión quedan en el servidor (`/functions/api/`).
