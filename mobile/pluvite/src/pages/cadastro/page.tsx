import React, { useState } from "react";
import { Alert, Text, TouchableOpacity } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

import { supabase } from "../lib/supabase";
import { RootStackParamList } from "../../../App";
import {
  BotaoPrincipal,
  BotoesSociais,
  CampoAutenticacao,
  LayoutAutenticacao,
  useEstilosAutenticacao,
} from "../../components/LayoutAutenticacao";
import { entrarComProvedor, type ProvedorSocial } from "../../services/auth";
import { IDADE_MINIMA, MENSAGEM_IDADE_MINIMA } from "../../lib/constantes";
import {
  dataBrParaIso,
  formatarDataDigitada,
  validarNascimento,
  validarNome,
} from "../../lib/validacao";

type Props = NativeStackScreenProps<RootStackParamList, "Cadastro">;

export default function Cadastro({ navigation }: Props) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [nascimento, setNascimento] = useState(""); // "DD/MM/AAAA"
  const [senha, setSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const estilosAutenticacao = useEstilosAutenticacao();

  const handleCadastro = async () => {
    if (!nome.trim() || !email.trim() || !nascimento || !senha || !confirmarSenha) {
      Alert.alert("Cadastro", "Por favor, preencha todos os campos.");
      return;
    }
    const erroNome = validarNome(nome, true);
    if (erroNome) {
      Alert.alert("Cadastro", erroNome);
      return;
    }
    // Só maiores de 18 anos (o banco também recusa o cadastro de menores)
    const erroNascimento = validarNascimento(nascimento, true);
    if (erroNascimento) {
      Alert.alert("Cadastro", erroNascimento);
      return;
    }
    if (senha.length < 6) {
      Alert.alert("Cadastro", "A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (senha !== confirmarSenha) {
      Alert.alert("Cadastro", "As senhas não coincidem!");
      return;
    }

    setCarregando(true);
    try {
      // Nome e nascimento vão nos metadados: o trigger handle_new_user() cria a linha em
      // "cidadao" com eles e recusa menores de 18 (migration 20261127120000_idade_minima.sql).
      const dataNascimento = dataBrParaIso(nascimento);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
        options: { data: { nome_completo: nome.trim(), data_nascimento: dataNascimento } },
      });

      if (error) {
        console.error("Erro ao criar conta:", error);
        // O trigger recusou pela idade: o Auth devolve "Database error saving new user"
        const mensagem = /database error/i.test(error.message) ? MENSAGEM_IDADE_MINIMA : error.message;
        Alert.alert("Cadastro", "Erro ao criar conta: " + mensagem);
        return;
      }

      // E-mail já cadastrado (ex.: pelo Google): o Supabase não dá erro e não grava a senha
      if (data.user && data.user.identities?.length === 0) {
        Alert.alert(
          "Cadastro",
          "Este e-mail já tem conta. Entre pelo login (ou com Google/Facebook). Se nunca criou senha, use \"Esqueci minha senha\".",
          [{ text: "OK", onPress: () => navigation.navigate("Login") }],
        );
        return;
      }

      // Garantia para bancos sem o trigger: só funciona com sessão ativa (RLS)
      if (data.session && data.user) {
        const { error: erroPerfil } = await supabase
          .from("cidadao")
          .upsert(
            {
              auth_id: data.user.id,
              nome_completo: nome.trim(),
              email: email.trim(),
              data_nascimento: dataNascimento,
            },
            { onConflict: "auth_id" },
          );
        if (erroPerfil) console.error("Erro ao garantir a linha do cidadão:", erroPerfil);
        // Com sessão, o App.tsx já leva para as abas (evento SIGNED_IN)
        Alert.alert("Cadastro", "Conta criada com sucesso! Complete seu perfil para receber alertas.");
        return;
      }

      Alert.alert(
        "Confirme seu e-mail",
        "Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, entre com sua senha.",
        [{ text: "OK", onPress: () => navigation.navigate("Login") }],
      );
    } catch (erro) {
      console.error("Erro inesperado no cadastro:", erro);
      Alert.alert("Cadastro", "Ocorreu um erro no servidor. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  };

  const handleSocialCadastro = async (provedor: ProvedorSocial) => {
    try {
      await entrarComProvedor(provedor);
    } catch (erro) {
      console.error(`Erro ao cadastrar com o ${provedor}:`, erro);
      Alert.alert("Cadastro social", erro instanceof Error ? erro.message : "Tente novamente.");
    }
  };

  return (
    <LayoutAutenticacao
      aoVoltar={() => navigation.navigate("Inicio")}
      titulo="Crie sua conta"
      subtitulo="Leva menos de um minuto. Usamos seus dados só para alertas e segurança."
    >
      <CampoAutenticacao
        placeholder="Nome completo"
        autoCapitalize="words"
        value={nome}
        onChangeText={setNome}
        editable={!carregando}
      />
      <CampoAutenticacao
        placeholder="E-mail"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        editable={!carregando}
      />
      <CampoAutenticacao
        placeholder="Data de nascimento (DD/MM/AAAA)"
        keyboardType="number-pad"
        maxLength={10}
        value={nascimento}
        onChangeText={(t) => setNascimento(formatarDataDigitada(t))}
        editable={!carregando}
      />
      <Text style={estilosAutenticacao.aviso}>
        Cadastro permitido apenas para maiores de {IDADE_MINIMA} anos.
      </Text>
      <CampoAutenticacao
        placeholder="Senha (mínimo 6 caracteres)"
        senha
        value={senha}
        onChangeText={setSenha}
        editable={!carregando}
      />
      <CampoAutenticacao
        placeholder="Confirmar senha"
        senha
        value={confirmarSenha}
        onChangeText={setConfirmarSenha}
        editable={!carregando}
        onSubmitEditing={handleCadastro}
      />

      <BotaoPrincipal texto="Criar conta" carregando={carregando} onPress={handleCadastro} />

      <BotoesSociais aoEscolher={handleSocialCadastro} desabilitado={carregando} />

      <TouchableOpacity onPress={() => navigation.navigate("Login")}>
        <Text style={estilosAutenticacao.rodape}>
          Já possui uma conta? <Text style={estilosAutenticacao.link}>Entre</Text>
        </Text>
      </TouchableOpacity>
    </LayoutAutenticacao>
  );
}
