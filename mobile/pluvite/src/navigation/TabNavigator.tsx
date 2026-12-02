import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { CloudSun, Globe, Map as IconeMapa, Phone, Route, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import Mapa from "../pages/mapa/page";
import Clima from "../pages/clima/page";
import Rotas from "../pages/rotas/page";
import Feed from "../pages/feed/page";
import Contatos from "../pages/contatos/page";
import Perfil from "../pages/perfil/page";
import { useTema } from "../context/TemaContext";

export type AbasParamList = {
  Mapa: undefined;
  Clima: undefined;
  Rotas: undefined;
  Feed: undefined;
  Contatos: undefined;
  Perfil: undefined;
};

const Tab = createBottomTabNavigator<AbasParamList>();

// Mesma ordem e ícones da navbar2 do site (Mapa, Clima, Rotas, Feed) + Contatos e Perfil.
// O app abre na aba Clima (initialRouteName), como antes da aba Mapa existir.
// Barra na cor da superfície com o item ativo na cor da marca (padrão Material 3 / iOS).
export default function TabNavigator() {
  const insets = useSafeAreaInsets();
  const { cores } = useTema();

  return (
    <Tab.Navigator
      initialRouteName="Clima"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.link,
        tabBarInactiveTintColor: cores.textoTerciario,
        tabBarStyle: {
          backgroundColor: cores.superficie,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: cores.borda,
          elevation: 0,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "500" },
      }}
    >
      <Tab.Screen
        name="Mapa"
        component={Mapa}
        options={{ tabBarIcon: ({ color }) => <IconeMapa color={color} size={22} strokeWidth={1.8} /> }}
      />
      <Tab.Screen
        name="Clima"
        component={Clima}
        options={{ tabBarIcon: ({ color }) => <CloudSun color={color} size={22} strokeWidth={1.8} /> }}
      />
      <Tab.Screen
        name="Rotas"
        component={Rotas}
        options={{ tabBarIcon: ({ color }) => <Route color={color} size={22} strokeWidth={1.8} /> }}
      />
      <Tab.Screen
        name="Feed"
        component={Feed}
        options={{ tabBarIcon: ({ color }) => <Globe color={color} size={22} strokeWidth={1.8} /> }}
      />
      <Tab.Screen
        name="Contatos"
        component={Contatos}
        options={{ tabBarIcon: ({ color }) => <Phone color={color} size={22} strokeWidth={1.8} /> }}
      />
      <Tab.Screen
        name="Perfil"
        component={Perfil}
        options={{ tabBarIcon: ({ color }) => <User color={color} size={22} strokeWidth={1.8} /> }}
      />
    </Tab.Navigator>
  );
}
