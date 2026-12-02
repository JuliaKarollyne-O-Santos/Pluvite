import React, { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import {
  AlertTriangle,
  Ambulance,
  ChevronRight,
  Flame,
  HeartHandshake,
  Phone,
  Shield,
  ShieldAlert,
  UserPlus,
} from "lucide-react-native";

import Cabecalho from "../../components/Cabecalho";
import BotaoAjudaWhatsApp from "../../components/BotaoAjudaWhatsApp";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../../lib/tema";
import { supabase } from "../lib/supabase";

// Cor de cada serviço só no ícone (identificação rápida); o resto da tela é neutro
const CONTATOS = [
  {
    nome: "Defesa Civil",
    numero: "199",
    cor: "#2563eb",
    descricao: "Enchentes, deslizamentos e desastres naturais",
    Icone: ShieldAlert,
  },
  {
    nome: "Bombeiros",
    numero: "193",
    cor: "#dc2626",
    descricao: "Resgates e perigo imediato",
    Icone: Flame,
  },
  {
    nome: "SAMU",
    numero: "192",
    cor: "#059669",
    descricao: "Emergências médicas",
    Icone: Ambulance,
  },
  {
    nome: "Polícia Militar",
    numero: "190",
    cor: "#475569",
    descricao: "Segurança pública",
    Icone: Shield,
  },
];

interface ContatoPessoal {
  nome: string;
  telefone: string;
  parentesco: string | null;
}

export default function Contatos() {
  const [contatoPessoal, setContatoPessoal] = useState<ContatoPessoal | null>(null);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const navigation = useNavigation();

  // CONTATO DE EMERGÊNCIA DO PERFIL (recarrega ao voltar para a aba)
  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      (async () => {
        const { data: sessao } = await supabase.auth.getUser();
        if (!sessao.user) return;
        const { data, error } = await supabase
          .from("cidadao")
          .select("contato_emergencia_nome, contato_emergencia_telefone, contato_emergencia_parentesco")
          .eq("auth_id", sessao.user.id)
          .maybeSingle();
        if (error) {
          console.error("Erro ao carregar contato de emergência:", error);
          return;
        }
        if (!ativo) return;
        setContatoPessoal(
          data?.contato_emergencia_telefone
            ? {
                nome: data.contato_emergencia_nome || "Contato de emergência",
                telefone: data.contato_emergencia_telefone,
                parentesco: data.contato_emergencia_parentesco,
              }
            : null,
        );
      })();
      return () => {
        ativo = false;
      };
    }, []),
  );

  const ligar = (numero: string) => {
    Linking.openURL(`tel:${numero.replace(/[^\d+]/g, "")}`).catch((erro) => {
      console.error("Erro ao abrir o discador:", erro);
      Alert.alert("Ligação", "Não foi possível abrir o discador deste aparelho.");
    });
  };

  return (
    <View style={styles.container}>
      <Cabecalho />
      <ScrollView contentContainerStyle={styles.rolagem} showsVerticalScrollIndicator={false}>
        <Text style={styles.titulo}>Emergência</Text>
        <Text style={styles.subtitulo}>Ligação gratuita, 24 horas, de qualquer telefone.</Text>

        {/* AVISO */}
        <View style={styles.aviso}>
          <AlertTriangle size={18} color={cores.perigo} />
          <Text style={styles.avisoTexto}>
            <Text style={styles.avisoForte}>Em perigo agora? </Text>
            Saia da área de risco e ligue para um dos serviços abaixo.
          </Text>
        </View>

        {/* SERVIÇOS */}
        <Text style={styles.secao}>Serviços públicos</Text>
        <View style={styles.lista}>
          {CONTATOS.map(({ nome, numero, cor, descricao, Icone }, indice) => (
            <View key={numero} style={[styles.linha, indice > 0 && styles.divisor]}>
              <View style={[styles.icone, { backgroundColor: `${cor}${cores.escuro ? "33" : "14"}` }]}>
                <Icone size={20} color={cor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome}>{nome}</Text>
                <Text style={styles.descricao}>{descricao}</Text>
              </View>
              <TouchableOpacity
                style={styles.botaoLigar}
                onPress={() => ligar(numero)}
                accessibilityRole="button"
                accessibilityLabel={`Ligar para ${nome}, ${numero}`}
              >
                <Phone size={15} color={cores.sobrePrimaria} />
                <Text style={styles.botaoLigarTexto}>{numero}</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* CONTATO PESSOAL */}
        <Text style={styles.secao}>Seu contato de emergência</Text>
        <View style={styles.lista}>
          {contatoPessoal ? (
            <View style={styles.linha}>
              <View style={[styles.icone, { backgroundColor: cores.primariaSuave }]}>
                <HeartHandshake size={20} color={cores.link} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome}>{contatoPessoal.nome}</Text>
                <Text style={styles.descricao}>
                  {[contatoPessoal.parentesco, contatoPessoal.telefone].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.botaoLigar}
                onPress={() => ligar(contatoPessoal.telefone)}
                accessibilityLabel={`Ligar para ${contatoPessoal.nome}`}
              >
                <Phone size={15} color={cores.sobrePrimaria} />
                <Text style={styles.botaoLigarTexto}>Ligar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.linha}
              onPress={() => navigation.navigate("Perfil" as never)}
              accessibilityRole="button"
            >
              <View style={[styles.icone, { backgroundColor: cores.superficieAlt }]}>
                <UserPlus size={20} color={cores.textoSecundario} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome}>Adicionar contato</Text>
                <Text style={styles.descricao}>Cadastre em Perfil › Emergência para ligar com um toque.</Text>
              </View>
              <ChevronRight size={18} color={cores.textoTerciario} />
            </TouchableOpacity>
          )}
        </View>

        {/* WHATSAPP */}
        <View style={[styles.lista, styles.whatsapp]}>
          <BotaoAjudaWhatsApp variante="destaque" />
          <View style={{ flex: 1 }}>
            <Text style={styles.nome}>Alertas pelo WhatsApp</Text>
            <Text style={styles.descricao}>Receba os avisos de risco da sua cidade pelo chatbot do Pluvite.</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },
    rolagem: { padding: ESPACO.lg, paddingBottom: ESPACO.xxl },
    titulo: { ...TIPO.tituloTela, color: c.texto },
    subtitulo: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 2, marginBottom: ESPACO.lg },
    aviso: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: ESPACO.md,
      backgroundColor: c.perigoSuave,
      borderRadius: RAIO.lg,
      padding: ESPACO.md,
      marginBottom: ESPACO.xl,
    },
    avisoTexto: { flex: 1, ...TIPO.legenda, color: c.texto },
    avisoForte: { fontWeight: "600", color: c.perigo },
    secao: { ...TIPO.secao, color: c.texto, marginBottom: ESPACO.sm, marginLeft: 2 },
    lista: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      paddingHorizontal: ESPACO.lg,
      marginBottom: ESPACO.xl,
    },
    linha: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, paddingVertical: ESPACO.md + 2 },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.borda },
    icone: { width: 40, height: 40, borderRadius: RAIO.md, alignItems: "center", justifyContent: "center" },
    nome: { ...TIPO.corpoForte, color: c.texto },
    descricao: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 1 },
    botaoLigar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 36,
      paddingHorizontal: ESPACO.md + 2,
      borderRadius: RAIO.pilula,
      backgroundColor: c.primaria,
    },
    botaoLigarTexto: { color: c.sobrePrimaria, fontSize: 14, fontWeight: "600" },
    whatsapp: { flexDirection: "row", alignItems: "center", gap: ESPACO.lg, paddingVertical: ESPACO.lg },
  });
