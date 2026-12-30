const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(email: string) {
  return emailShape.test(email.trim())
    ? undefined
    : 'Informe um e-mail válido.';
}

export function nameError(name: string) {
  const length = characterCount(name.trim());
  return length >= 1 && length <= 100
    ? undefined
    : 'Informe um nome de até 100 caracteres.';
}

export function passwordError(password: string) {
  const length = characterCount(password);
  return length >= 8 && length <= 72
    ? undefined
    : 'A senha precisa ter de 8 a 72 caracteres.';
}

function characterCount(text: string) {
  return [...text].length;
}
