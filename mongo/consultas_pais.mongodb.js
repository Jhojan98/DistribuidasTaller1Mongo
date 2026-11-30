// Ejecutar después del experimento_pais en cualquier miembro con lectura secundaria.
const d = db.getSiblingDB("hobbies_mongo");
db.getMongo().setReadPref("secondary");
const popularidad = [
  { $match: { pais: { $exists: true } } },
  { $unwind: "$hobbies" },
  { $group: { _id: { pais: "$pais", hobby_id: "$hobbies.hobby_id",
    hobby: "$hobbies.nombre" }, total_estudiantes: { $sum: 1 } } },
  { $project: { _id: 0, pais: "$_id.pais", hobby_id: "$_id.hobby_id",
    hobby: "$_id.hobby", total_estudiantes: 1 } }
];
print("Hobbies por país:");
d.estudiantes.aggregate([...popularidad,
  { $sort: { pais: 1, total_estudiantes: -1, hobby: 1 } }
]).forEach(printjson);
print("Primer puesto por país, incluidos empates:");
d.estudiantes.aggregate([...popularidad,
  { $setWindowFields: { partitionBy: "$pais", sortBy: { total_estudiantes: -1 },
    output: { puesto: { $denseRank: {} } } } },
  { $match: { puesto: 1 } }, { $project: { puesto: 0, hobby_id: 0 } },
  { $sort: { pais: 1, hobby: 1 } }
]).forEach(printjson);
