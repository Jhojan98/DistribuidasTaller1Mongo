# 04. Mecánica de Consultas y CRUD

A continuación se presenta la traducción técnica detallada entre el lenguaje declarativo **SQL (Álgebra Relacional)** y la API de manipulación y el **Aggregation Pipeline de MongoDB**.

---

## 1. Consultas Básicas: Filtros y Proyecciones

<!-- tabs:start -->

#### **SQL (PostgreSQL)**

```sql
-- Seleccionar estudiantes mayores de 20 años ordenados descendentemente
SELECT ID, NOMBRE, EDAD, CORREO_ELECTRONICO
FROM ESTUDIANTE
WHERE EDAD > 20
ORDER BY EDAD DESC;

-- Búsqueda por patrón de texto (insensible a mayúsculas)
SELECT ID, NOMBRE, EDAD
FROM ESTUDIANTE
WHERE NOMBRE ILIKE '%a%'
ORDER BY NOMBRE;
```

#### **NoSQL (MongoDB)**

```javascript
// Filtro por comparación ($gt) con proyección y ordenamiento (sort)
d.estudiantes.find(
  { edad: { $gt: 20 } },
  { _id: 1, nombre: 1, edad: 1, correo_electronico: 1 }
).sort({ edad: -1 });

// Búsqueda mediante expresión regular insensible a mayúsculas (/i)
d.estudiantes.find(
  { nombre: { $regex: /a/i } },
  { _id: 1, nombre: 1, edad: 1 }
).sort({ nombre: 1 });
```

<!-- tabs:end -->

---

## 2. Relaciones: ¿JOIN o Proyección Directa?

Cuando se desea consultar qué hobbies practica cada estudiante:

<!-- tabs:start -->

#### **SQL: Requiere 2 operaciones de JOIN**

```sql
SELECT
    e.ID AS estudiante_id,
    e.NOMBRE AS estudiante,
    h.ID AS hobby_id,
    h.NOMBRE AS hobby
FROM ESTUDIANTE e
JOIN ESTUDIANTE_HOBBY eh ON eh.ESTUDIANTE_ID = e.ID
JOIN HOBBY h ON h.ID = eh.HOBBY_ID
ORDER BY e.ID, h.ID;
```

> **Costo:** El motor escanea `ESTUDIANTE`, cruza índices con `ESTUDIANTE_HOBBY` y luego con `HOBBY`.

#### **NoSQL: Acceso Directo por Proyección (0 JOINs)**

```javascript
d.estudiantes.find(
  {},
  { _id: 0, nombre: 1, "hobbies.nombre": 1 }
);
```

> **Costo:** Acceso secuencial o por índice al documento. La relación ya está precalculada en memoria y disco.

<!-- tabs:end -->

---

## 3. Desanidación de Arrays (`$unwind`) vs Hechos Relacionales

Para ver cada realización histórica junto al hobby y la recompensa ganada:

<!-- tabs:start -->

#### **SQL: Join de 4 tablas**

```sql
SELECT
    rh.ID AS realizacion_id,
    e.NOMBRE AS estudiante,
    h.NOMBRE AS hobby,
    r.NOMBRE AS recompensa,
    r.VALOR AS valor_unitario,
    rh.FECHA
FROM REALIZACION_HOBBY rh
JOIN ESTUDIANTE e ON e.ID = rh.ESTUDIANTE_ID
JOIN HOBBY h ON h.ID = rh.HOBBY_ID
JOIN RECOMPENSA r ON r.ID = rh.RECOMPENSA_ID
ORDER BY rh.ID;
```

#### **NoSQL: Pipeline de Agregación con `$unwind`**

```javascript
d.estudiantes.aggregate([
  // 1. Descomponer el array de hobbies en un documento por hobby
  { $unwind: "$hobbies" },

  // 2. Descomponer el array de realizaciones dentro de cada hobby
  { $unwind: "$hobbies.realizaciones" },

  // 3. Proyectar y renombrar los campos al formato plano
  {
    $project: {
      _id: 0,
      realizacion_id: "$hobbies.realizaciones.realizacion_id",
      estudiante: "$nombre",
      hobby: "$hobbies.nombre",
      recompensa: "$hobbies.recompensa.nombre",
      valor: "$hobbies.recompensa.valor",
      fecha: "$hobbies.realizaciones.fecha"
    }
  },

  // 4. Ordenar
  { $sort: { realizacion_id: 1 } }
]);
```

<!-- tabs:end -->

---

## 4. Agrupaciones y Analítica (`GROUP BY` vs `$group`)

Calcular el total acumulado de recompensas y la cantidad de actividades por estudiante:

<!-- tabs:start -->

#### **SQL**

```sql
SELECT
    e.NOMBRE AS estudiante,
    COUNT(rh.ID) AS veces_realizado,
    COALESCE(SUM(r.VALOR), 0) AS total_ganado
FROM ESTUDIANTE e
JOIN REALIZACION_HOBBY rh ON rh.ESTUDIANTE_ID = e.ID
JOIN RECOMPENSA r ON r.ID = rh.RECOMPENSA_ID
GROUP BY e.ID, e.NOMBRE
ORDER BY total_ganado DESC;
```

#### **NoSQL (MongoDB Aggregation)**

```javascript
d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $unwind: "$hobbies.realizaciones" },
  {
    $group: {
      _id: "$nombre",
      veces_realizado: { $sum: 1 },
      total_ganado: { $sum: "$hobbies.recompensa.valor" }
    }
  },
  {
    $project: {
      _id: 0,
      estudiante: "$_id",
      veces_realizado: 1,
      total_ganado: 1
    }
  },
  { $sort: { total_ganado: -1 } }
]);
```

<!-- tabs:end -->

---

## 5. El JOIN en NoSQL: La etapa `$lookup`

Aunque el modelado documental busca evitar los cruces, MongoDB ofrece el operador `$lookup` para realizar operaciones de tipo `LEFT OUTER JOIN` entre dos colecciones distintas:

```javascript
d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  {
    $lookup: {
      from: "hobbies",                   // Colección foránea (catálogo)
      localField: "hobbies.hobby_id",    // Campo en el documento actual
      foreignField: "_id",               // Campo en la colección foránea
      as: "catalogo"                     // Array resultante
    }
  },
  {
    $project: {
      _id: 0,
      estudiante: "$nombre",
      hobby_id: "$hobbies.hobby_id",
      nombre_en_catalogo: "$catalogo.nombre"
    }
  }
]);
```

> [!WARNING]
> Abusar de `$lookup` en MongoDB es una señal de alerta de diseño (code smell). Si un sistema NoSQL requiere `$lookup` constantemente, probablemente el dominio de negocio requería una base de datos relacional (SQL) o un rediseño de las claves de acceso.
