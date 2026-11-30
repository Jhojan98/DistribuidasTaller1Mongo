# 07. Rendimiento e Índices

Tanto en SQL como en NoSQL, una base de datos sin índices está condenada a realizar un escaneo completo de almacenamiento (**Sequential Scan** en SQL o **COLLSCAN** en MongoDB) con una complejidad temporal de $\mathcal{O}(N)$.

---

## 1. La Estructura B-Tree: El Corazón de Ambos Mundos

A pesar de sus diferencias de modelo, tanto **PostgreSQL** como el motor de almacenamiento de MongoDB (**WiredTiger**) emplean árboles **B-Tree** balanceados para sus índices primarios y secundarios.

```mermaid
graph TD
    Root["Nodo Raíz: [20 | 50]"]
    Root --> N1["Nodo Intermedio: [10]"]
    Root --> N2["Nodo Intermedio: [35]"]
    Root --> N3["Nodo Intermedio: [75]"]

    N1 --> L1["Hoja: Docs 1..10"]
    N2 --> L2["Hoja: Docs 21..35"]
    N3 --> L3["Hoja: Docs 51..75"]
```

- **Complejidad de Búsqueda:** $\mathcal{O}(\log N)$.
- **Costo en Escritura:** Cada inserción, actualización o eliminación debe reorganizar el árbol B-Tree en disco y memoria RAM.

---

## 2. Índices Multikey en MongoDB (La Gran Diferencia)

En SQL, una columna contiene un valor atómico (escalar). En MongoDB, un campo puede ser un **array de objetos**.

Cuando creas un índice sobre un campo dentro de un array, MongoDB genera automáticamente un **Índice Multikey**:

```javascript
// Del archivo Hobbies.mongodb.js (línea 162)
d.estudiantes.createIndex({ "hobbies.hobby_id": 1 });
```

### ¿Cómo opera internamente?
Si el estudiante `Ana` tiene 3 hobbies en su array (`[1, 2, 5]`), MongoDB inserta **3 entradas independientes en el árbol B-Tree**, todas apuntando al mismo documento en disco.

Esto permite que consultas como:
```javascript
d.estudiantes.find({ "hobbies.hobby_id": 2 })
```
se resuelvan en $\mathcal{O}(\log N)$ saltando directamente al documento de Ana sin inspeccionar todo el documento en memoria.

---

## 3. Comparativa de Índices Utilizados en el Proyecto

<!-- tabs:start -->

#### **PostgreSQL (Hobbies.sql)**

```sql
-- Creado automáticamente con PRIMARY KEY
CREATE INDEX estudiante_pkey ON ESTUDIANTE(ID);

-- Índice único para evitar correos duplicados
CREATE UNIQUE INDEX idx_estudiante_email
ON ESTUDIANTE(CORREO_ELECTRONICO);

-- Índice de clave foránea para optimizar JOINs
CREATE INDEX idx_estudiante_hobby_fk
ON ESTUDIANTE_HOBBY(ESTUDIANTE_ID);
```

#### **MongoDB (Hobbies.mongodb.js)**

```javascript
// 1. Índice multikey para hobbies embebidos
d.estudiantes.createIndex({ "hobbies.hobby_id": 1 });

// 2. Índice multikey para búsqueda por nombre de hobby
d.estudiantes.createIndex({ "hobbies.nombre": 1 });

// 3. Índice único para garantizar unicidad de correos
d.estudiantes.createIndex(
  { correo_electronico: 1 },
  { unique: true }
);
```

<!-- tabs:end -->

---

## 4. Diagnóstico de Rendimiento: `EXPLAIN`

Nunca asumas el rendimiento de una consulta; verifícalo con el planificador de ejecución del motor:

<!-- tabs:start -->

#### **En SQL (PostgreSQL)**

```sql
EXPLAIN ANALYZE
SELECT * FROM ESTUDIANTE WHERE CORREO_ELECTRONICO = 'ana.garcia@ejemplo.com';
```

Busca:
- `Index Scan using idx_estudiante_email`: Óptimo.
- `Seq Scan on estudiante`: Alerta, falta índice.

#### **En NoSQL (MongoDB)**

```javascript
d.estudiantes.find({ correo_electronico: "ana.garcia@ejemplo.com" })
  .explain("executionStats");
```

Busca en la salida JSON:
- `"stage": "IXSCAN"`: Óptimo (escaneo por índice).
- `"stage": "COLLSCAN"`: Alerta (escaneo de colección completa).
- `totalDocsExamined` vs `nReturned`: Si examinó 100,000 documentos para devolver 1, el índice es deficiente.

<!-- tabs:end -->

---

## 5. La Regla ESR (Equality, Sort, Range) para Índices Compuestos

Al diseñar índices compuestos que combinan varios campos en MongoDB:
1. **E - Equality:** Coloca primero los campos que se comparan con igualdad exacta (`{ estado: "activo" }`).
2. **S - Sort:** Coloca después los campos que definen el orden de salida (`.sort({ fecha: -1 })`).
3. **R - Range:** Coloca al final los campos que utilizan operadores de rango (`{ edad: { $gt: 20 } }`).
