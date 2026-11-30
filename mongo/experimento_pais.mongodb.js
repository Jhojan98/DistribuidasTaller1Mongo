// Equivalente al ALTER TABLE + UPDATE y hobbies_por_pais.sql.
// Ejecutar en el primario. Las consultas posteriores pueden correr en otro nodo.
const d = db.getSiblingDB("hobbies_mongo");
d.estudiantes.updateMany({ _id: { $lte: 250 } }, { $set: { pais: "Colombia" } });
d.estudiantes.updateMany({ _id: { $gt: 250, $lte: 400 } }, { $set: { pais: "Mexico" } });
d.estudiantes.updateMany({ _id: { $gt: 400 } }, { $set: { pais: "Argentina" } });
printjson(d.estudiantes.aggregate([
  { $group: { _id: "$pais", total_estudiantes: { $sum: 1 } } },
  { $sort: { _id: 1 } }
]).toArray());
