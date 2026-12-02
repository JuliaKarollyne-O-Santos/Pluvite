/**
 * Botão de ajuda do WhatsApp — versão mobile do web/app/components/BotaoAjudaWhatsApp.tsx.
 *
 * Mostra como se inscrever nos alertas pelo chatbot (web/app/python/chatbot) e abre a
 * conversa com o número que envia os alertas, já com "pluvite" escrito. No cabeçalho é um
 * botão discreto (ganha um ponto quando o município está em alerta); a variante "destaque"
 * é verde e pulsa.
 */

import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { AlertTriangle, ExternalLink, X } from "lucide-react-native";

import { useAlerta } from "../context/AlertaContext";
import { WHATSAPP_ALERTAS } from "../lib/configuracao";
import { useEstilos, useTema } from "../context/TemaContext";
import { ESPACO, RAIO, SOMBRA_FLUTUANTE, TIPO, type Paleta } from "../lib/tema";
import { alertaAindaVale } from "../services/alertas";

const NUMERO_WHATSAPP = WHATSAPP_ALERTAS.replace(/\D/g, "");
const LINK_WHATSAPP = NUMERO_WHATSAPP
  ? `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent("pluvite")}`
  : "";

const PASSOS = [
  { titulo: "Abra a conversa", texto: 'Toque em "Abrir WhatsApp" abaixo.' },
  { titulo: "Envie PLUVITE", texto: "A palavra já vem escrita. É só enviar a mensagem." },
  { titulo: "Responda com sua cidade", texto: "Digite o nome do município que quer acompanhar." },
  { titulo: "Pronto", texto: "Você vai receber os alertas de risco da sua cidade por lá." },
];

export function IconeWhatsApp({ tamanho = 20, cor = "#ffffff" }: { tamanho?: number; cor?: string }) {
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill={cor}>
      <Path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </Svg>
  );
}

export default function BotaoAjudaWhatsApp({
  variante = "cabecalho",
  tamanho = 56,
}: {
  /** "cabecalho" = botão pequeno no cabeçalho; "destaque" = botão grande pulsando */
  variante?: "cabecalho" | "destaque";
  /** Diâmetro do botão na variante "destaque" (padrão 56) */
  tamanho?: number;
}) {
  const { ultimoAlerta, municipioAlertas } = useAlerta();
  const [aberto, setAberto] = useState(false);
  const pulso = useRef(new Animated.Value(0)).current;
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  const emAlerta =
    !!ultimoAlerta && ultimoAlerta.prioridade !== "Zona Segura" && alertaAindaVale(ultimoAlerta);
  const destaque = variante === "destaque";

  // ANÉIS PULSANDO (só na variante destaque)
  useEffect(() => {
    if (!destaque) return;
    const animacao = Animated.loop(
      Animated.timing(pulso, { toValue: 1, duration: 2600, useNativeDriver: true }),
    );
    animacao.start();
    return () => animacao.stop();
  }, [destaque, pulso]);

  const handleAbrirWhatsApp = async () => {
    setAberto(false);
    try {
      await Linking.openURL(LINK_WHATSAPP);
    } catch (erro) {
      console.error("Erro ao abrir o WhatsApp:", erro);
      Alert.alert("WhatsApp", "Não foi possível abrir o WhatsApp neste aparelho.");
    }
  };

  const rotulo = emAlerta
    ? `${municipioAlertas} está em alerta — receba os avisos pelo WhatsApp`
    : "Ajuda: receber alertas pelo WhatsApp";

  return (
    <>
      {/* BOTÃO */}
      <TouchableOpacity
        onPress={() => setAberto(true)}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        activeOpacity={0.8}
        style={[
          styles.botao,
          destaque ? [styles.botaoDestaque, { width: tamanho, height: tamanho }] : styles.botaoCabecalho,
        ]}
      >
        {destaque && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.anel,
              { width: tamanho, height: tamanho, borderRadius: tamanho / 2 },
              {
                opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
                transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }],
              },
            ]}
          />
        )}
        <IconeWhatsApp tamanho={destaque ? Math.round(tamanho * 0.5) : 18} />
        {emAlerta && !destaque && <View style={styles.pontoAlerta} />}
      </TouchableOpacity>

      {/* INSTRUÇÕES */}
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={styles.overlay} onPress={() => setAberto(false)}>
          <Pressable style={styles.caixa} onPress={() => {}}>
            {/* CABEÇALHO */}
            <View style={styles.cabecalho}>
              <View style={styles.iconeVerde}>
                <IconeWhatsApp tamanho={20} cor={cores.whatsapp} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.titulo}>Alertas pelo WhatsApp</Text>
                <Text style={styles.subtitulo}>Receba os avisos de risco da sua cidade</Text>
              </View>
              <TouchableOpacity
                onPress={() => setAberto(false)}
                accessibilityLabel="Fechar"
                style={styles.fechar}
              >
                <X size={20} color={cores.textoSecundario} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: 4 }}>
              {/* AVISO DE ALERTA ATIVO */}
              {emAlerta && (
                <View style={styles.aviso}>
                  <AlertTriangle size={16} color={cores.perigo} />
                  <Text style={styles.avisoTexto}>
                    <Text style={{ fontWeight: "600" }}>{municipioAlertas} está em alerta. </Text>
                    Inscreva-se para receber as próximas atualizações no celular.
                  </Text>
                </View>
              )}

              {/* PASSO A PASSO */}
              <View style={styles.passos}>
                {PASSOS.map(({ titulo, texto }, indice) => (
                  <View key={titulo} style={styles.passo}>
                    <View style={styles.numero}>
                      <Text style={styles.numeroTexto}>{indice + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.passoTitulo}>{titulo}</Text>
                      <Text style={styles.passoTexto}>{texto}</Text>
                    </View>
                  </View>
                ))}
              </View>

              <Text style={styles.dica}>
                Para trocar de cidade, envie <Text style={styles.negrito}>CIDADE</Text>. Para parar de
                receber, envie <Text style={styles.negrito}>SAIR</Text>. Em emergência, ligue{" "}
                <Text style={styles.negrito}>199</Text> (Defesa Civil) ou{" "}
                <Text style={styles.negrito}>193</Text> (Bombeiros).
              </Text>

              {/* AÇÃO */}
              {LINK_WHATSAPP ? (
                <TouchableOpacity style={styles.acao} onPress={handleAbrirWhatsApp}>
                  <IconeWhatsApp tamanho={18} />
                  <Text style={styles.acaoTexto}>Abrir WhatsApp</Text>
                  <ExternalLink size={14} color="#ffffff" />
                </TouchableOpacity>
              ) : (
                <Text style={styles.semNumero}>O número de alertas ainda não foi configurado.</Text>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    botao: { alignItems: "center", justifyContent: "center", borderRadius: RAIO.pilula },
    // Discreto no cabeçalho: ícone branco sobre um véu claro (o ponto avisa quando há alerta)
    botaoCabecalho: { width: 36, height: 36, backgroundColor: "rgba(255,255,255,0.12)" },
    botaoDestaque: { width: 56, height: 56, backgroundColor: c.whatsapp, ...SOMBRA_FLUTUANTE },
    anel: {
      position: "absolute",
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 2,
      borderColor: c.whatsapp,
    },
    pontoAlerta: {
      position: "absolute",
      top: 1,
      right: 1,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: "#f5b400",
      borderWidth: 2,
      borderColor: c.marca,
    },
    overlay: { flex: 1, backgroundColor: c.veu, justifyContent: "center", padding: ESPACO.lg },
    caixa: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      overflow: "hidden",
      maxHeight: "90%",
      ...SOMBRA_FLUTUANTE,
    },
    cabecalho: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md,
      paddingHorizontal: ESPACO.lg,
      paddingTop: ESPACO.lg,
      paddingBottom: ESPACO.md,
      borderBottomWidth: 1,
      borderBottomColor: c.borda,
    },
    iconeVerde: {
      width: 36,
      height: 36,
      borderRadius: RAIO.md,
      backgroundColor: c.sucessoSuave,
      alignItems: "center",
      justifyContent: "center",
    },
    titulo: { ...TIPO.titulo, color: c.texto },
    subtitulo: { ...TIPO.legenda, color: c.textoSecundario },
    fechar: { padding: ESPACO.xs },
    aviso: {
      flexDirection: "row",
      gap: ESPACO.sm,
      marginHorizontal: ESPACO.lg,
      marginTop: ESPACO.lg,
      padding: ESPACO.md,
      borderRadius: RAIO.md,
      backgroundColor: c.perigoSuave,
    },
    avisoTexto: { flex: 1, ...TIPO.legenda, color: c.perigo },
    passos: { paddingHorizontal: ESPACO.lg, paddingVertical: ESPACO.lg, gap: ESPACO.md },
    passo: { flexDirection: "row", gap: ESPACO.md, alignItems: "flex-start" },
    numero: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.bordaForte,
      alignItems: "center",
      justifyContent: "center",
    },
    numeroTexto: { fontSize: 12, fontWeight: "600", color: c.textoSecundario },
    passoTitulo: { ...TIPO.corpoForte, fontSize: 14, color: c.texto },
    passoTexto: { ...TIPO.legenda, color: c.textoSecundario },
    dica: {
      marginHorizontal: ESPACO.lg,
      padding: ESPACO.md,
      borderRadius: RAIO.md,
      backgroundColor: c.superficieAlt,
      ...TIPO.legenda,
      fontSize: 12,
      color: c.textoSecundario,
    },
    negrito: { fontWeight: "600", color: c.texto },
    acao: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: ESPACO.sm,
      margin: ESPACO.lg,
      height: 48,
      borderRadius: RAIO.md,
      backgroundColor: c.whatsapp,
    },
    acaoTexto: { color: "#ffffff", fontSize: 15, fontWeight: "600" },
    semNumero: {
      margin: ESPACO.lg,
      padding: ESPACO.md,
      borderRadius: RAIO.md,
      backgroundColor: c.avisoSuave,
      color: c.aviso,
      textAlign: "center",
      ...TIPO.legenda,
    },
  });
