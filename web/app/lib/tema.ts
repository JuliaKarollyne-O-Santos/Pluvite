// TEMA CLARO / ESCURO DO SITE
// A preferência fica no localStorage (por navegador), como no app (AsyncStorage, por aparelho).
// O padrão é o tema CLARO. A classe "escuro" no <html> troca a paleta inteira (globals.css). O SCRIPT_TEMA roda no <head>
// antes da página aparecer, para não piscar branco ao abrir no modo escuro.

export type PreferenciaTema = "sistema" | "claro" | "escuro";

export const CHAVE_TEMA = "pluvite:tema";

/** Lê a preferência salva (padrão: tema claro) */
export function lerPreferenciaTema(): PreferenciaTema {
  if (typeof window === "undefined") return "claro";
  const salva = window.localStorage.getItem(CHAVE_TEMA);
  return salva === "escuro" || salva === "sistema" ? salva : "claro";
}

/** Salva e aplica na hora */
export function definirPreferenciaTema(preferencia: PreferenciaTema) {
  window.localStorage.setItem(CHAVE_TEMA, preferencia);
  aplicarTema(preferencia);
}

export function aplicarTema(preferencia: PreferenciaTema) {
  const escuro =
    preferencia === "escuro" ||
    (preferencia === "sistema" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("escuro", escuro);
}

/**
 * Script inline do layout.tsx: aplica o tema antes da primeira pintura e acompanha a troca
 * de modo do sistema quando a preferência é "sistema". Mantenha a lógica igual à de aplicarTema.
 */
export const SCRIPT_TEMA = `(function(){try{
var k=${JSON.stringify(CHAVE_TEMA)};
var m=window.matchMedia("(prefers-color-scheme: dark)");
function ap(){var p=localStorage.getItem(k);var e=p==="escuro"||(p==="sistema"&&m.matches);document.documentElement.classList.toggle("escuro",e);}
ap();
m.addEventListener("change",function(){if(localStorage.getItem(k)==="sistema")ap();});
}catch(e){}})();`;
