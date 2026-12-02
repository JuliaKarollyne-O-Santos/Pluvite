// TEMA CLARO / ESCURO
// A preferência (claro, escuro ou sistema) fica salva no aparelho (AsyncStorage). O padrão é o
// tema CLARO (igual ao site); "Sistema" acompanha o modo escuro do Android na hora em que ele muda.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { PALETAS, type NomeTema, type Paleta, type PreferenciaTema } from "../lib/tema";

const CHAVE_PREFERENCIA = "pluvite:tema";

type ValorTema = {
  cores: Paleta;
  nome: NomeTema;
  preferencia: PreferenciaTema;
  definirPreferencia: (preferencia: PreferenciaTema) => void;
};

const TemaContext = createContext<ValorTema | null>(null);

export function TemaProvider({ children }: { children: React.ReactNode }) {
  const doSistema = useColorScheme();
  const [preferencia, setPreferencia] = useState<PreferenciaTema>("claro");

  useEffect(() => {
    AsyncStorage.getItem(CHAVE_PREFERENCIA)
      .then((salva) => {
        if (salva === "claro" || salva === "escuro" || salva === "sistema") setPreferencia(salva);
      })
      .catch((erro) => console.warn("Não foi possível ler o tema salvo:", erro));
  }, []);

  const definirPreferencia = useCallback((nova: PreferenciaTema) => {
    setPreferencia(nova);
    AsyncStorage.setItem(CHAVE_PREFERENCIA, nova).catch((erro) =>
      console.warn("Não foi possível salvar o tema:", erro),
    );
  }, []);

  const nome: NomeTema = preferencia === "sistema" ? (doSistema === "dark" ? "escuro" : "claro") : preferencia;

  const valor = useMemo(
    () => ({ cores: PALETAS[nome], nome, preferencia, definirPreferencia }),
    [nome, preferencia, definirPreferencia],
  );

  return <TemaContext.Provider value={valor}>{children}</TemaContext.Provider>;
}

export function useTema() {
  const valor = useContext(TemaContext);
  if (!valor) throw new Error("useTema precisa estar dentro de <TemaProvider>.");
  return valor;
}

/**
 * Estilos que dependem do tema. Declare a fábrica FORA do componente:
 *   const criarEstilos = (c: Paleta) => StyleSheet.create({ ... });
 *   const estilos = useEstilos(criarEstilos);
 * Os estilos só são recriados quando o tema muda.
 */
export function useEstilos<T>(criar: (cores: Paleta) => T): T {
  const { cores } = useTema();
  return useMemo(() => criar(cores), [criar, cores]);
}
