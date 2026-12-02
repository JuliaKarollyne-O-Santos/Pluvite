/**
 * Peças comuns de Login e Cadastro: marca discreta no topo, formulário num card com borda
 * fina e botões sociais no padrão dos provedores (contorno neutro + ícone da marca).
 * Segue o tema claro/escuro.
 */

import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { ArrowLeft, Eye, EyeOff } from "lucide-react-native";

import { useEstilos, useTema } from "../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../lib/tema";
import type { ProvedorSocial } from "../services/auth";

export function LayoutAutenticacao({
  titulo,
  subtitulo,
  children,
  aoVoltar,
}: {
  titulo: string;
  subtitulo: string;
  children: React.ReactNode;
  /** Mostra a seta de voltar (para a tela inicial) */
  aoVoltar?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <SafeAreaView style={styles.tela}>
      <StatusBar barStyle={cores.escuro ? "light-content" : "dark-content"} backgroundColor={cores.fundo} />
      {aoVoltar && (
        <TouchableOpacity style={[styles.voltar, { top: insets.top + ESPACO.sm }]} onPress={aoVoltar} accessibilityLabel="Voltar" hitSlop={8}>
          <ArrowLeft size={22} color={cores.texto} />
        </TouchableOpacity>
      )}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={styles.rolagem}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* MARCA */}
          <View style={styles.marca}>
            <Image source={require("../assets/PluviteIcon.jpg")} style={styles.logo} />
            <Text style={styles.nomeMarca}>Pluvite</Text>
            <Text style={styles.descricao}>Alertas de chuva, rotas seguras e ocorrências do Vale do Paraíba.</Text>
          </View>

          {/* FORMULÁRIO */}
          <View style={styles.card}>
            <Text style={styles.titulo}>{titulo}</Text>
            <Text style={styles.subtitulo}>{subtitulo}</Text>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Campo de texto do formulário; `senha` adiciona o botão de mostrar/ocultar. */
export function CampoAutenticacao({ senha, ...props }: TextInputProps & { senha?: boolean }) {
  const [visivel, setVisivel] = useState(false);
  const [focado, setFocado] = useState(false);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.campoCaixa}>
      <TextInput
        placeholderTextColor={cores.textoTerciario}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={senha && !visivel}
        style={[styles.campo, focado && styles.campoFocado, senha && { paddingRight: 48 }]}
        onFocus={() => setFocado(true)}
        onBlur={() => setFocado(false)}
        {...props}
      />
      {senha && (
        <TouchableOpacity
          style={styles.olho}
          onPress={() => setVisivel((v) => !v)}
          accessibilityLabel={visivel ? "Ocultar senha" : "Mostrar senha"}
        >
          {visivel ? <EyeOff size={18} color={cores.textoTerciario} /> : <Eye size={18} color={cores.textoTerciario} />}
        </TouchableOpacity>
      )}
    </View>
  );
}

export function BotaoPrincipal({
  texto,
  carregando,
  onPress,
}: {
  texto: string;
  carregando: boolean;
  onPress: () => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <TouchableOpacity
      style={[styles.botao, carregando && { opacity: 0.7 }]}
      onPress={onPress}
      disabled={carregando}
      activeOpacity={0.85}
    >
      {carregando ? (
        <ActivityIndicator color={cores.sobrePrimaria} />
      ) : (
        <Text style={styles.botaoTexto}>{texto}</Text>
      )}
    </TouchableOpacity>
  );
}

export function BotoesSociais({
  aoEscolher,
  desabilitado,
}: {
  aoEscolher: (provedor: ProvedorSocial) => void;
  desabilitado?: boolean;
}) {
  const styles = useEstilos(criarEstilos);
  return (
    <>
      <View style={styles.divisor}>
        <View style={styles.divisorLinha} />
        <Text style={styles.divisorTexto}>ou</Text>
        <View style={styles.divisorLinha} />
      </View>

      <TouchableOpacity style={styles.social} onPress={() => aoEscolher("google")} disabled={desabilitado}>
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <Path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <Path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <Path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </Svg>
        <Text style={styles.socialTexto}>Continuar com o Google</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.social} onPress={() => aoEscolher("facebook")} disabled={desabilitado}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="#1877F2">
          <Path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </Svg>
        <Text style={styles.socialTexto}>Continuar com o Facebook</Text>
      </TouchableOpacity>
    </>
  );
}

const criarEstilosAutenticacao = (c: Paleta) =>
  StyleSheet.create({
    link: { color: c.link, fontWeight: "600" },
    rodape: { textAlign: "center", marginTop: ESPACO.lg, ...TIPO.legenda, fontSize: 14, color: c.textoSecundario },
    aviso: { ...TIPO.legenda, fontSize: 12, color: c.textoTerciario, marginTop: -4, marginBottom: ESPACO.md, marginLeft: 2 },
    linkDireita: { alignSelf: "flex-end", marginTop: -2, marginBottom: ESPACO.md },
  });

/** Estilos de texto comuns às telas de Login e Cadastro (seguem o tema) */
export function useEstilosAutenticacao() {
  return useEstilos(criarEstilosAutenticacao);
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: c.fundo },
    voltar: { position: "absolute", left: ESPACO.md, zIndex: 2, padding: ESPACO.sm },
    rolagem: { flexGrow: 1, justifyContent: "center", padding: ESPACO.xl, paddingVertical: ESPACO.xxl },
    marca: { alignItems: "center", marginBottom: ESPACO.xl },
    logo: { width: 52, height: 52, borderRadius: RAIO.lg, marginBottom: ESPACO.md },
    nomeMarca: { ...TIPO.tituloTela, color: c.texto },
    descricao: {
      ...TIPO.legenda,
      color: c.textoSecundario,
      textAlign: "center",
      marginTop: ESPACO.xs,
      maxWidth: 280,
    },
    card: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      padding: ESPACO.xl,
    },
    titulo: { ...TIPO.titulo, color: c.texto },
    subtitulo: { ...TIPO.legenda, color: c.textoSecundario, marginTop: ESPACO.xs, marginBottom: ESPACO.lg },
    campoCaixa: { justifyContent: "center", marginBottom: ESPACO.md },
    campo: {
      height: 48,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.bordaForte,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md + 2,
      fontSize: 15,
      color: c.texto,
    },
    campoFocado: { borderColor: c.primaria, borderWidth: 1.5 },
    olho: { position: "absolute", right: ESPACO.md, padding: ESPACO.xs },
    botao: {
      height: 48,
      backgroundColor: c.primaria,
      borderRadius: RAIO.md,
      alignItems: "center",
      justifyContent: "center",
      marginTop: ESPACO.xs,
    },
    botaoTexto: { color: c.sobrePrimaria, fontSize: 15, fontWeight: "600" },
    divisor: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, marginVertical: ESPACO.lg },
    divisorLinha: { flex: 1, height: 1, backgroundColor: c.borda },
    divisorTexto: { ...TIPO.legenda, color: c.textoTerciario },
    social: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: ESPACO.sm + 2,
      height: 48,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
      backgroundColor: c.superficie,
      marginBottom: ESPACO.sm + 2,
    },
    socialTexto: { fontSize: 15, fontWeight: "500", color: c.texto },
  });
