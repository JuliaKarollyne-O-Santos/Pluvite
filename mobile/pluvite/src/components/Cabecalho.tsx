/**
 * Cabeçalho das telas principais — mesmo visual da navbar2 do site:
 * faixa azul-marinho (cor da marca, igual nos dois temas) com logo, ajuda do WhatsApp e avatar.
 */

import React, { useEffect, useState } from "react";
import { Image, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import BotaoAjudaWhatsApp from "./BotaoAjudaWhatsApp";
import { supabase } from "../pages/lib/supabase";
import { useEstilos, useTema } from "../context/TemaContext";
import { RAIO, type Paleta } from "../lib/tema";

interface DadosAvatar {
  nome: string;
  url: string | null;
}

/** Nome e foto do cidadão logado (recarrega quando a sessão muda). */
function useAvatar() {
  const [avatar, setAvatar] = useState<DadosAvatar>({ nome: "", url: null });

  useEffect(() => {
    let ativo = true;

    async function carregarAvatar(authId: string | null) {
      if (!authId) {
        if (ativo) setAvatar({ nome: "", url: null });
        return;
      }
      const { data, error } = await supabase
        .from("cidadao")
        .select("nome_completo, avatar_url")
        .eq("auth_id", authId)
        .maybeSingle();
      if (error) {
        console.error("Erro ao carregar avatar do cabeçalho:", error);
        return;
      }
      const url = data?.avatar_url && data.avatar_url.startsWith("http") ? data.avatar_url : null;
      if (ativo) setAvatar({ nome: data?.nome_completo ?? "", url });
    }

    supabase.auth.getUser().then(({ data }) => carregarAvatar(data.user?.id ?? null));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      // Fora do callback: chamadas ao Supabase dentro dele podem travar o cliente
      setTimeout(() => void carregarAvatar(sessao?.user.id ?? null), 0);
    });

    return () => {
      ativo = false;
      subscription.unsubscribe();
    };
  }, []);

  return avatar;
}

export default function Cabecalho() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const avatar = useAvatar();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  return (
    <View style={[styles.barra, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={cores.marca} />
      <View style={styles.conteudo}>
        {/* LOGOTIPO */}
        <View style={styles.logoLinha}>
          <Image source={require("../assets/PluviteIcon.jpg")} style={styles.logo} />
          <Text style={styles.marca}>Pluvite</Text>
        </View>

        {/* AÇÕES */}
        <View style={styles.acoes}>
          <BotaoAjudaWhatsApp />
          <TouchableOpacity
            onPress={() => navigation.navigate("Perfil" as never)}
            accessibilityLabel="Abrir perfil"
            style={styles.avatar}
          >
            {avatar.url ? (
              <Image source={{ uri: avatar.url }} style={styles.avatarImagem} />
            ) : (
              <Text style={styles.avatarInicial}>
                {avatar.nome ? avatar.nome.charAt(0).toUpperCase() : "P"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
  barra: {
    backgroundColor: c.marca,
    zIndex: 10,
  },
  conteudo: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  logoLinha: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 30, height: 30, borderRadius: RAIO.md },
  marca: { color: c.sobreMarca, fontSize: 18, fontWeight: "600", letterSpacing: -0.2 },
  acoes: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImagem: { width: "100%", height: "100%" },
  avatarInicial: { color: c.sobreMarca, fontWeight: "600", fontSize: 13 },
});
