import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Linking, StatusBar, StyleSheet, View } from "react-native";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  createNavigationContainerRef,
  type Theme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import Inicio from "./src/pages/inicio/page";
import Login from "./src/pages/login/page";
import Cadastro from "./src/pages/cadastro/page";
import TabNavigator from "./src/navigation/TabNavigator";
import { AlertaProvider } from "./src/context/AlertaContext";
import { supabase } from "./src/pages/lib/supabase";
import { tratarRetornoLogin } from "./src/services/auth";
import { TemaProvider, useTema } from "./src/context/TemaContext";

export type RootStackParamList = {
  Inicio: undefined;
  Login: undefined;
  Cadastro: undefined;
  MainTabs: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const navegacao = createNavigationContainerRef<RootStackParamList>();

const irPara = (tela: "Inicio" | "MainTabs") => {
  if (navegacao.isReady() && navegacao.getCurrentRoute()?.name !== tela) {
    navegacao.reset({ index: 0, routes: [{ name: tela }] });
  }
};

export default function App() {
  return (
    <TemaProvider>
      <AppComTema />
    </TemaProvider>
  );
}

function AppComTema() {
  const { cores } = useTema();
  // null = ainda verificando se há sessão salva. Sem sessão, abre na tela inicial (como o site)
  const [telaInicial, setTelaInicial] = useState<"Inicio" | "MainTabs" | null>(null);

  // SESSÃO SALVA: abre direto nas abas se já estiver logado
  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Erro ao ler a sessão salva:", error);
      setTelaInicial(data.session ? "MainTabs" : "Inicio");
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_IN") irPara("MainTabs");
      if (evento === "SIGNED_OUT") irPara("Inicio");
    });
    return () => subscription.unsubscribe();
  }, []);

  // RETORNO DO LOGIN SOCIAL (pluvite://auth)
  useEffect(() => {
    const tratar = (url: string | null) =>
      tratarRetornoLogin(url).catch((erro: unknown) => {
        console.error("Erro no retorno do login social:", erro);
        Alert.alert(
          "Login social",
          erro instanceof Error ? erro.message : "Não foi possível concluir o login.",
        );
      });

    void Linking.getInitialURL().then(tratar);
    const inscricao = Linking.addEventListener("url", ({ url }) => void tratar(url));
    return () => inscricao.remove();
  }, []);

  if (!telaInicial) {
    return (
      <View style={[styles.abertura, { backgroundColor: cores.marca }]}>
        <StatusBar barStyle="light-content" backgroundColor={cores.marca} />
        <Image source={require("./src/assets/PluviteIcon.jpg")} style={styles.logo} />
        <ActivityIndicator color="#ffffff" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      {/* Alertas: FCM, WebSocket e consulta ao reabrir o app */}
      <AlertaProvider>
        <NavigationContainer ref={navegacao} theme={temaNavegacao(cores)}>
          {/* O cabeçalho é sempre azul-marinho (marca), nos dois temas */}
          <StatusBar barStyle="light-content" backgroundColor={cores.marca} />
          <Stack.Navigator
            initialRouteName={telaInicial}
            screenOptions={{ headerShown: false, animation: "fade" }}
          >
            <Stack.Screen name="Inicio" component={Inicio} />
            <Stack.Screen name="Login" component={Login} options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="Cadastro" component={Cadastro} options={{ animation: "slide_from_right" }} />
            <Stack.Screen name="MainTabs" component={TabNavigator} />
          </Stack.Navigator>
        </NavigationContainer>
      </AlertaProvider>
    </SafeAreaProvider>
  );
}

// Fundo das transições e cartões da navegação no mesmo tom das telas
function temaNavegacao(cores: ReturnType<typeof useTema>["cores"]): Theme {
  const base = cores.escuro ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: cores.primaria,
      background: cores.fundo,
      card: cores.superficie,
      text: cores.texto,
      border: cores.borda,
    },
  };
}

const styles = StyleSheet.create({
  abertura: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 24,
  },
  logo: { width: 88, height: 88, borderRadius: 20 },
});
