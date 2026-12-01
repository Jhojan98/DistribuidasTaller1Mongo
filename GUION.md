# Guion: MongoDB distribuido con el caso Hobbies

**Duración objetivo: menos de 8 minutos.** Presentan **Kevin, Jhojan y Saregom**. Las frases entre `>` son para decir en voz alta; las indicaciones entre corchetes son acciones de pantalla. Habla sencillo: cada idea sale de un comando y su resultado, sin teoría de más.

| Tiempo | Presenta | En pantalla | Idea |
| --- | --- | --- | --- |
| 0:00–1:40 | Kevin | Los nodos y Exp. 1 | Cómo creamos el replica set; replicación de escritura |
| 1:40–3:40 | Jhojan | Exp. 2 y Exp. 3 | Documentos flexibles; cambio de primario y quórum |
| 3:40–6:30 | Saregom | Exp. 4 y conclusiones | Rendimiento en paralelo; cierre |

## Preparación antes de grabar

Desde la raíz del repositorio ejecutar `docker compose up -d`. Si la base no está cargada, seguir el apartado **Arranque** del [README](README.md) (iniciar réplica, cargar datos en `mongo1` y también en `mongo_single`). Comprobar que `mongo1` sea primario:

```bash
docker compose exec mongo1 mongosh --quiet --eval "rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))"
```

Dejar abiertas **tres terminales de mongosh**, una por nodo (mongo1, mongo2, mongo3), ya dentro de `hobbies_mongo` con `use hobbies_mongo`. Tener a mano una terminal del sistema para `docker compose stop/start`. Los comandos están en el README listos para copiar y pegar; úsalos tal cual. Los tiempos del Exp. 4 cambian entre ensayos: leer los números que salgan en pantalla.

## 0:00–1:40 · Kevin: los nodos y la replicación de escritura

**0:00–0:55 · Entrada.** [Mostrar el `docker-compose.yml` o un diagrama de los cuatro contenedores y luego la tabla comparativa del README.]

> Hola, somos Kevin, Jhojan y Saregom. En el primer taller montamos un clúster con CockroachDB; ahora repetimos el mismo caso de estudio, con los mismos datos, pero sobre MongoDB.

> Para crear los nodos levantamos cuatro contenedores con Docker. Tres de ellos (mongo1, mongo2 y mongo3) forman el grupo distribuido o replicas y ellos mismos se organizan: eligen quién manda. El cuarto contenedor, mongo_single, queda suelto, fuera del grupo, y lo usaremos al final solo para comparar rendimiento.

> La clave es cómo se reparten el trabajo. En esta replica los tres nodos guardan **la misma copia completa** de la base de datos; no se parten la información entre ellos. De esos tres, MongoDB elige **uno solo como primario**, y los otros dos quedan como secundarios. El primario es el único que recibe las escrituras y los secundarios copian de forma automática todo lo que escribe el primario, y sirven para leer.

**0:55–1:40 · Experimento 1: replicación de escritura.** [Terminal 1 = mongo1. Insertar el estudiante de 100 años.]

> En el primer experimento queremos comprobar la replicación: que un dato escrito solo en el primario aparezca también en los secundarios. Para eso escribo en mongo1 un estudiante nuevo de cien años.

```javascript
db.estudiantes.insertOne({ _id: 9999, nombre: "Matusalen Perez", edad: 100, codigo: "99999999999", hobbies: [{ hobby_id: 1, nombre: "Hacer serenatas a sordos", realizaciones: [] }] })
```

[Terminal 2 = mongo2. Lanzar el top 3 de estudiantes más viejos del README.]

> Ahora desde mongo2, leo el top tres de estudiantes más viejos. Como el nuevo estudiante tiene cien años, sale de primero.

[Terminal 3 = mongo3. La misma consulta.]

> Y desde mongo3 aparece igual. El punto es este: escribimos en un solo nodo, el primario, y el dato llegó solo a los otros dos. MongoDB replica las escrituras del primario a los secundarios de forma automática.

[Terminal 1 = mongo1. Borrar el estudiante de prueba con `deleteOne({ _id: 9999 })`.]

## 1:40–3:40 · Jhojan: documentos flexibles y cambio de primario

**1:40–2:30 · Experimento 2: flexibilidad de los documentos.** [Terminal 1 = mongo1. Los dos `updateOne` del README.]

> En el segundo experimento vamos a ver la flexibilidad de los documentos de MongoDB: la libertad de agregar campos a unos estudiantes sin tocar a los demás. En SQL, para guardar un dato nuevo como la película favorita, tendríamos que agregar una columna a toda la tabla, y esa columna quedaría vacía para los quinientos estudiantes. En MongoDB cada documento es independiente: le agrego los campos de película favorita solo a Paula y a Catalina, y los demás ni se enteran.

[Terminal 2 = mongo2. Lanzar el top 3 por dinero del README.]

> Desde otro nodo consulto el top tres de estudiantes que más dinero ganaron, que es la suma del valor de sus recompensas. Resulta que Paula y Catalina son justo las dos que más ganaron, así que salen de primeras con sus campos nuevos de película a la vista. El tercer estudiante no tiene esos campos, y eso está bien: en una misma colección pueden convivir documentos con distinta forma. Eso es la flexibilidad del modelo de documentos, algo que una tabla SQL rígida no permite.

[Terminal 1 = mongo1. Limpiar con el `updateMany ... $unset` del README.]

**2:30–3:40 · Experimento 3: cambio de rol y quórum.** [Mostrar `rs.status()...` con mongo1 como PRIMARY. Terminal del sistema: `docker compose stop mongo1`.]

> El tercer experimento prueba la tolerancia a fallos: qué pasa cuando se cae el primario y hasta dónde aguanta el clúster. Primero confirmo que mongo1 es el primario, y lo apago para simular que se nos cae el nodo principal.

[Terminal 2 = mongo2. Repetir el mapa de roles.]

> Al quedarse sin primario, los nodos vivos votan y eligen uno nuevo: miro los roles desde mongo2 y veo que ahora mongo2 es el primario. Esa elección solo puede ocurrir si hay mayoría de nodos vivos; con dos de tres todavía la hay, así que el clúster sigue aceptando escrituras. Inserto un hobby nuevo y funciona.

```javascript
db.hobbies.insertOne({ _id: 101, nombre: "Coleccionar agua de streamers" })
```

[Terminal del sistema: `docker compose stop mongo3`. Terminal 2 = mongo2: mapa de roles e intento de inserción.]

> Ahora apago mongo3. Queda un solo nodo, y uno solo no es mayoría. Mongo2 deja de ser primario y vuelve a secundario. Si intento insertar, falla con un error de "not primary". Sin quórum, MongoDB prefiere no escribir antes que guardar datos sin respaldo de la mayoría.

[Terminal del sistema: `docker compose start mongo1 mongo3` para restaurar.]

## 3:40–6:30 · Saregom: rendimiento en paralelo y cierre

**3:40–5:40 · Experimento 4: nodos distribuidos vs nodo aislado.** [Explicar brevemente la consulta pesada.]

> Para el último experimento aprovechamos que los secundarios también pueden atender lecturas. Usamos una consulta muy pesada: despliega las dos mil realizaciones, cruza la colección consigo misma varias veces y calcula rankings y percentiles; por eso tarda e imprime su tiempo. La idea es correrla dos veces al mismo tiempo y comparar dos escenarios.

[Caso A: dos terminales, una en mongo1 y otra en mongo2, lanzar `consulta_pesada.mongodb.js` a la vez.]

> Primero los nodos distribuidos: lanzo una consulta en mongo1 y otra en mongo2 a la vez. Como son dos máquinas distintas, cada una atiende una consulta y se reparten el trabajo. Anotamos los tiempos.

[Caso B: dos terminales, ambas en mongo_single, lanzar la misma consulta a la vez.]

> Ahora el nodo aislado: dos terminales del mismo mongo_single, las mismas dos consultas a la vez. Aquí las dos caen sobre una sola máquina y tienen que pelear por la misma CPU.

> Al comparar los tiempos, las consultas sobre nodos distribuidos terminan antes que las del nodo aislado. La razón es sencilla: distribuir deja que cada nodo trabaje en paralelo, mientras que el aislado hace las dos cosas con un solo procesador. Esa es la ventaja de tener varias copias en varios nodos.

**5:40–6:30 · Conclusiones.** [Mostrar la sección de conclusiones del README.]

> En resumen: con la replicación escribimos en el primario y el dato aparece solo en los secundarios. Con los documentos flexibles agregamos campos a unos pocos estudiantes sin tocar a los demás. Con el quórum el clúster elige un nuevo primario mientras haya mayoría, y bloquea la escritura cuando no la hay. Y repartiendo las consultas pesadas entre nodos terminamos más rápido. Frente a CockroachDB, que reparte los datos y escribe en cualquier nodo, MongoDB replica todo en cada nodo y concentra la escritura en un primario. Cada diseño sirve para cosas distintas. Somos Kevin, Jhojan y Saregom. Gracias.

## Ensayo y recuperación

Cronometrar una lectura en voz alta con los comandos ya copiados. Si se acerca a ocho minutos, recortar las pausas entre consultas del Exp. 1 y la explicación del Exp. 4. Si `mongo1` no es primario al empezar, esperar unos segundos y volver a mirar `rs.status()`. Después de apagar nodos en el Exp. 3, restaurar siempre con `docker compose start mongo1 mongo3`; si el dataset quedó modificado, recargarlo con `docker compose exec -T mongo1 mongosh --quiet /work/cargar_datos.mongodb.js`.
