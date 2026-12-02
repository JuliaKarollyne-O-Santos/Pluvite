// MÁSCARAS E VALIDAÇÕES DOS CAMPOS DO PERFIL
// Mesmo formato do site (web/app/perfil/page.tsx): telefone "(12) 99999-9999", CEP "12345-678",
// data de nascimento salva no banco como "AAAA-MM-DD" e mostrada como "DD/MM/AAAA".

import { IDADE_MINIMA, MENSAGEM_IDADE_MINIMA, calcularIdade } from "./constantes";

const somenteNumeros =(valor: string) => valor.replace(/\D/g, "");

export function formatarTelefone(valor: string) {
  const numeros = somenteNumeros(valor).slice(0, 11);
  if (numeros.length === 0) return "";
  if (numeros.length <= 2) return `(${numeros}`;
  if (numeros.length <= 6) return numeros.replace(/^(\d{2})(\d*)/, "($1) $2");
  if (numeros.length <= 10) return numeros.replace(/^(\d{2})(\d{4})(\d*)/, "($1) $2-$3");
  return numeros.replace(/^(\d{2})(\d{5})(\d*)/, "($1) $2-$3");
}

export function formatarCep(valor: string) {
  const numeros = somenteNumeros(valor).slice(0, 8);
  return numeros.length > 5 ? `${numeros.slice(0, 5)}-${numeros.slice(5)}` : numeros;
}

/** Máscara enquanto digita: "15031990" → "15/03/1990" */
export function formatarDataDigitada(valor: string) {
  const numeros = somenteNumeros(valor).slice(0, 8);
  if (numeros.length <= 2) return numeros;
  if (numeros.length <= 4) return `${numeros.slice(0, 2)}/${numeros.slice(2)}`;
  return `${numeros.slice(0, 2)}/${numeros.slice(2, 4)}/${numeros.slice(4)}`;
}

/** "1990-03-15" (banco) → "15/03/1990" (tela) */
export function dataIsoParaBr(iso: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "";
}

/** "15/03/1990" (tela) → "1990-03-15" (banco); null se a data não existir no calendário */
export function dataBrParaIso(br: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  if (!m) return null;
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

// Cada validador devolve a mensagem de erro, ou null quando o valor está certo.
// Campos opcionais vazios são aceitos; o que foi começado precisa estar completo.

export function validarTelefone(valor: string) {
  const n = somenteNumeros(valor).length;
  if (n === 0) return null;
  return n === 10 || n === 11 ? null : "Telefone incompleto: use DDD + número, ex.: (12) 99999-9999.";
}

export function validarCep(valor: string) {
  const n = somenteNumeros(valor).length;
  if (n === 0) return null;
  return n === 8 ? null : "CEP incompleto: são 8 números, ex.: 12345-678.";
}

/** Data "DD/MM/AAAA": precisa existir, não ser no futuro e ter 18 anos ou mais (regra do banco) */
export function validarNascimento(valor: string, obrigatorio = false) {
  if (!valor) return obrigatorio ? "Informe sua data de nascimento." : null;
  const iso = dataBrParaIso(valor);
  if (!iso) return "Data inválida: use DD/MM/AAAA, ex.: 15/03/1990.";
  if (new Date(`${iso}T00:00:00`) > new Date()) return "A data de nascimento não pode ser no futuro.";
  const idade = calcularIdade(iso);
  if (idade === null || idade > 120) return "Data de nascimento inválida.";
  if (idade < IDADE_MINIMA) return MENSAGEM_IDADE_MINIMA;
  return null;
}

export function validarNome(valor: string, obrigatorio: boolean) {
  const nome = valor.trim();
  if (!nome) return obrigatorio ? "Informe o nome." : null;
  if (nome.length < 3) return "O nome precisa ter pelo menos 3 letras.";
  if (/\d/.test(nome)) return "O nome não pode ter números.";
  return null;
}
