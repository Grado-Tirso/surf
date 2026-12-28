# Bitácora de surf

App para registrar sesiones de surf en el iPhone. Funciona sin internet y se instala desde Safari con "Agregar a inicio".

- Las sesiones, las tablas del quiver y las capturas viven solo en el teléfono. Este repositorio tiene el código, no datos.
- `lector.js` lee las capturas de la tabla Forecast de Surfline en el teléfono, con Tesseract (Apache 2.0) y la forma de los dígitos de `letra.js`.
- `respaldo.js` hace la copia en un ZIP y la copia automática en un repositorio privado.
- `surfline.json` es la lista de spots: id, nombre, latitud, longitud, país y zona.

En cada versión hay que subir VERSION en `sw.js` y en `index.html`; si no coinciden, el teléfono no la instala. Los archivos pesados (`PESADOS` en `sw.js`) no se vuelven a descargar en cada versión: si cambia alguno, hay que subir el número de `BASE`.

`coach.js` tiene el criterio para recomendar tabla: un punto de partida por tipo, medidas, ola, periodo y viento, que se corrige con las sesiones parecidas del usuario. `recorte.js` quita el fondo liso a las fotos de las tablas. Todo corre en el teléfono; las fotos de tiendas se piden desde ahí y no se guardan en este repositorio.
