# Hobbies: bases de datos distribuidas y MongoDB

El taller actualizado está en [mongo/README.md](mongo/README.md). Incluye un replica set de tres nodos, carga del mismo dataset usado por `DistribuidasTaller1`, las 16 consultas equivalentes y experimentos de replicación, campo `pais`, tolerancia a fallos y rendimiento.

Los archivos de la raíz (`Hobbies.sql`, `Hobbies.mongodb.js`, `docs/`, `docker-compose.yml`) son el avance previo de comparación SQL/NoSQL. Usan el esquema anterior con `correo_electronico` y `ESTUDIANTE_HOBBY`; se conservan para consulta histórica. Para el taller actual usa exclusivamente `mongo/`.
