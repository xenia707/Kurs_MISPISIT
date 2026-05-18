import { z } from "zod";

export const categoryCreateSchema = z.object({
  name: z.string().min(1, "Имя обязательно").max(100),
  description: z.string().max(2000).optional(),
});

export type CategoryCreate = z.infer<typeof categoryCreateSchema>;

export const categoryPatchSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).nullable().optional(),
});
