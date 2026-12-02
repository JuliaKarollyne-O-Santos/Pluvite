// TELA INICIAL (quem ainda não entrou) — no estilo do app gov.br: fotos em tela cheia trocando
// sozinhas (carrossel), uma "meia bola" de vidro fosco embaixo (a própria foto desfocada) com a
// mensagem de cada foto, o botão "Entrar" no topo e o botão do WhatsApp no centro, entre a foto e a
// meia bola, para emergências (sem pedir login nem idade).
// Fotos: Defesa Civil, bombeiros e clima em src/assets/inicio (Pexels, licença livre — veja CREDITOS.md).

import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import type { RootStackParamList } from "../../../App";
import BotaoAjudaWhatsApp from "../../components/BotaoAjudaWhatsApp";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../../lib/tema";

type Props = NativeStackScreenProps<RootStackParamList, "Inicio">;

const SLIDES: { imagem: ImageSourcePropType; titulo: string; texto: string }[] = [
  {
    imagem: require("../../assets/inicio/resgate-enchente.jpg"),
    titulo: "Defesa Civil ao seu lado",
    texto: "Alertas oficiais e orientação quando a chuva aperta.",
  },
  {
    imagem: require("../../assets/inicio/raios-cidade.jpg"),
    titulo: "Alertas de chuva e tempestade",
    texto: "Avisos em tempo real para a sua cidade, direto no celular.",
  },
  {
    imagem: require("../../assets/inicio/bombeiro.jpg"),
    titulo: "Conectado às autoridades",
    texto: "Suas ocorrências chegam à prefeitura e às equipes de resposta.",
  },
  {
    imagem: require("../../assets/inicio/tempestade-mar.jpg"),
    titulo: "Previsão do tempo atualizada",
    texto: "Chuva, vento e temperatura do Vale do Paraíba e Litoral Norte.",
  },
  {
    imagem: require("../../assets/inicio/equipe-resgate.jpg"),
    titulo: "Rotas mais seguras",
    texto: "Desvie de alagamentos e vias bloqueadas nos dias de chuva.",
  },
];

const INTERVALO_MS = 5000;
const TAMANHO_WHATSAPP = 76;
const TRANSICAO_MS = 900;

export default function Inicio({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  const [atual, setAtual] = useState(0);
  // Uma opacidade por foto: todas ficam empilhadas e a atual aparece por cima (cross-fade)
  const opacidades = useRef(SLIDES.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))).current;
  const textoVisivel = useRef(new Animated.Value(1)).current;

  const irPara = (proximo: number) => {
    Animated.parallel([
      ...opacidades.map((valor, i) =>
        Animated.timing(valor, { toValue: i === proximo ? 1 : 0, duration: TRANSICAO_MS, useNativeDriver: true }),
      ),
      Animated.sequence([
        Animated.timing(textoVisivel, { toValue: 0, duration: 250, useNativeDriver: true }),
        Animated.timing(textoVisivel, { toValue: 1, duration: 350, delay: 100, useNativeDriver: true }),
      ]),
    ]).start();
    // Troca o texto quando ele está apagado
    setTimeout(() => setAtual(proximo), 250);
  };

  // CARROSSEL AUTOMÁTICO (reinicia a contagem quando a pessoa toca num indicador)
  useEffect(() => {
    const timer = setTimeout(() => irPara((atual + 1) % SLIDES.length), INTERVALO_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atual]);

  // "Meia bola": círculo bem mais largo que a tela, só o arco de cima aparece
  const diametro = width * 2.4;
  const alturaPainel = Math.max(200, height * 0.25) + insets.bottom;
  const esquerdaArco = (width - diametro) / 2;

  return (
    <View style={styles.tela}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* FOTOS */}
      {SLIDES.map((slide, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { opacity: opacidades[i] }]}>
          <Image source={slide.imagem} style={styles.foto} resizeMode="cover" />
        </Animated.View>
      ))}
      {/* Degradê escuro no topo: logo e botão legíveis em qualquer foto, sem linha marcada */}
      <Svg style={styles.veuTopo} pointerEvents="none" width="100%" height="100%">
        <Defs>
          <LinearGradient id="veu" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#091c4b" stopOpacity="0.65" />
            <Stop offset="1" stopColor="#091c4b" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#veu)" />
      </Svg>

      {/* TOPO: marca + Entrar */}
      <View style={[styles.topo, { paddingTop: insets.top + ESPACO.sm }]}>
        <Image source={require("../../assets/PluviteIcon.jpg")} style={styles.logo} />
        <Text style={styles.marca}>Pluvite</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity
          style={styles.botaoEntrar}
          onPress={() => navigation.navigate("Login")}
          accessibilityRole="button"
        >
          <Text style={styles.botaoEntrarTexto}>Entrar</Text>
        </TouchableOpacity>
      </View>

      {/* MEIA BOLA COM A MENSAGEM */}
      <View style={[styles.painel, { height: alturaPainel }]}>
        <View
          style={[styles.arco, { width: diametro, height: diametro, borderRadius: diametro / 2, left: esquerdaArco }]}
        >
          {/* Vidro fosco: a mesma foto, desfocada e alinhada com a de trás, recortada pelo arco */}
          {SLIDES.map((slide, i) => (
            <Animated.Image
              key={i}
              source={slide.imagem}
              blurRadius={22}
              resizeMode="cover"
              style={{
                position: "absolute",
                top: -(height - alturaPainel),
                left: -esquerdaArco,
                width,
                height,
                opacity: opacidades[i],
              }}
            />
          ))}
          <View style={styles.vidro} />
        </View>

        {/* WhatsApp de emergência: no centro, entre a foto e a meia bola */}
        <View
          style={[
            styles.whatsapp,
            { top: -TAMANHO_WHATSAPP / 2, left: (width - TAMANHO_WHATSAPP) / 2 },
          ]}
        >
          <BotaoAjudaWhatsApp variante="destaque" tamanho={TAMANHO_WHATSAPP} />
        </View>

        <View style={[styles.conteudo, { paddingBottom: insets.bottom + ESPACO.lg }]}>
          <Animated.View style={{ opacity: textoVisivel, alignItems: "center" }}>
            <Text style={styles.titulo}>{SLIDES[atual].titulo}</Text>
            <Text style={styles.texto}>{SLIDES[atual].texto}</Text>
          </Animated.View>

          <View style={styles.indicadores}>
            {SLIDES.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => i !== atual && irPara(i)}
                hitSlop={8}
                accessibilityLabel={`Mostrar imagem ${i + 1} de ${SLIDES.length}`}
              >
                <View style={[styles.indicador, i === atual && styles.indicadorAtivo]} />
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={() => navigation.navigate("Cadastro")}>
            <Text style={styles.cadastro}>
              Não tem conta? <Text style={{ color: cores.link, fontWeight: "600" }}>Cadastre-se</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: c.marca },
    foto: { width: "100%", height: "100%" },
    veuTopo: { position: "absolute", top: 0, left: 0, right: 0, height: 220 },

    topo: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm + 2,
      paddingHorizontal: ESPACO.lg,
    },
    logo: { width: 34, height: 34, borderRadius: RAIO.md },
    marca: {
      color: "#ffffff",
      fontSize: 20,
      fontWeight: "700",
      textShadowColor: "rgba(0,0,0,0.35)",
      textShadowRadius: 6,
    },
    botaoEntrar: {
      height: 40,
      paddingHorizontal: ESPACO.xl,
      borderRadius: RAIO.pilula,
      backgroundColor: "#ffffff",
      justifyContent: "center",
    },
    botaoEntrarTexto: { color: "#0f35a0", fontSize: 15, fontWeight: "700" },

    painel: { position: "absolute", left: 0, right: 0, bottom: 0 },
    arco: { position: "absolute", top: 0, overflow: "hidden", backgroundColor: c.superficie },
    vidro: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: c.escuro ? "rgba(20,26,37,0.72)" : "rgba(255,255,255,0.7)",
    },
    whatsapp: { position: "absolute", zIndex: 2 },
    conteudo: {
      flex: 1,
      justifyContent: "flex-end",
      alignItems: "center",
      paddingHorizontal: ESPACO.xl + ESPACO.sm,
    },
    titulo: { ...TIPO.titulo, fontSize: 20, fontWeight: "700", color: c.texto, textAlign: "center" },
    texto: { ...TIPO.legenda, fontSize: 14, color: c.textoSecundario, textAlign: "center", marginTop: ESPACO.xs },
    indicadores: { flexDirection: "row", gap: ESPACO.sm, marginTop: ESPACO.lg, marginBottom: ESPACO.md },
    indicador: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.bordaForte },
    indicadorAtivo: { width: 24, backgroundColor: c.primaria },
    cadastro: { ...TIPO.legenda, fontSize: 14, color: c.textoSecundario },
  });
