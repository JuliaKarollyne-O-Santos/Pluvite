/**
 * @format
 */

// URL completa (o Supabase precisa; o Expo trazia isso embutido)
import "react-native-url-polyfill/auto";
import "react-native-gesture-handler";
import { AppRegistry, LogBox } from "react-native";
import App from "./App";

// Avisos esperados enquanto o Firebase (push) não está configurado: continuam no console
// do Metro, só não aparecem como balão amarelo na tela durante o desenvolvimento.
LogBox.ignoreLogs([
  "[push]",
  "This method is deprecated",
  "No Firebase App",
]);

AppRegistry.registerComponent("Pluvite", () => App);
