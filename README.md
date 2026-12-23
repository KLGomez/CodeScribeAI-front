# CodeScribe AI — Frontend Application (`CodeScribeAI-front`)

> **Single Page Application (SPA) moderna desarrollada con React 19, TypeScript, Vite y Tailwind CSS v4 para la generación, exploración interactiva y exportación de documentación técnica asistida por IA.**

---

## 🌟 Características Principales

- **Interfaz de Usuario Reactiva y Fluida:** Construida con React 19 y empaquetada con Vite con división de código por rutas (`React.lazy`) para optimizar el bundle de producción.
- **Flujo de Autenticación por Código de Un Solo Uso:** Canje seguro de código efímero (`POST /auth/exchange`) tras el callback de GitHub OAuth (scopes mínimos de perfil `read:user`, `user:email`, sin permisos sobre repositorios), garantizando que los tokens JWT nunca queden expuestos en URLs, historial de navegación o logs.
- **Suscripción SSE Segura y Resiliente:** Conexión continua a `/jobs/:id/stream` utilizando `@microsoft/fetch-event-source` con cabecera `Authorization: Bearer <token>`, sin reintentos en errores HTTP definitivos (`401`, `403`, `404`, `429`), timeout de inactividad (180s) y mapeo tipificado de errores (`DAILY_CAP_REACHED`, `FREE_LIMIT_REACHED`, `SERVICE_PAUSED`).
- **Integración Nativa con Notion:** Selector dinámico de páginas compartidas en el workspace del usuario y exportación en un solo clic, delegando la gestión de credenciales en el backend.
- **Visor Seguro de Documentación:**
  - Descomposición automática en tarjetas por cada sección arquitectónica (`## `).
  - Índice lateral adhesivo (TOC) para navegación rápida.
  - **Renderizado seguro de diagramas Mermaid:** Configurado con `securityLevel: 'strict'` y sanitizado activamente con **DOMPurify** para mitigar cualquier vector de XSS vía SVG inyectado.
  - Bloques de código con resaltado de sintaxis y copiado rápido.
  - Exportación directa a Markdown descargable e impresión / PDF.
- **Soporte Completo de Modo Oscuro:** Selector de tema (`Claro`, `Oscuro`, `Sistema`) con persistencia en `localStorage`.
- **Tour Interactivo con Driver.js:** Recorrido guiado paso a paso para nuevos desarrolladores en la página de demostración (`/demo`).
- **Demo Estático Curado ($0 LLM):** Acceso instantáneo en `/demo` con datos curados locales y diagramas Mermaid reales, sin requerir autenticación ni consumir cuota de IA.

---

## 🛠️ Stack Tecnológico

- **Biblioteca Core:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Empaquetador:** [Vite](https://vitejs.dev/)
- **Estilos:** [Tailwind CSS v4](https://tailwindcss.com/) (`@tailwindcss/vite`, `@tailwindcss/typography`)
- **Enrutamiento:** [React Router v7](https://reactrouter.com/)
- **Gestión de Estado Global:** [Zustand 5](https://zustand-demo.pmnd.rs/)
- **Peticiones y Caché:** [TanStack React Query v5](https://tanstack.com/query/latest) + [Axios](https://axios-http.com/)
- **Streaming SSE:** `@microsoft/fetch-event-source`
- **Renderizado de Markdown y Diagramas:** `react-markdown`, `remark-gfm`, `react-syntax-highlighter`, `mermaid`, `dompurify`
- **Tour Interactivo:** `driver.js`
- **Pruebas y Calidad:** Vitest 5.0, Testing Library, Oxlint

---

## ⚙️ Variables de Entorno

| Variable | Tipo / Valor | Obligatoria en Prod | Descripción |
|---|---|:---:|---|
| `VITE_API_URL` | URL (ej: `https://api.codescribe.ejemplo.com/api`) | **Sí** | URL base de la API del backend. Debe apuntar al prefijo `/api`. |
| `VITE_GITHUB_OAUTH_URL` | URL | No | URL opcional directa de inicio de GitHub OAuth (default: `${VITE_API_URL}/auth/github`). |
| `VITE_APP_URL` | URL (ej: `https://codescribe.ejemplo.com`) | Recomendada | URL pública del frontend usada para resolver etiquetas `og:url`, `og:image` y `canonical` en `index.html`. |

---

## 🔍 Alcance y Limitaciones

- **Repositorios Públicos:** CodeScribe AI analiza exclusivamente repositorios públicos de GitHub. El código enviado para generar documentación se procesa mediante **Google Gemini API** (no envíes repositorios con secretos o datos confidenciales).
- **Capacidad de Análisis:** Cada solicitud analiza hasta **20 archivos principales** con un límite de **6.000 caracteres por archivo** y un tamaño de paquete agregado de **80.000 caracteres**. Repositorios que superen estas dimensiones mostrarán un aviso de cobertura parcial en la documentación generada.
- **Modo Demo (`/demo`):** Demostración estática curada en el navegador con consumo `$0` de LLM y sin sesión de backend.

---

## 🚀 Puesta en Marcha Local (Node.js 24)

### 1. Instalar Dependencias
```bash
npm install
```

### 2. Iniciar Servidor de Desarrollo
```bash
npm run dev
```
La aplicación estará disponible en `http://localhost:5173`.

### 3. Compilar para Producción
```bash
npm run build
```

---

## 🧪 Pruebas, Linter y Auditoría

```bash
# Ejecutar suite de pruebas con Vitest
npm test

# Linter ultrarrápido con Oxlint (0 errores, 0 advertencias)
npm run lint

# Auditoría de dependencias de producción
npm audit --omit=dev --audit-level=high
```

---

## ☁️ Despliegue ($0 Cloudflare Pages / Vercel) y Docker

### Cloudflare Pages / Vercel Hobby ($0)
- **`public/_headers`**: Configura cabeceras estrictas (`CSP` sin `'unsafe-inline'` en `script-src`, `X-Frame-Options: DENY`, `nosniff`) y caché inmutable para `/assets/*` en Cloudflare Pages.
- **`vercel.json`**: Configura cabeceras de seguridad equivalentes y rewrites SPA (`/(.*) -> /index.html`) en Vercel.

### Docker + Nginx Unprivileged
El frontend incluye un `Dockerfile` multi-stage (`node:24-alpine` + `nginxinc/nginx-unprivileged:alpine`) que sirve la SPA en el puerto **8080** con cabeceras de seguridad heredadas en todos los bloques (`nginx-security-headers.conf`):

```bash
# Construir la imagen validando URLs de producción (aborta si VITE_API_URL está vacío o apunta a localhost)
docker build \
  --build-arg VITE_API_URL=https://api.codescribe.ejemplo.com/api \
  --build-arg VITE_APP_URL=https://codescribe.ejemplo.com \
  --build-arg REQUIRE_PROD_URLS=true \
  -t codescribe-frontend .

# Ejecutar el contenedor
docker run -d -p 8080:8080 -e API_ORIGIN=https://api.codescribe.ejemplo.com --name codescribe-front codescribe-frontend
```

---

## Seguimiento de análisis

El panel recupera los trabajos activos de la cuenta al abrirse. Usa hasta tres conexiones SSE y consulta por HTTP cada cinco segundos los trabajos restantes. Si una conexión se corta, conserva el último progreso confirmado y consulta el estado por HTTP. El botón **Reconectar** permite retomar el seguimiento en tiempo real.

**Cancelar análisis** está disponible mientras el trabajo siga en cola. Una vez iniciado, el procesamiento continúa. El cupo incluye documentos guardados y análisis pendientes. El consumo acumulado se conserva aunque se elimine un documento.

Si el servidor no confirma un envío, consulta **Mis Documentaciones** antes de repetirlo. El cliente evita reenviar automáticamente las solicitudes de creación.

## 📄 Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](./LICENSE) para más información.
