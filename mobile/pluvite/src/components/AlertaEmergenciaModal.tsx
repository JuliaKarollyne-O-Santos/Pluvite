/**
 * ALERTA 3 (parte 2) — modal em destaque na tela inicial.
 *
 * Reproduz o mesmo conteudo do pop-up do site: tipo, localizacao, endereco,
 * prioridade, status e descricao, com a cor da severidade vinda do backend.
 */

import React from "react";
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AlertTriangle, Activity, MapPin, Navigation, X } from "lucide-react-native";

import type { Alerta } from "../services/alertas";
import { WHATSAPP_ALERTAS } from "../lib/configuracao";
import { IconeWhatsApp } from "./BotaoAjudaWhatsApp";
import { useEstilos, useTema } from "../context/TemaContext";
import { ESPACO, RAIO, SOMBRA_FLUTUANTE, TIPO, type Paleta } from "../lib/tema";

const NUMERO_WHATSAPP = WHATSAPP_ALERTAS.replace(/\D/g, "");
const LINK_WHATSAPP = NUMERO_WHATSAPP
  ? `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent("pluvite")}`
  : "";

interface Props {
  alerta: Alerta | null;
  aoFechar: () => void;
}

function formatarData(iso: string) {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "";
  return data.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Linha({
  Icone,
  rotulo,
  valor,
  cor,
}: {
  Icone: typeof MapPin;
  rotulo: string;
  valor: string;
  cor?: string;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.linha}>
      <Icone size={16} color={cores.textoTerciario} style={styles.linhaIcone} />
      <Text style={styles.linhaTexto}>
        <Text style={styles.linhaRotulo}>{rotulo}: </Text>
        <Text style={cor ? { color: cor, fontWeight: "600" } : undefined}>{valor}</Text>
      </Text>
    </View>
  );
}

export default function AlertaEmergenciaModal({ alerta, aoFechar }: Props) {
  const styles = useEstilos(criarEstilos);
  if (!alerta) return null;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={aoFechar}
    >
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          {/* Faixa de severidade */}
          <View style={[styles.cabecalho, { backgroundColor: alerta.cor }]}>
            <View style={styles.cabecalhoIcone}>
              <AlertTriangle size={20} color="#ffffff" />
            </View>
            <View style={styles.cabecalhoTextos}>
              <Text style={styles.severidade}>{alerta.rotulo_severidade}</Text>
              <Text style={styles.tipo}>{alerta.tipo}</Text>
            </View>
            <TouchableOpacity
              onPress={aoFechar}
              hitSlop={12}
              accessibilityLabel="Fechar alerta"
            >
              <X size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Informacoes vitais */}
          <ScrollView style={styles.corpo} contentContainerStyle={styles.corpoConteudo}>
            <Linha Icone={MapPin} rotulo="Localização" valor={alerta.municipio} />
            <Linha Icone={Navigation} rotulo="Endereço/Região" valor={alerta.endereco} />
            <Linha
              Icone={AlertTriangle}
              rotulo="Prioridade"
              valor={alerta.prioridade}
              cor={alerta.cor}
            />
            <Linha Icone={Activity} rotulo="Status" valor={alerta.statusatual} />

            <View style={styles.blocoDescricao}>
              <Text style={styles.descricaoTitulo}>Descrição</Text>
              <Text style={styles.descricaoTexto}>{alerta.descricao}</Text>
            </View>

            <Text style={styles.rodapeAviso}>
              Mantenha-se em segurança e siga as orientações da Defesa Civil (199).
            </Text>

            {/* ATUALIZAÇÕES PELO WHATSAPP (mesmo chatbot do site) */}
            {LINK_WHATSAPP !== "" && (
              <TouchableOpacity
                style={styles.botaoWhatsApp}
                onPress={() =>
                  Linking.openURL(LINK_WHATSAPP).catch((erro) =>
                    console.error("Erro ao abrir o WhatsApp:", erro),
                  )
                }
              >
                <IconeWhatsApp tamanho={16} />
                <Text style={styles.botaoWhatsAppTexto}>Receber atualizações pelo WhatsApp</Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          {/* Rodape */}
          <View style={styles.rodape}>
            <Text style={styles.rodapeOrigem}>
              {alerta.origem === "openweather"
                ? "Detecção automática"
                : alerta.origem === "openweather_mock"
                  ? "Simulação de teste"
                  : "Prefeitura"}
              {" · "}
              {formatarData(alerta.criado_em)}
            </Text>
            <TouchableOpacity
              style={[styles.botao, { backgroundColor: alerta.cor }]}
              onPress={aoFechar}
            >
              <Text style={styles.botaoTexto}>{alerta.botao}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    botaoWhatsApp: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: ESPACO.sm,
      marginTop: ESPACO.xs,
      height: 44,
      borderRadius: RAIO.md,
      backgroundColor: c.whatsapp,
    },
    botaoWhatsAppTexto: { color: "#ffffff", fontSize: 14, fontWeight: "600" },
    fundo: { flex: 1, backgroundColor: c.veu, justifyContent: "center", alignItems: "center", padding: ESPACO.lg },
    caixa: {
      width: "100%",
      maxWidth: 420,
      maxHeight: "85%",
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      overflow: "hidden",
      ...SOMBRA_FLUTUANTE,
    },
    cabecalho: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md,
      paddingHorizontal: ESPACO.lg,
      paddingVertical: ESPACO.lg,
    },
    cabecalhoIcone: {
      width: 36,
      height: 36,
      borderRadius: RAIO.md,
      backgroundColor: "rgba(255,255,255,0.18)",
      alignItems: "center",
      justifyContent: "center",
    },
    cabecalhoTextos: { flex: 1 },
    severidade: { color: "rgba(255,255,255,0.85)", fontSize: 12, fontWeight: "500" },
    tipo: { color: "#ffffff", fontSize: 18, fontWeight: "700", marginTop: 1 },
    corpo: { flexGrow: 0 },
    corpoConteudo: { paddingHorizontal: ESPACO.lg, paddingVertical: ESPACO.lg, gap: ESPACO.md },
    linha: { flexDirection: "row", alignItems: "flex-start", gap: ESPACO.sm },
    linhaIcone: { marginTop: 2 },
    linhaTexto: { flex: 1, ...TIPO.legenda, fontSize: 14, lineHeight: 20, color: c.textoSecundario },
    linhaRotulo: { fontWeight: "600", color: c.texto },
    blocoDescricao: { backgroundColor: c.superficieAlt, borderRadius: RAIO.md, padding: ESPACO.md },
    descricaoTitulo: { ...TIPO.rotulo, color: c.textoTerciario, marginBottom: ESPACO.xs },
    descricaoTexto: { ...TIPO.corpo, fontSize: 14, color: c.texto },
    rodapeAviso: { ...TIPO.legenda, fontSize: 12, color: c.textoSecundario },
    rodape: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: ESPACO.md,
      borderTopWidth: 1,
      borderTopColor: c.borda,
      paddingHorizontal: ESPACO.lg,
      paddingVertical: ESPACO.md,
    },
    rodapeOrigem: { flex: 1, fontSize: 12, color: c.textoTerciario },
    botao: { paddingHorizontal: ESPACO.lg, height: 40, justifyContent: "center", borderRadius: RAIO.md },
    botaoTexto: { color: "#ffffff", fontWeight: "600", fontSize: 14 },
  });
