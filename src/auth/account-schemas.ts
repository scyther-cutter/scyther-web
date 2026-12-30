import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
});

export const accountSchema = credentialsSchema.extend({
  name: z
    .string()
    .trim()
    .refine(hasCharacters(1, 100), 'Informe um nome de até 100 caracteres.'),
  password: z
    .string()
    .refine(hasCharacters(8, 72), 'A senha precisa ter de 8 a 72 caracteres.'),
});

export type Credentials = z.infer<typeof credentialsSchema>;
export type Account = z.infer<typeof accountSchema>;

function hasCharacters(min: number, max: number) {
  return (text: string) => {
    const count = [...text].length;
    return count >= min && count <= max;
  };
}
