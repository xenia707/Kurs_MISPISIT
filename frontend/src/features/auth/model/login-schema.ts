import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().min(1, "Логин обязателен"),
  password: z.string().min(1, "Пароль обязателен"),
});

export type LoginForm = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  username: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(4, "Минимум 4 символа"),
});

export type RegisterForm = z.infer<typeof registerSchema>;
