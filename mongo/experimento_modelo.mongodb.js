// Demuestra el coste de duplicar un nombre del catálogo en documentos embebidos.
// Solo cambia temporalmente el catálogo y siempre restaura su nombre original.
const d = db.getSiblingDB("hobbies_mongo");
const id = NumberInt(22); // Pescar en volcanes
const catalogo = d.hobbies.findOne({ _id: id });
const estudiante = d.estudiantes.findOne({ "hobbies.hobby_id": id });
if (!catalogo || !estudiante) throw new Error("Cargue primero el dataset");
const copia = estudiante.hobbies.find(h => Number(h.hobby_id) === Number(id));
printjson({ fase: "antes", catalogo: catalogo.nombre,
  copia_embebida: copia.nombre, estudiante: estudiante.nombre });
try {
  d.hobbies.updateOne({ _id: id }, { $set: { nombre: "Pescar en volcanes (renombrado)" } });
  printjson({ fase: "después de actualizar solo el catálogo",
    catalogo: d.hobbies.findOne({ _id: id }).nombre,
    copia_embebida: d.estudiantes.findOne({ _id: estudiante._id }).hobbies
      .find(h => Number(h.hobby_id) === Number(id)).nombre,
    documentos_que_requerirían_sincronización:
      d.estudiantes.countDocuments({ "hobbies.hobby_id": id }) });
} finally {
  d.hobbies.updateOne({ _id: id }, { $set: { nombre: catalogo.nombre } });
  printjson({ fase: "restaurado", catalogo: d.hobbies.findOne({ _id: id }).nombre });
}
