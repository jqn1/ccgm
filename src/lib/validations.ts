import { z } from "zod";

import { COVER_NAME_PATTERN } from "./constants";
import { isValidIsbn } from "./isbn";

export const itemFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { message: "El título es obligatorio" })
    .max(300, { message: "Máximo 300 caracteres" }),
  authors: z
    .string()
    .trim()
    .min(1, { message: "El autor es obligatorio (Apellido, Nombre)" })
    .max(300, { message: "Máximo 300 caracteres" }),
  type: z.enum(["libro", "fanzine"], {
    message: "Selecciona libro o fanzine",
  }),
  categoryId: z.coerce
    .number({ message: "Selecciona una categoría" })
    .int()
    .positive({ message: "Selecciona una categoría" }),
  year: z.coerce
    .number()
    .int()
    .min(1000, { message: "Año inválido" })
    .max(2100, { message: "Año inválido" })
    .optional(),
  isbn: z
    .string()
    .trim()
    .max(20, { message: "ISBN inválido" })
    .optional()
    .refine((value) => !value || isValidIsbn(value), {
      message: "El ISBN no es válido (dígito verificador incorrecto)",
    }),
  description: z
    .string()
    .trim()
    .max(2000, { message: "Máximo 2000 caracteres" })
    .optional(),
  coverPath: z
    .string()
    .trim()
    .min(1, {
      message: "Agrega una portada (búscala por ISBN, tómale una foto o súbela)",
    })
    .max(200, { message: "Portada inválida" })
    .regex(COVER_NAME_PATTERN, { message: "Portada inválida. Vuelve a subirla." }),
  available: z.boolean(),
  locationCode: z
    .string()
    .trim()
    .max(30, { message: "Código muy largo" })
    // la ficha pública busca el código en mayúsculas (getItemByCode)
    .transform((value) => value.toUpperCase())
    .optional(),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export const loginSchema = z.object({
  user: z.string().trim().min(1, { message: "Ingresa el usuario" }),
  password: z.string().min(1, { message: "Ingresa la contraseña" }),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { message: "El nombre es obligatorio" })
    .max(60, { message: "Máximo 60 caracteres" }),
});

/** Convierte "" a undefined para campos opcionales antes de validar. */
export function emptyToUndefined<T extends Record<string, unknown>>(input: T): T {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    output[key] = typeof value === "string" && value.trim() === "" ? undefined : value;
  }
  return output as T;
}
