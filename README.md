# analisis-dep

**Interfaz web de una plataforma de análisis estadístico de fútbol** para Liga MX y las cinco grandes ligas europeas:
cartelera con marcadores en vivo, pronósticos del día, bitácora de aciertos, comparativa de equipos, simulación de
temporada y una página que explica con honestidad qué tan confiable es el modelo.

![Angular](https://img.shields.io/badge/Angular-19-DD0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![SSR](https://img.shields.io/badge/SSR-Angular-DD0031?logo=angular&logoColor=white)
![Signals](https://img.shields.io/badge/Signals-OnPush-F78D2C)
![Responsive](https://img.shields.io/badge/Responsive-375%20px%20en%20adelante-121213)

> [!IMPORTANT]
> Las probabilidades son **estimaciones estadísticas** y pueden fallar. No garantizan resultados ni ganancias.
> La diferencia entre el modelo y el mercado de apuestas se muestra como **desacuerdo**, nunca como oportunidad.

![Pronósticos del día](docs/screenshots/pronosticos.png)

---

## Contenido

- [La plataforma](#la-plataforma)
- [Páginas](#páginas)
- [Capturas](#capturas)
- [Decisiones de diseño](#decisiones-de-diseño)
- [Aspectos técnicos](#aspectos-técnicos)
- [Instalación](#instalación)
- [Scripts](#scripts)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Autor](#autor)

---

## La plataforma

analisis-dep está formada por tres proyectos:

```mermaid
flowchart LR
    U([Usuario]) --> F["analisis-dep<br/>Angular · este repositorio"]
    F -->|HTTP /api| B["analisis-dep-api<br/>NestJS"]
    B -->|lectura y escritura| DB[(MySQL)]
    B -->|HTTP local| M["analisis-dep-model<br/>FastAPI"]
    M -->|solo lectura| DB
    B --> AF[API-Football]
    B --> OA[The Odds API]
```

| Proyecto | Papel |
|---|---|
| **analisis-dep** | Este repositorio: la interfaz web. |
| **analisis-dep-api** | Backend: datos, sincronización automática, bitácora y API. |
| **analisis-dep-model** | Modelos estadísticos en Python que calculan las predicciones. |

---

## Páginas

| Página | Qué muestra |
|---|---|
| **Cartelera** | Partidos del día por liga, con marcador en vivo, probabilidades del modelo y del mercado. |
| **Pronósticos** | «Lo más probable del día» y todos los mercados de cada partido con su acierto histórico. |
| **Análisis del partido** | Pronóstico, equipos, mercado y estadísticas del partido, en pestañas. |
| **Bitácora** | Cada pronóstico guardado antes del partido y si se cumplió, con resumen y gráfica de calibración. |
| **Comparativa** | Dos equipos lado a lado: fuerza según el modelo, estadísticas, forma, tabla e historial directo. |
| **Escenarios** | Simulación del resto de la temporada, escenarios «¿y si…?» y partidos hipotéticos. |
| **Desempeño del modelo** | Qué tan confiable es el modelo, comparado con el mercado de apuestas, explicado sin tecnicismos. |

---

## Capturas

| | |
|---|---|
| **Cartelera**<br/>![Cartelera](docs/screenshots/cartelera.png) | **Análisis del partido**<br/>![Análisis del partido](docs/screenshots/partido.png) |
| **Bitácora**<br/>![Bitácora](docs/screenshots/bitacora.png) | **Comparativa**<br/>![Comparativa](docs/screenshots/comparativa.png) |
| **Escenarios**<br/>![Escenarios](docs/screenshots/escenarios.png) | **Desempeño del modelo**<br/>![Desempeño del modelo](docs/screenshots/desempeno.png) |

<p align="center">
  <img src="docs/screenshots/movil.png" alt="Vista en celular" width="320" /><br/>
  <em>Vista en celular (375 px)</em>
</p>

---

## Decisiones de diseño

- **Tema oscuro con regla 60-30-10:** fondo `#121213`, secundario `#F78D2C` y un acento rojo.
- **Modelo en naranja y mercado en gris** en todas las gráficas, para comparar de un vistazo.
- **Una sola barra apilada** para local, empate y visitante, en lugar de tres barras separadas.
- **Estados en texto** («Se cumplió», «No se cumplió», «Pendiente: faltan estadísticas»), sin palomitas ni tachas
  que se confundan con «pronóstico correcto».
- **Honestidad ante todo:** avisos de «pocos datos» cuando la muestra es chica, el mercado presentado como la
  referencia a superar y los desacuerdos grandes señalados como cautela.
- **Sin rojo ni verde para «bueno» o «malo»**: las diferencias se marcan con flechas y texto.

---

## Aspectos técnicos

- **Angular 19** con **componentes standalone**, **signals** y detección de cambios **OnPush**.
- **Renderizado en servidor (SSR)**.
- **Gráficas en SVG propio**, sin librerías de gráficas: calibración, barras agrupadas, líneas semanales, mapas de
  calor e intervalos de confianza.
- **Estado en la URL:** filtros, liga, fecha, equipos y escenarios viven en la dirección, así que cualquier vista se
  puede recargar o compartir.
- **Marcadores en vivo** con actualización periódica mientras hay partidos en juego.
- **Responsivo** desde 375 px, sin desbordes horizontales: las tablas pasan a tarjetas en celular.
- **Esqueletos de carga** del mismo tamaño que el contenido, para evitar saltos de diseño.
- **Accesibilidad:** navegación con teclado y textos completos para lectores de pantalla.

---

## Instalación

Requisitos: Node.js 20 y el backend **analisis-dep-api** corriendo en `http://localhost:3000`, con su servicio de
modelos y MySQL.

```powershell
npm install
npm start
```

Abre http://localhost:4200. La dirección del backend se configura en `src/environments/environment.ts` (`apiUrl`).

---

## Scripts

| Comando | Qué hace |
|---|---|
| `npm start` | Servidor de desarrollo en el puerto 4200 |
| `npm run build` | Compila para producción en `dist/` |
| `npm test` | Corre las pruebas unitarias |

---

## Estructura del proyecto

```text
analisis-dep/
├── src/app/
│   ├── core/
│   │   ├── mocks/        # Datos simulados para las pruebas
│   │   ├── models/       # Tipos de las respuestas de la API
│   │   ├── services/     # Comunicación con el backend
│   │   ├── state/        # Estado de la cartelera
│   │   └── utils/        # Formatos, nombres de mercados y estados en texto
│   ├── features/
│   │   ├── bitacora/
│   │   ├── cartelera/    # Incluye las pestañas de liga
│   │   ├── coming-soon/  # Página provisional «Próximamente», hoy sin ruta
│   │   ├── comparativa/
│   │   ├── desempeno/
│   │   ├── escenarios/
│   │   ├── partido/      # Análisis del partido
│   │   └── pronosticos/
│   ├── layout/           # Barra superior y estructura general
│   └── shared/
│       ├── components/   # Componentes reutilizables (lista de mercados, avisos, barra de resultado)
│       └── pipes/        # Formato de fechas, horas y porcentajes
├── src/environments/     # Dirección del backend
└── docs/
    ├── api-samples/      # Respuestas de ejemplo de cada endpoint
    └── screenshots/      # Capturas de este README
```

---

## Autor

**Ricardo Martínez** · Desarrollador Full Stack · Durango, México
GitHub: [richmtx](https://github.com/richmtx)