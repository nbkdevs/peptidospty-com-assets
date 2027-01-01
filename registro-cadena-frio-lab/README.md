# Registro de Cadena de Frío de Laboratorio

Aplicación web pequeña y autónoma para controlar el almacenamiento de materiales de laboratorio. Registra temperaturas de refrigeradores y recipientes de transporte, detecta desviaciones del rango de 2 a 8 °C (configurable por equipo) y calcula los plazos de conservación de soluciones preparadas.

*English: Self-hosted, offline laboratory cold-chain temperature logger with excursion detection and a JSON API.*

> **Solo para uso en laboratorio e investigación. No es consejo médico.**

## Funciones

- Registro de lecturas para varios equipos, con responsable y observaciones.
- Gráfica de temperatura y alertas por lecturas por encima o por debajo del rango.
- Estimación del tiempo fuera de rango, desviación acumulada y temperatura cinética media.
- Detección de períodos sin lecturas.
- Lista de soluciones preparadas ordenada por fecha límite, con avisos a partir de 72 horas antes del vencimiento.
- Importación y exportación CSV, y respaldo completo en JSON.
- API JSON para integrar datos de sensores u otros sistemas.
- Sin dependencias adicionales y sin acceso a servicios externos.

## Ejecutar

Imagen para `linux/amd64` y `linux/arm64`.

```bash
docker run -d --name registro-cadena-frio -p 8080:8080 iamnazzal/registro-cadena-frio-lab:1.0.0
```

Abra `http://localhost:8080`. Para ver la interfaz con datos, pulse **Cargar datos de ejemplo**.

| Variable | Valor predeterminado | Descripción |
|---|---|---|
| `PORT` | `8080` | Puerto HTTP del servidor. |
| `HOST` | `0.0.0.0` | Dirección de escucha. |

La imagen puede ejecutarse sin permisos de escritura:

```bash
docker run -d --rm --read-only -p 8080:8080 iamnazzal/registro-cadena-frio-lab:latest
```

## API JSON

- `GET /api/salud`: estado del servicio.
- `GET /api`: lista de operaciones disponibles.
- `POST /api/temperatura`: analiza una serie de lecturas.
- `POST /api/soluciones`: calcula plazos de conservación.

```bash
curl -s http://localhost:8080/api/temperatura \
  -H 'Content-Type: application/json' \
  -d '{"minimoC":2,"maximoC":8,"lecturas":[
    {"fecha":"2026-12-31T08:00:00-05:00","temperaturaC":4.5},
    {"fecha":"2026-12-31T09:00:00-05:00","temperaturaC":9.2},
    {"fecha":"2026-12-31T10:00:00-05:00","temperaturaC":5.0}
  ]}'

curl -s http://localhost:8080/api/soluciones \
  -H 'Content-Type: application/json' \
  -d '{"soluciones":[
    {"nombre":"Solución de referencia","lote":"LOT-001","fechaPreparacion":"2026-12-31T08:00:00-05:00","diasConservacion":14}
  ]}'
```

Las fechas deben estar en formato ISO 8601 e incluir su zona horaria. Cada serie admite hasta 2000 lecturas.

## Criterios de cálculo

Los límites del rango son inclusivos. La duración de cada desviación se estima manteniendo el valor de una lectura hasta la siguiente. Si dos lecturas están separadas por más de 12 horas (`intervaloMaximoHoras`), ese intervalo se marca como período sin registros y no se suma a la duración estimada. La temperatura cinética media se calcula con una razón entre energía de activación y constante de los gases de 10000 K.

Use siempre el plazo de conservación indicado en la ficha técnica del material o en el procedimiento de su laboratorio.

## Datos y privacidad

El servidor no guarda los registros ni envía datos a terceros. La interfaz almacena los registros en el navegador utilizado; descargue respaldos JSON para conservarlos. La aplicación no incluye autenticación, por lo que debe usarse en una red local o detrás de un proxy con control de acceso.

## Referencias

- Referencia de laboratorio: [péptidos en Panamá](https://www.peptidospty.com/).
- Herramienta complementaria: [Calculadora de Reconstitución de Viales](https://huggingface.co/spaces/iamnazzal/reconstitucion-vial-lab).

## Licencia

MIT
