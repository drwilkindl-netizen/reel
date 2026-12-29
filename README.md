Videos Animados 

Aplicación web para crear **Reels de Instagram (9:16, 1080×1920)** a partir de un solo tema. Escribe tu idea, revisa y ajusta las escenas en vivo, y descarga el video y la portada listos para publicar.

![Icono wreel](./assets/icon-192.png)

## Qué incluye

- **Generación instantánea desde un tema** sin configuración obligatoria ni claves API.
- **Modo Gemini IA opcional**: configura tu propia clave API de [Google AI Studio](https://aistudio.google.com/apikey) desde **Configurar IA** (se guarda únicamente en tu navegador).
- **Vista previa vertical 9:16 en vivo** (Canvas 1080×1920) con:
  - 5 paletas visuales (Coral, Oro, Azul, Esmeralda, Editorial)
  - 4 estilos de subtítulos (Impacto Viral, Editorial Limpio, Tarjeta Translúcida, Minimalista Inferior)
  - Fondo animado con geometría *wreel* y grano de cine
  - Fotos de fondo opcionales por escena con movimiento *Ken Burns*
  - Guía visual de zonas seguras de Instagram
- **Audio integrado**: música sintetizada con Web Audio API (Lo-Fi Chill, Pulso Urbano, Inspirador Suave) + narración de vista previa en español (Web Speech API).
- **Exportación real en el navegador**:
  - Video vertical descargable (`MP4` o `WebM` según compatibilidad del navegador vía `MediaRecorder`)
  - Portada PNG `1080×1920`
- **Editor completo**: edita títulos, etiquetas, subtítulos, duraciones, ordena/añade/elimina escenas, copia la descripción con hashtags y guarda tu historial localmente.
- **PWA lista para móvil**: incluye `manifest.webmanifest` y el icono **wreel** en múltiples tamaños.

## Uso local

Como es una aplicación web estática (HTML + CSS + ES Modules), puedes abrirla con cualquier servidor local:

```bash
python3 -m http.server 8080
```

Luego abre `http://localhost:8080` en tu navegador.

## Publicar en GitHub Pages

1. Ve a **Settings → Pages** en este repositorio de GitHub.
2. En **Build and deployment**, selecciona **Deploy from a branch**.
3. Elige la rama `main` y la carpeta `/ (root)`, luego guarda.
4. En unos minutos estará disponible en `https://drwilkindl-netizen.github.io/reel/`.

## Estructura del proyecto

```text
reel/
├── index.html
├── styles.css
├── manifest.webmanifest
├── assets/
│   ├── reel-icon.jpg
│   ├── icon-512.png
│   ├── icon-192.png
│   ├── favicon-64.png
│   └── wreel-mark.svg
└── js/
    ├── app.js         # Controlador principal del estudio
    ├── palettes.js    # Paletas, tonos, subtítulos y temas rápidos
    ├── generator.js   # Generador local en español + Gemini IA opcional
    ├── renderer.js    # Renderizador Canvas 1080×1920
    ├── audio.js       # Música Web Audio API + voz Web Speech API
    ├── exporter.js    # Exportación de video (MediaRecorder) y portada PNG
    └── storage.js     # Persistencia en localStorage
```

## Privacidad

- No hay servidor propio ni base de datos externa.
- El historial de Reels y tu clave API opcional de Gemini se guardan únicamente en el `localStorage` de tu navegador.
