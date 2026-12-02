/**
 * Card fixo de emergencia na tela inicial.
 *
 * Fica visivel mesmo depois que o usuario fecha o modal, para que o alerta
 * continue a mao enquanto estiver valendo. Tocar no card reabre o modal.
 */

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { AlertTriangle, ChevronRight } from "lucide-react-native";

import { alertaAindaVale, type Alerta } from "../services/alertas";
import { useEstilos, useTema } from "../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../lib/tema";

interface Props {
  alerta: Alerta | null;
  aoTocar: () => void;
}

export default function AlertaDestaqueCard({ alerta, aoTocar }: Props) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  // Some sozinho quando o alerta perde a validade (6h)
  if (!alerta || !alertaAindaVale(alerta)) return null;

  return (
    <TouchableOpacity
      style={[styles.card, { borderLeftColor: alerta.cor }]}
      onPress={aoTocar}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={`Ver detalhes do alerta de ${alerta.tipo}`}
    >
      <View style={[styles.selo, { backgroundColor: alerta.cor }]}>
        <AlertTriangle size={18} color="#fff" />
      </View>

      <View style={styles.textos}>
        <Text style={[styles.prioridade, { color: alerta.cor }]}>
          {alerta.prioridade} · {alerta.statusatual}
        </Text>
        <Text style={styles.titulo} numberOfLines={1}>
          {alerta.tipo} em {alerta.municipio}
        </Text>
        <Text style={styles.descricao} numberOfLines={2}>
          {alerta.descricao}
        </Text>
      </View>

      <ChevronRight size={18} color={cores.textoTerciario} />
    </TouchableOpacity>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md,
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      borderLeftWidth: 4,
      padding: ESPACO.md + 2,
      marginBottom: ESPACO.md,
    },
    selo: { width: 36, height: 36, borderRadius: RAIO.md, alignItems: "center", justifyContent: "center" },
    textos: { flex: 1 },
    prioridade: { ...TIPO.rotulo, fontWeight: "600" },
    titulo: { ...TIPO.corpoForte, color: c.texto, marginTop: 1 },
    descricao: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 2 },
  });
