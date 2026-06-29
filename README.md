# 🗺️ GeoDistance Finder

**GeoDistance Finder** es una aplicación web avanzada para calcular distancias, planificar rutas y descubrir lugares interesantes (waypoints/landmarks) impulsada por inteligencia artificial.

Importada originalmente desde Firebase Studio, esta aplicación está optimizada para producción tanto en servidores Node estándar como a través de contenedores Docker (ideal para TrueNAS).

## ✨ Características Principales

- 📍 **Cálculo de Rutas**: Traza rutas entre diferentes puntos y agrega paradas intermedias de manera dinámica.
- 🤖 **Integración de IA (Genkit AI)**: Utiliza **Google GenAI** a través del framework Genkit para descubrir lugares relevantes durante tu ruta.
- 🗺️ **Mapas Interactivos**: Integración completa con **Leaflet** y mapeo de *Open Street Maps*.
- 📂 **Importación GPX**: Sube archivos `.gpx` para visualizar tus propias rutas pregrabadas.
- 🌗 **Modo Oscuro/Claro**: Soporte nativo para cambio de tema dinámico gracias a `next-themes`.
- 🌐 **Internacionalización Dinámica**: Soporte bilingüe **Inglés / Español** en tiempo real (gracias a `next-intl`), donde los textos cambian al instante sin recargar la web y con URLs amigables (`/en/`, `/es/`).
- 🎨 **Diseño Moderno y Responsivo**: Construido con **Tailwind CSS** y componentes accesibles de **shadcn/ui** (Radix UI).
- 🐳 **Listo para Contenedores**: Soporte de Docker nativo optimizado con construcción *Multi-Stage* y exportación estática (`output: 'standalone'`).

## 🛠️ Tecnologías Utilizadas

- **Framework**: Next.js 15 (App Router)
- **Lenguaje**: TypeScript
- **Estilos**: Tailwind CSS & shadcn/ui
- **Manejo de Mapas**: React-Leaflet + Leaflet API
- **Internacionalización**: next-intl 3.x (Localización nativa RSC y cliente)
- **Inteligencia Artificial**: Genkit AI / Google GenAI
- **Formularios**: React Hook Form + Zod

## 🚀 Guía de Inicio (Desarrollo Local)

Asegúrate de tener instalado **Node.js (versión 20 o superior)**.

1. **Instalar dependencias:**
   ```bash
   npm install
   ```
2. **Levantar el entorno de desarrollo:**
   ```bash
   npm run dev
   ```
3. Abre [http://localhost:9002](http://localhost:9002) (o el puerto que te asigne consola) en tu navegador.

## 📦 Producción y Despliegue (Docker / TrueNAS)

La aplicación está lista para empaquetarse de manera eficiente en una imagen de Docker.

1. **Construir la imagen:**
   Desde la raíz del proyecto, ejecuta:
   ```bash
   docker build -t geodistance-finder:latest .
   ```
2. **Ejecutar el contenedor:**
   ```bash
   docker run -p 3000:3000 geodistance-finder:latest
   ```

**Nota para Truenas SCALE:** Si hospedas tu proyecto aquí, puedes crear una "Custom App", apuntar a tu Tag de Docker, exponer el Container Port *3000* a tu Node Port deseado (por ejemplo *9002*), ¡y tendrás tu aplicación corriendo 24/7!

---
_Desarrollado con Genkit AI y Map data from Open Street Maps por Alejandro Alzate Calad._
