
const yup = require("yup");

const clienteIdSchema = yup
  .number()
  .typeError("El ID del cliente debe ser un número válido")
  .integer("El ID del cliente debe ser un número entero")
  .positive("El ID del cliente debe ser mayor que cero");

const createContractSchema = yup.object().shape({
  cliente_id: clienteIdSchema.required(
    "El ID del cliente es requerido"
  ),

  titulo: yup
    .string()
    .trim()
    .required("El título es requerido")
    .min(3, "El título debe tener al menos 3 caracteres")
    .max(255, "El título no puede exceder 255 caracteres"),

  descripcion: yup
    .string()
    .nullable()
    .transform((value, originalValue) =>
      originalValue === "" ? null : value
    )
    .max(2000, "La descripción no puede exceder 2000 caracteres"),

  fecha_inicio: yup
    .date()
    .typeError("La fecha de inicio debe ser válida")
    .required("La fecha de inicio es requerida"),

  fecha_fin: yup
    .date()
    .typeError("La fecha de fin debe ser válida")
    .required("La fecha de fin es requerida")
    .test(
      "fecha-fin-posterior",
      "La fecha de fin debe ser posterior a la fecha de inicio",
      function (value) {
        const { fecha_inicio } = this.parent;

        if (!value || !fecha_inicio) return true;

        return value > fecha_inicio;
      }
    ),
});

const updateContractSchema = yup.object().shape({
  cliente_id: clienteIdSchema.optional(),

  titulo: yup
    .string()
    .trim()
    .min(3, "El título debe tener al menos 3 caracteres")
    .max(255, "El título no puede exceder 255 caracteres")
    .optional(),

  descripcion: yup
    .string()
    .nullable()
    .transform((value, originalValue) =>
      originalValue === "" ? null : value
    )
    .max(2000, "La descripción no puede exceder 2000 caracteres")
    .optional(),

  fecha_inicio: yup
    .date()
    .typeError("La fecha de inicio debe ser válida")
    .optional(),

  fecha_fin: yup
    .date()
    .typeError("La fecha de fin debe ser válida")
    .optional(),
}).test(
  "fecha-fin-posterior",
  "La fecha de fin debe ser posterior a la fecha de inicio",
  function (value) {
    if (value?.fecha_inicio && value?.fecha_fin) {
      return value.fecha_fin > value.fecha_inicio;
    }

    return true;
  }
);

module.exports = {
  createContractSchema,
  updateContractSchema,
};
