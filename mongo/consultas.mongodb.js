// Equivalentes numerados de DistribuidasTaller1/consultas.sql.
// Ejecutar en cualquiera de los tres miembros del replica set.
const d = db.getSiblingDB("hobbies_mongo");
function mostrar(numero, cursor) {
  print(`\n=== Consulta ${numero} ===`);
  cursor.forEach(printjson);
}
const actividad = [
  { $unwind: "$hobbies" },
  { $unwind: "$hobbies.realizaciones" }
];
const resumenEstudiante = [
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    cantidad_realizaciones: { $sum: { $map: { input: "$hobbies", as: "h",
      in: { $size: "$$h.realizaciones" } } } },
    total_recompensas: { $sum: { $map: { input: "$hobbies", as: "h",
      in: { $sum: "$$h.realizaciones.valor" } } } }
  } }
];

mostrar(1, d.estudiantes.find().sort({ _id: 1 }));
mostrar(2, d.estudiantes.find({ edad: { $gt: 20 } },
  { nombre: 1, edad: 1, codigo: 1 }).sort({ edad: -1 }));
mostrar(3, d.estudiantes.find({ nombre: /a/i },
  { nombre: 1, edad: 1 }).sort({ nombre: 1 }));
mostrar(4, d.hobbies.find().sort({ _id: 1 }));
mostrar(5, d.estudiantes.aggregate([
  { $unwind: "$hobbies" },
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    hobby_id: "$hobbies.hobby_id", hobby: "$hobbies.nombre" } },
  { $sort: { estudiante_id: 1, hobby_id: 1 } }
]));
mostrar(6, d.estudiantes.aggregate([
  { $project: { _id: 0, estudiante_id: "$_id", estudiante: "$nombre",
    cantidad_hobbies: { $size: "$hobbies" } } },
  { $sort: { cantidad_hobbies: -1, estudiante_id: 1 } }
]));
mostrar(7, d.estudiantes.aggregate([
  ...actividad,
  { $project: { _id: 0, realizacion_id: "$hobbies.realizaciones.realizacion_id",
    estudiante: "$nombre", hobby: "$hobbies.nombre",
    recompensa: "$hobbies.realizaciones.recompensa",
    valor_unitario: "$hobbies.realizaciones.valor",
    fecha: "$hobbies.realizaciones.fecha" } },
  { $sort: { fecha: 1, realizacion_id: 1 } }
]));
mostrar(8, d.estudiantes.aggregate([
  ...actividad,
  { $group: { _id: null, cantidad_realizaciones: { $sum: 1 },
    total_recompensas: { $sum: "$hobbies.realizaciones.valor" } } },
  { $project: { _id: 0 } }
]));
mostrar(9, d.estudiantes.aggregate([
  ...resumenEstudiante,
  { $sort: { total_recompensas: -1, estudiante_id: 1 } }
]));
mostrar(10, d.hobbies.aggregate([
  { $lookup: { from: "estudiantes", let: { id: "$_id" }, pipeline: [
    { $unwind: "$hobbies" },
    { $match: { $expr: { $eq: ["$hobbies.hobby_id", "$$id"] } } },
    { $unwind: "$hobbies.realizaciones" },
    { $group: { _id: null, cantidad: { $sum: 1 },
      total: { $sum: "$hobbies.realizaciones.valor" } } }
  ], as: "resumen" } },
  { $project: { _id: 0, hobby_id: "$_id", hobby: "$nombre",
    cantidad_realizaciones: { $ifNull: [{ $first: "$resumen.cantidad" }, 0] },
    total_recompensas: { $ifNull: [{ $first: "$resumen.total" }, 0] } } },
  { $sort: { total_recompensas: -1, hobby_id: 1 } }
]));
mostrar(11, d.recompensas.aggregate([
  { $lookup: { from: "estudiantes", pipeline: [
    ...actividad,
    { $group: { _id: "$hobbies.realizaciones.recompensa_id",
      cantidad_entregas: { $sum: 1 } } }
  ], as: "conteos" } },
  { $project: { _id: 0, recompensa_id: "$_id", recompensa: "$nombre",
    valor_unitario: "$valor", cantidad_entregas: { $ifNull: [
      { $getField: { field: "cantidad_entregas", input: { $first: {
        $filter: { input: "$conteos", as: "c", cond: { $eq: ["$$c._id", "$_id"] } }
      } } } }, 0] } } },
  { $set: { total_recompensas: { $multiply: ["$cantidad_entregas", "$valor_unitario"] } } },
  { $sort: { total_recompensas: -1, recompensa_id: 1 } }
]));
mostrar(12, d.estudiantes.aggregate([
  ...actividad,
  { $group: { _id: "$hobbies.realizaciones.fecha", cantidad_realizaciones: { $sum: 1 },
    total_recompensas: { $sum: "$hobbies.realizaciones.valor" } } },
  { $project: { _id: 0, fecha: "$_id", cantidad_realizaciones: 1, total_recompensas: 1 } },
  { $sort: { fecha: 1 } }
]));
mostrar(13, d.estudiantes.aggregate([
  ...resumenEstudiante,
  { $match: { cantidad_realizaciones: { $gt: 0 } } },
  { $project: { cantidad_realizaciones: 0 } },
  { $sort: { total_recompensas: -1, estudiante_id: 1 } }, { $limit: 1 }
]));
mostrar(14, d.estudiantes.aggregate([
  ...actividad,
  { $group: { _id: null, promedio_recompensa: { $avg: "$hobbies.realizaciones.valor" } } },
  { $project: { _id: 0, promedio_recompensa: { $round: ["$promedio_recompensa", 2] } } }
]));
mostrar(15, d.estudiantes.aggregate([
  ...actividad,
  { $match: { "hobbies.realizaciones.fecha": {
    $gte: new Date("2026-09-01T00:00:00Z"), $lt: new Date("2026-10-01T00:00:00Z") } } },
  { $group: { _id: null, cantidad_realizaciones: { $sum: 1 },
    total_recompensas: { $sum: "$hobbies.realizaciones.valor" } } },
  { $project: { _id: 0 } }
]));
mostrar(16, d.estudiantes.aggregate([
  ...resumenEstudiante,
  { $match: { total_recompensas: { $gt: 50 } } },
  { $project: { cantidad_realizaciones: 0 } },
  { $sort: { total_recompensas: -1, estudiante_id: 1 } }
]));
