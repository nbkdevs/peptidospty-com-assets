# Microsoft Edge Add-ons — Kit de Publicación

- **Paquete ZIP:** `/workspace/softrank/peptidospty/browser-kits/edge-ext.zip`
- **Logo (300×300):** `/workspace/softrank/peptidospty/browser-kits/edge-logo-300x300.png`
- **Tile promocional (440×280):** `/workspace/softrank/peptidospty/browser-kits/edge-tile-440x280.png`
- **Capturas (1280×800):**
  - `/workspace/softrank/peptidospty/browser-kits/edge-screenshot-1-1280x800.png`
  - `/workspace/softrank/peptidospty/browser-kits/edge-screenshot-2-1280x800.png`

## Metadatos del Store (Partner Center)

- **Idioma principal:** Español (es)
- **Nombre de la extensión:** Calculadora de Peso Molecular de Péptidos
- **Categoría:** Productividad (o Herramientas para desarrolladores / Educación)
- **URL del sitio web (Website URL):** `https://www.peptidospty.com/`
- **URL de soporte (Support URL):** `https://www.peptidospty.com/`
- **URL de política de privacidad (Privacy policy URL):** `https://www.peptidospty.com/politica-de-privacidad/`
- **Etiquetas (máx. 3):** `peptidos`, `quimica`, `laboratorio`

## Resumen breve (máx. 132 caracteres)

Calcula peso molecular, fórmula elemental, pI, carga neta por pH, índice GRAVY y extinción 280 nm de secuencias peptídicas sin conexión.

## Descripción detallada (sin mención al sitio web)

Calculadora de Peso Molecular de Péptidos es una utilidad científica ligera y 100% sin conexión diseñada para estudiantes, bioquímicos y técnicos de laboratorio que trabajan con secuencias peptídicas en código IUPAC de 1 letra.

Funciones principales:
- Cálculo inmediato de peso molecular promedio y monoisotópico en Daltons (Da).
- Generación de fórmula elemental (C, H, N, O, S) considerando la deshidratación de enlaces peptídicos y el agua terminal.
- Estimación del punto isoeléctrico (pI) y de la carga neta en cualquier valor de pH entre 0.0 y 14.0 mediante el modelo de Henderson-Hasselbalch.
- Índice de hidropatía GRAVY (escala de Kyte-Doolittle) con etiqueta orientativa de perfil (hidrofílico, equilibrado o hidrofóbico).
- Coeficiente de extinción molar a 280 nm (M⁻¹·cm⁻¹) para cisteínas reducidas y oxidadas (puentes disulfuro).
- Secuencias de ejemplo integradas y botón para copiar el resumen al cuaderno de laboratorio.

Privacidad y permisos:
- No solicita ningún permiso del navegador (`permissions: []`).
- No recopila datos, no usa rastreadores y no realiza peticiones de red.

Solo para uso en laboratorio e investigación. No es consejo médico.

## Declaración de propósito único (Single Purpose)

Proporcionar una calculadora local sin conexión de propiedades físico-químicas (peso molecular, fórmula, pI, carga neta, GRAVY y extinción UV a 280 nm) a partir de una secuencia peptídica IUPAC ingresada por el usuario.

## Justificación de permisos

Esta extensión no solicita ningún permiso en `manifest.json` (`"permissions": []`). Todos los cálculos se ejecutan localmente en el popup.

## Notas de certificación para el revisor (Certification Notes)

1. Haga clic en el icono de la extensión "Calculadora de Peso Molecular de Péptidos" en la barra de herramientas de Microsoft Edge.
2. El popup abrirá con la secuencia de ejemplo `GHK` y `pH 7.4`, mostrando peso promedio `340.38 Da`, fórmula `C14H24N6O4`, pI y carga neta.
3. Haga clic en el botón de ejemplo `CYWQC` para comprobar el cálculo del coeficiente de extinción a 280 nm (`6990 red. / 7115 ox.`).
4. Mueva el control deslizante de pH de `7.4` a `3.0` o `10.0` y verifique que la carga neta se actualiza en tiempo real.
5. Ingrese un carácter no estándar como `GHX` para verificar que aparece un mensaje de validación claro.
6. La extensión funciona completamente sin conexión, no requiere inicio de sesión y no declara permisos. Solo para uso en laboratorio e investigación. No es consejo médico.
