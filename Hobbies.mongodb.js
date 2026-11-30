// ============================================================================
// Hobbies - Modelo NoSQL (MongoDB)
// Equivalente al esquema SQL de Hobbies.sql:
//   ESTUDIANTE, HOBBY, ESTUDIANTE_HOBBY, RECOMPENSA, REALIZACION_HOBBY
//
// Diseño: catálogos como colecciones (hobbies, recompensas) y la actividad
// del estudiante EMBEBIDA en un solo documento (hobbies + realizaciones).
// Esto elimina los JOIN del modelo relacional.
//
// Ejecutar:
//   mongosh "mongodb://admin:admin@localhost:27018/distribuidas?authSource=admin" Hobbies.mongodb.js
// o:
//   docker exec -i mongodb mongosh -u admin -p admin --authenticationDatabase admin < Hobbies.mongodb.js
// ============================================================================

const d = db.getSiblingDB("distribuidas");

function titulo(t) { print("\n===================== " + t + " ====================="); }
function mostrar(c) { c.forEach(printjson); }

// ---------- Limpieza (equivale a DROP TABLE si existiera) ----------
d.estudiantes.drop();
d.hobbies.drop();
d.recompensas.drop();

// ---------- Colección estudiantes (con validación de esquema tipo SQL) ----------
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

// ---------- Catálogos (datos compartidos, equivalentes a HOBBY y RECOMPENSA) ----------
d.hobbies.insertMany([
  { _id: NumberInt(1), nombre: "Dormir" },
  { _id: NumberInt(2), nombre: "Perritas" },
  { _id: NumberInt(3), nombre: "Oficio" }
]);

d.recompensas.insertMany([
  { _id: NumberInt(1), nombre: "Precio por dormir", valor: NumberInt(1) },
  { _id: NumberInt(2), nombre: "Precio por perritas", valor: NumberInt(20) },
  { _id: NumberInt(3), nombre: "Precio por oficio", valor: NumberInt(50) }
]);

// ---------- Estudiantes: un documento por estudiante (equivale al JOIN
// ESTUDIANTE + ESTUDIANTE_HOBBY + HOBBY + REALIZACION_HOBBY + RECOMPENSA) ----------
d.estudiantes.insertMany([
  {
    _id: NumberInt(1),
    nombre: "Ana Garcia",
    edad: NumberInt(20),
    correo_electronico: "ana.garcia@ejemplo.com",
    hobbies: [
      {
        hobby_id: NumberInt(1),
        nombre: "Dormir",
        recompensa: { recompensa_id: NumberInt(1), nombre: "Precio por dormir", valor: NumberInt(1) },
        realizaciones: [
          { realizacion_id: NumberInt(1), fecha: new Date("2026-09-01T00:00:00Z") }
        ]
      },
      {
        hobby_id: NumberInt(2),
        nombre: "Perritas",
        recompensa: { recompensa_id: NumberInt(2), nombre: "Precio por perritas", valor: NumberInt(20) },
        realizaciones: [
          { realizacion_id: NumberInt(2), fecha: new Date("2026-09-03T00:00:00Z") }
        ]
      }
    ]
  },
  {
    _id: NumberInt(2),
    nombre: "Luis Martinez",
    edad: NumberInt(22),
    correo_electronico: "luis.martinez@ejemplo.com",
    hobbies: [
      {
        hobby_id: NumberInt(3),
        nombre: "Oficio",
        recompensa: { recompensa_id: NumberInt(3), nombre: "Precio por oficio", valor: NumberInt(50) },
        realizaciones: [
          { realizacion_id: NumberInt(3), fecha: new Date("2026-09-05T00:00:00Z") },
          { realizacion_id: NumberInt(4), fecha: new Date("2026-09-07T00:00:00Z") }
        ]
      }
    ]
  },
  {
    _id: NumberInt(3),
    nombre: "Sofia Rodriguez",
    edad: NumberInt(21),
    correo_electronico: "sofia.rodriguez@ejemplo.com",
    hobbies: [
      {
        hobby_id: NumberInt(1),
        nombre: "Dormir",
        recompensa: { recompensa_id: NumberInt(1), nombre: "Precio por dormir", valor: NumberInt(1) },
        realizaciones: [
          { realizacion_id: NumberInt(5), fecha: new Date("2026-09-10T00:00:00Z") }
        ]
      },
      {
        hobby_id: NumberInt(2),
        nombre: "Perritas",
        recompensa: { recompensa_id: NumberInt(2), nombre: "Precio por perritas", valor: NumberInt(20) },
        realizaciones: []
      },
      {
        hobby_id: NumberInt(3),
        nombre: "Oficio",
        recompensa: { recompensa_id: NumberInt(3), nombre: "Precio por oficio", valor: NumberInt(50) },
        realizaciones: [
          { realizacion_id: NumberInt(6), fecha: new Date("2026-09-12T00:00:00Z") }
        ]
      }
    ]
  }
]);

// ---------- Índices (los "PK/FK" se resuelven con índices) ----------
d.estudiantes.createIndex({ "hobbies.hobby_id": 1 });
d.estudiantes.createIndex({ "hobbies.nombre": 1 });
d.estudiantes.createIndex({ correo_electronico: 1 }, { unique: true });

titulo("Conteo de colecciones");
printjson({
  estudiantes: d.estudiantes.countDocuments(),
  hobbies: d.hobbies.countDocuments(),
  recompensas: d.recompensas.countDocuments()
});

// ============================================================================
// CONSULTAS equivalentes a los SELECT del archivo SQL
// ============================================================================

titulo("SELECT * FROM ESTUDIANTE");
mostrar(d.estudiantes.find());

titulo("SELECT * FROM HOBBY / RECOMPENSA");
mostrar(d.hobbies.find());
mostrar(d.recompensas.find());

titulo("Estudiantes y sus hobbies (antes: JOIN ESTUDIANTE + ESTUDIANTE_HOBBY + HOBBY)");
mostrar(d.estudiantes.find(
  {},
  { _id: 0, nombre: 1, "hobbies.nombre": 1 }
));

titulo("Realizaciones (antes: SELECT de REALIZACION_HOBBY + HOBBY + RECOMPENSA)");
mostrar(d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $unwind: "$hobbies.realizaciones" },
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
  { $sort: { realizacion_id: 1 } }
]));

titulo("Total de recompensas por estudiante (antes: GROUP BY + SUM)");
mostrar(d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $unwind: "$hobbies.realizaciones" },
  {
    $group: {
      _id: "$nombre",
      veces_realizado: { $sum: 1 },
      total_ganado: { $sum: "$hobbies.recompensa.valor" }
    }
  },
  { $project: { _id: 0, estudiante: "$_id", veces_realizado: 1, total_ganado: 1 } },
  { $sort: { total_ganado: -1 } }
]));

titulo("Popularidad de cada hobby (¿cuántos estudiantes lo tienen?)");
mostrar(d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $group: { _id: "$hobbies.nombre", estudiantes: { $sum: 1 } } },
  { $project: { _id: 0, hobby: "$_id", estudiantes: 1 } },
  { $sort: { estudiantes: -1, hobby: 1 } }
]));

titulo("$lookup: resolver hobbies de cada estudiante contra el catálogo (JOIN en MongoDB)");
mostrar(d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  {
    $lookup: {
      from: "hobbies",
      localField: "hobbies.hobby_id",
      foreignField: "_id",
      as: "catalogo"
    }
  },
  {
    $project: {
      _id: 0,
      estudiante: "$nombre",
      hobby_id: "$hobbies.hobby_id",
      nombre_en_catalogo: "$catalogo.nombre"
    }
  },
  { $sort: { estudiante: 1, hobby_id: 1 } }
]));

// ============================================================================
// Costo del diseño embebido: renombrar un hobby requiere actualizar 2 lugares.
// (En SQL con FK only se actualizaba la tabla HOBBY, sin duplicar el nombre.)
// ============================================================================
titulo("UPDATE demo: renombrar el hobby 2 y luego revertirlo");

d.hobbies.updateOne({ _id: NumberInt(2) }, { $set: { nombre: "Perritas (mascotas)" } });
d.estudiantes.updateMany(
  { "hobbies.hobby_id": NumberInt(2) },
  { $set: { "hobbies.$[h].nombre": "Perritas (mascotas)" } },
  { arrayFilters: [{ "h.hobby_id": NumberInt(2) }] }
);
mostrar(d.estudiantes.find(
  { "hobbies.hobby_id": NumberInt(2) },
  { _id: 0, nombre: 1, "hobbies.nombre": 1 }
));

// revertir
d.hobbies.updateOne({ _id: NumberInt(2) }, { $set: { nombre: "Perritas" } });
d.estudiantes.updateMany(
  { "hobbies.hobby_id": NumberInt(2) },
  { $set: { "hobbies.$[h].nombre": "Perritas" } },
  { arrayFilters: [{ "h.hobby_id": NumberInt(2) }] }
);
print("-> revertido");

// ============================================================================
// Equivalencias de mantenimiento con el SQL:
//
// Vaciar todas las colecciones (TRUNCATE):
//   d.estudiantes.deleteMany({}); d.hobbies.deleteMany({}); d.recompensas.deleteMany({});
//
// Eliminar todo (DROP TABLE ... CASCADE):
//   d.estudiantes.drop(); d.hobbies.drop(); d.recompensas.drop();
// ============================================================================
