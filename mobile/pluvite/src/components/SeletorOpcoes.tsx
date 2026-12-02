/**
 * Menu suspenso do app — equivalente ao MenuSuspenso do Feed web: gatilho com o valor atual e
 * uma folha inferior (bottom sheet) com busca sem acento. Use para cidade, tipo, rua etc.
 */

import React, { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Check, ChevronDown, Search, X } from "lucide-react-native";

import { normalizar } from "../lib/constantes";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useEstilos, useTema } from "../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../lib/tema";

export interface OpcaoSeletor {
  valor: string;
  rotulo: string;
}

export const paraOpcoes = (lista: readonly string[]): OpcaoSeletor[] =>
  lista.map((item) => ({ valor: item, rotulo: item }));

/** Mostra no máximo isso de itens filtrados (listas de ruas têm milhares) */
const MAXIMO_ITENS = 200;

export default function SeletorOpcoes({
  titulo,
  opcoes,
  valor,
  aoSelecionar,
  placeholder = "Selecione",
  icone,
  desabilitado,
  comBusca = true,
}: {
  titulo: string;
  opcoes: OpcaoSeletor[];
  valor: string;
  aoSelecionar: (valor: string) => void;
  placeholder?: string;
  icone?: React.ReactNode;
  desabilitado?: boolean;
  comBusca?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();

  const selecionada = opcoes.find((opcao) => opcao.valor === valor);

  const filtradas = useMemo(() => {
    const termo = normalizar(busca);
    const lista = termo ? opcoes.filter((o) => normalizar(o.rotulo).includes(termo)) : opcoes;
    return lista.slice(0, MAXIMO_ITENS);
  }, [busca, opcoes]);

  const fechar = () => {
    setAberto(false);
    setBusca("");
  };

  return (
    <>
      {/* GATILHO */}
      <TouchableOpacity
        style={[styles.gatilho, desabilitado && { opacity: 0.5 }]}
        onPress={() => setAberto(true)}
        disabled={desabilitado}
        accessibilityRole="button"
        accessibilityLabel={`${titulo}: ${selecionada?.rotulo ?? placeholder}`}
      >
        {icone}
        <Text
          style={[styles.gatilhoTexto, !selecionada && { color: cores.textoTerciario }]}
          numberOfLines={1}
        >
          {selecionada?.rotulo ?? placeholder}
        </Text>
        <ChevronDown size={18} color={cores.textoTerciario} />
      </TouchableOpacity>

      {/* LISTA */}
      <Modal visible={aberto} transparent animationType="slide" onRequestClose={fechar}>
        <Pressable style={styles.overlay} onPress={fechar}>
          <Pressable style={[styles.caixa, { paddingBottom: insets.bottom + ESPACO.sm }]} onPress={() => {}}>
            <View style={styles.alca} />
            <View style={styles.cabecalho}>
              <Text style={styles.titulo}>{titulo}</Text>
              <TouchableOpacity onPress={fechar} accessibilityLabel="Fechar" style={{ padding: 4 }}>
                <X size={20} color={cores.textoSecundario} />
              </TouchableOpacity>
            </View>

            {comBusca && (
              <View style={styles.busca}>
                <Search size={16} color={cores.textoTerciario} />
                <TextInput
                  style={styles.buscaInput}
                  placeholder="Buscar"
                  placeholderTextColor={cores.textoTerciario}
                  value={busca}
                  onChangeText={setBusca}
                  autoCorrect={false}
                />
              </View>
            )}

            <FlatList
              data={filtradas}
              keyExtractor={(item) => item.valor || "__vazio"}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={<Text style={styles.vazio}>Nada encontrado.</Text>}
              renderItem={({ item }) => {
                const ativo = item.valor === valor;
                return (
                  <TouchableOpacity
                    style={[styles.item, ativo && styles.itemAtivo]}
                    onPress={() => {
                      aoSelecionar(item.valor);
                      fechar();
                    }}
                  >
                    <Text style={[styles.itemTexto, ativo && styles.itemTextoAtivo]} numberOfLines={2}>
                      {item.rotulo}
                    </Text>
                    {ativo && <Check size={18} color={cores.link} />}
                  </TouchableOpacity>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    gatilho: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      height: 46,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.bordaForte,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md,
    },
    gatilhoTexto: { flex: 1, fontSize: 15, color: c.texto },
    overlay: { flex: 1, backgroundColor: c.veu, justifyContent: "flex-end" },
    caixa: {
      backgroundColor: c.superficie,
      borderTopLeftRadius: RAIO.lg + 4,
      borderTopRightRadius: RAIO.lg + 4,
      maxHeight: "80%",
      overflow: "hidden",
    },
    alca: {
      alignSelf: "center",
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.bordaForte,
      marginTop: ESPACO.sm,
    },
    cabecalho: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: ESPACO.lg,
      paddingTop: ESPACO.md,
      paddingBottom: ESPACO.sm,
    },
    titulo: { ...TIPO.titulo, color: c.texto },
    busca: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      marginHorizontal: ESPACO.lg,
      marginBottom: ESPACO.sm,
      paddingHorizontal: ESPACO.md,
      height: 42,
      borderRadius: RAIO.md,
      backgroundColor: c.superficieAlt,
    },
    buscaInput: { flex: 1, color: c.texto, fontSize: 15, paddingVertical: 0 },
    item: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: ESPACO.lg,
      minHeight: 48,
      paddingVertical: ESPACO.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.borda,
    },
    itemAtivo: { backgroundColor: c.primariaSuave },
    itemTexto: { flex: 1, color: c.texto, fontSize: 15 },
    itemTextoAtivo: { color: c.link, fontWeight: "600" },
    vazio: { color: c.textoTerciario, textAlign: "center", padding: ESPACO.xl, ...TIPO.legenda },
  });
