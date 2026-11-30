# 03. Caso Práctico: Proyecto Hobbies

Para aterrizar la teoría en una implementación de ingeniería real, comparamos directamente el modelado y la implementación del sistema **Hobbies** entre los dos entornos.

<div class="grid-2">
  <div class="card">
    <div class="card-title">
      <span class="badge badge-sql">Archivo SQL</span>
      <code>Hobbies.sql</code>
    </div>
    <p class="card-desc">
      Esquema relacional en PostgreSQL con 5 tablas en 3ra Forma Normal (3NF), claves foráneas explícitas y tabla de unión para relación N:M.
    </p>
  </div>
  <div class="card">
    <div class="card-title">
      <span class="badge badge-nosql">Archivo MongoDB</span>
      <code>Hobbies.mongodb.js</code>
    </div>
    <p class="card-desc">
      Modelo híbrido en MongoDB con validación JSON Schema ($jsonSchema), catálogos referenciales y actividades embebidas sin JOINs.
    </p>
  </div>
</div>

---

## 1. El Problema de Negocio

El sistema modela:
1. **Estudiantes** con datos personales (`nombre`, `edad`, `correo`).
2. Catálogo de **Hobbies** (`Dormir`, `Perritas`, `Oficio`).
3. Relación muchos a muchos: qué hobbies practica cada estudiante.
4. Catálogo de **Recompensas** asociadas a cada hobby.
5. Historial de **Realizaciones**: registro temporal de actividades con recompensa acumulada.

---

## 2. Definición del Esquema (DDL vs $jsonSchema)

<!-- tabs:start -->

#### **Esquema Relacional (Hobbies.sql)**

```sql
-- 1. Tabla Estudiantes
CREATE TABLE ESTUDIANTE (
    ID INT PRIMARY KEY,
    NOMBRE VARCHAR(100),
    EDAD INT,
    CORREO_ELECTRONICO VARCHAR(100)
);

-- 2. Catálogo de Hobbies
CREATE TABLE HOBBY (
    ID INT PRIMARY KEY,
    NOMBRE VARCHAR(100)
);

-- 3. Tabla Intermedia N:M (Estudiante <-> Hobby)
CREATE TABLE ESTUDIANTE_HOBBY (
    ESTUDIANTE_ID INT,
    HOBBY_ID INT,
    PRIMARY KEY (ESTUDIANTE_ID, HOBBY_ID),
    FOREIGN KEY (ESTUDIANTE_ID) REFERENCES ESTUDIANTE(ID),
    FOREIGN KEY (HOBBY_ID) REFERENCES HOBBY(ID)
);

-- 4. Catálogo de Recompensas
CREATE TABLE RECOMPENSA (
    ID INT PRIMARY KEY,
    NOMBRE VARCHAR(100),
    VALOR INT
);

-- 5. Tabla de Hechos / Transacciones (Realizaciones)
CREATE TABLE REALIZACION_HOBBY (
    ID INT PRIMARY KEY,
    ESTUDIANTE_ID INT,
    HOBBY_ID INT,
    RECOMPENSA_ID INT,
    FECHA DATE,
    FOREIGN KEY (ESTUDIANTE_ID, HOBBY_ID)
        REFERENCES ESTUDIANTE_HOBBY(ESTUDIANTE_ID, HOBBY_ID),
    FOREIGN KEY (RECOMPENSA_ID) REFERENCES RECOMPENSA(ID)
);
```

#### **Esquema NoSQL Documental (Hobbies.mongodb.js)**

```javascript
// Colección estudiantes con validador de esquema estructurado
d.createCollection("estudiantes", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["_id", "nombre", "correo_electronico"],
      properties: {
        _id: { bsonType: ["int", "long"] },
        nombre: { bsonType: "string" },
        edad: { bsonType: ["int", "long"], minimum: 0 },
        correo_electronico: { bsonType: "string" },
        hobbies: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["hobby_id", "nombre", "realizaciones"],
            properties: {
              hobby_id: { bsonType: ["int", "long"] },
              nombre: { bsonType: "string" },
              recompensa: {
                bsonType: ["object", "null"],
                properties: {
                  recompensa_id: { bsonType: ["int", "long"] },
                  nombre: { bsonType: "string" },
                  valor: { bsonType: ["int", "long"] }
                }
              },
              realizaciones: {
                bsonType: "array",
                items: {
                  bsonType: "object",
                  required: ["realizacion_id", "fecha"],
                  properties: {
                    realizacion_id: { bsonType: ["int", "long"] },
                    fecha: { bsonType: "date" }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
});
```

<!-- tabs:end -->

---

## 3. Carga e Inserción de Datos

<!-- tabs:start -->

#### **Inserción Relacional (Tablas Separadas)**

```sql
INSERT INTO ESTUDIANTE VALUES (1, 'Ana Garcia', 20, 'ana.garcia@ejemplo.com');
INSERT INTO HOBBY VALUES (1, 'Dormir');
INSERT INTO RECOMPENSA VALUES (1, 'Precio por dormir', 1);

-- Registro en la tabla de unión (Junction Table):
INSERT INTO ESTUDIANTE_HOBBY VALUES (1, 1);

-- Registro en la tabla de realizaciones históricas:
INSERT INTO REALIZACION_HOBBY VALUES (1, 1, 1, 1, '2026-09-01');
```

#### **Inserción NoSQL (Documento Embebido Jerárquico)**

```javascript
d.estudiantes.insertOne({
  _id: NumberInt(1),
  nombre: "Ana Garcia",
  edad: NumberInt(20),
  correo_electronico: "ana.garcia@ejemplo.com",
  hobbies: [
    {
      hobby_id: NumberInt(1),
      nombre: "Dormir",
      recompensa: {
        recompensa_id: NumberInt(1),
        nombre: "Precio por dormir",
        valor: NumberInt(1)
      },
      realizaciones: [
        { realizacion_id: NumberInt(1), fecha: new Date("2026-09-01T00:00:00Z") }
      ]
    }
  ]
});
```

<!-- tabs:end -->

---

## 4. Análisis Arquitectónico del Modelo Híbrido

En `Hobbies.mongodb.js` se eligió un **modelo híbrido balanceado**:

<div class="grid-3">
  <div class="card">
    <div class="card-title">⚡ Localidad de Datos</div>
    <p class="card-desc">
      Las realizaciones y hobbies del estudiante se guardan dentro de su documento. Al consultar a un estudiante, sus datos vienen en una sola operación de disco.
    </p>
  </div>
  <div class="card">
    <div class="card-title">📚 Catálogos Globales</div>
    <p class="card-desc">
      Las colecciones <code>hobbies</code> y <code>recompensas</code> se mantienen independientes para alimentar desplegables en frontend sin iterar estudiantes.
    </p>
  </div>
  <div class="card">
    <div class="card-title">🔒 Unicidad por Índice</div>
    <p class="card-desc">
      La unicidad de correos se asegura en el motor mediante un índice único: <code>createIndex({ correo_electronico: 1 }, { unique: true })</code>.
    </p>
  </div>
</div>
