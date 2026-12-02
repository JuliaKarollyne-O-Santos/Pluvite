// SISTEMA VISUAL DO APP — cores (claro/escuro), raios, espaçamentos e tipografia.
//
// Princípios (Material Design 3, Apple HIG e apps de serviço público/clima de referência):
//   • superfícies neutras + UMA cor de marca (azul-marinho Pluvite); cores fortes só para status
//   • cantos discretos (8–12 px), bordas finas em vez de sombras pesadas
//   • escala tipográfica curta, peso máximo 700, rótulos em frase (sem CAIXA ALTA)
//   • espaçamento em grade de 4/8 px
//
// Nas telas: `const { cores } = useTema()` e `const estilos = useEstilos(criarEstilos)`
// (src/context/TemaContext.tsx). Nunca escreva hex solto num StyleSheet.

import { AlertTriangle, CheckCircle, Eye, Wrench } from "lucide-react-native";
import type { StatusOcorrencia } from "./constantes";

export type NomeTema = "claro" | "escuro";
export type PreferenciaTema = "sistema" | NomeTema;

type EstiloStatus = { bg: string; borda: string; texto: string };

export type Paleta = {
  escuro: boolean;
  /** fundo das telas */
  fundo: string;
  /** cards, listas, modais */
  superficie: string;
  /** campos, linhas alternadas, áreas internas de card */
  superficieAlt: string;
  borda: string;
  bordaForte: string;
  texto: string;
  textoSecundario: string;
  textoTerciario: string;
  /** botões principais e itens ativos */
  primaria: string;
  /** texto/ícone sobre `primaria` */
  sobrePrimaria: string;
  /** links e destaques em texto (legível nos dois temas) */
  link: string;
  /** fundo suave do item ativo / selo informativo */
  primariaSuave: string;
  /** cabeçalho e barra de status (marca, igual à navbar do site) */
  marca: string;
  sobreMarca: string;
  sobreMarcaSuave: string;
  perigo: string;
  perigoSuave: string;
  sucesso: string;
  sucessoSuave: string;
  aviso: string;
  avisoSuave: string;
  whatsapp: string;
  /** fundo escurecido atrás de modais */
  veu: string;
  status: Record<StatusOcorrencia, EstiloStatus>;
};

const CLARO: Paleta = {
  escuro: false,
  fundo: "#f5f6f8",
  superficie: "#ffffff",
  superficieAlt: "#f0f2f5",
  borda: "#e3e6eb",
  bordaForte: "#cdd3dc",
  texto: "#111827",
  textoSecundario: "#4b5563",
  textoTerciario: "#8a93a2",
  primaria: "#0f35a0",
  sobrePrimaria: "#ffffff",
  link: "#0f35a0",
  primariaSuave: "#eaf0fc",
  marca: "#091c4b",
  sobreMarca: "#ffffff",
  sobreMarcaSuave: "rgba(255,255,255,0.72)",
  perigo: "#c62828",
  perigoSuave: "#fdeeee",
  sucesso: "#15803d",
  sucessoSuave: "#e9f6ee",
  aviso: "#b45309",
  avisoSuave: "#fdf4e6",
  whatsapp: "#128c4a",
  veu: "rgba(15,23,42,0.45)",
  status: {
    Aguardando: { bg: "#fdeeee", borda: "#f6caca", texto: "#b42318" },
    Visualizado: { bg: "#e9f6ee", borda: "#b9e2c8", texto: "#15803d" },
    "Em Andamento": { bg: "#fdf4e6", borda: "#f3d9a8", texto: "#9a4a06" },
    Concluído: { bg: "#f0f2f5", borda: "#e3e6eb", texto: "#4b5563" },
  },
};

const ESCURO: Paleta = {
  escuro: true,
  fundo: "#0c1018",
  superficie: "#141a25",
  superficieAlt: "#1b2331",
  borda: "#252f40",
  bordaForte: "#34405a",
  texto: "#e7ebf1",
  textoSecundario: "#a8b1c0",
  textoTerciario: "#6f7a8d",
  primaria: "#3d6fe0",
  sobrePrimaria: "#ffffff",
  link: "#8db0ff",
  primariaSuave: "#17254a",
  marca: "#0a1430",
  sobreMarca: "#ffffff",
  sobreMarcaSuave: "rgba(255,255,255,0.7)",
  perigo: "#f07070",
  perigoSuave: "#3a1a1c",
  sucesso: "#4cc38a",
  sucessoSuave: "#12301f",
  aviso: "#f0b45c",
  avisoSuave: "#33270f",
  whatsapp: "#25b866",
  veu: "rgba(0,0,0,0.6)",
  status: {
    Aguardando: { bg: "#3a1a1c", borda: "#5c2a2d", texto: "#f59a9a" },
    Visualizado: { bg: "#12301f", borda: "#1f4d33", texto: "#7fd9a8" },
    "Em Andamento": { bg: "#33270f", borda: "#5a4318", texto: "#f3c47a" },
    Concluído: { bg: "#1b2331", borda: "#252f40", texto: "#a8b1c0" },
  },
};

export const PALETAS: Record<NomeTema, Paleta> = { claro: CLARO, escuro: ESCURO };

export const RAIO = { xs: 4, sm: 6, md: 8, lg: 12, pilula: 999 } as const;

export const ESPACO = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Escala tipográfica (fonte do sistema). Espalhe no estilo: `{ ...TIPO.titulo, color: cores.texto }` */
export const TIPO = {
  tituloTela: { fontSize: 24, fontWeight: "700", letterSpacing: -0.3 },
  titulo: { fontSize: 18, fontWeight: "600", letterSpacing: -0.1 },
  secao: { fontSize: 15, fontWeight: "600" },
  corpo: { fontSize: 15, fontWeight: "400", lineHeight: 21 },
  corpoForte: { fontSize: 15, fontWeight: "600" },
  legenda: { fontSize: 13, fontWeight: "400", lineHeight: 18 },
  rotulo: { fontSize: 12, fontWeight: "500" },
  /** cabeçalho de grupo em listas de configurações */
  grupo: { fontSize: 12, fontWeight: "600", letterSpacing: 0.4 },
  numero: { fontSize: 22, fontWeight: "700", letterSpacing: -0.4 },
} as const;

/** Sombra só para elementos flutuantes (modais, menus); cards usam borda */
export const SOMBRA_FLUTUANTE = {
  shadowColor: "#000000",
  shadowOpacity: 0.12,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 8,
} as const;

/** Ícones de cada status (as cores vêm de `cores.status`) */
export const ICONE_STATUS: Record<StatusOcorrencia, typeof AlertTriangle> = {
  Aguardando: AlertTriangle,
  Visualizado: Eye,
  "Em Andamento": Wrench,
  Concluído: CheckCircle,
};
