// PERFIL DO CIDADÃO — mesmas seções do perfil do site (web/app/perfil/page.tsx):
// dados, emergência, publicações, notificações e configurações (tema, conta, permissões, ajuda).

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { launchImageLibrary } from "react-native-image-picker";
import { decode } from "base64-arraybuffer";
import {
  Accessibility,
  Bell,
  BellRing,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  CloudRain,
  ExternalLink,
  FileText,
  HeartPulse,
  Image as IconeImagem,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Moon,
  Mountain,
  Pencil,
  Phone,
  Settings,
  Shield,
  Smartphone,
  Sun,
  Trash2,
  User,
  X,
  type LucideIcon,
} from "lucide-react-native";

import Cabecalho from "../../components/Cabecalho";
import { CampoAutenticacao } from "../../components/LayoutAutenticacao";
import { supabase } from "../lib/supabase";
import { MUNICIPIOS, normalizar, type StatusOcorrencia } from "../../lib/constantes";
import { SITE_PLUVITE, WHATSAPP_ALERTAS } from "../../lib/configuracao";
import { useAlerta } from "../../context/AlertaContext";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, ICONE_STATUS, RAIO, TIPO, type Paleta, type PreferenciaTema } from "../../lib/tema";
import {
  dataBrParaIso,
  dataIsoParaBr,
  formatarCep,
  formatarDataDigitada,
  formatarTelefone,
  validarCep,
  validarNascimento,
  validarNome,
  validarTelefone,
} from "../../lib/validacao";

type Secao = "dados" | "emergencia" | "publicacoes" | "notificacoes" | "configuracoes";
type Bloco = "pessoais" | "endereco" | "acessibilidade" | "medico" | "contatoEmergencia" | "alertas" | null;
type Erros = Partial<Record<string, string>>;
type CampoNotificacao = "notif_chuva_forte" | "notif_deslizamento" | "notif_email" | "notif_push";

const TIPOS_SANGUINEOS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const PERFIL_VAZIO = {
  nome_completo: "",
  email: "",
  telefone: "",
  data_nascimento: "", // na tela fica "DD/MM/AAAA"; no banco, "AAAA-MM-DD"
  cidade: "",
  municipio_alertas: "",
  bairro: "",
  cep: "",
  pcd: false,
  tipo_deficiencia: "Nenhuma",
  avatar_url: "",
  tipo_sanguineo: "",
  alergias: "",
  condicoes_medicas: "",
  medicamentos_uso: "",
  contato_emergencia_nome: "",
  contato_emergencia_telefone: "",
  contato_emergencia_parentesco: "",
  notif_chuva_forte: true,
  notif_deslizamento: true,
  notif_email: true,
  notif_push: true,
};
type DadosPerfil = typeof PERFIL_VAZIO;

interface ContaInfo {
  provedor: string;
  emailConfirmado: boolean;
  criadoEm: string | null;
  ultimoAcesso: string | null;
}

interface Publicacao {
  id: string;
  tipo: string;
  status: StatusOcorrencia;
  endereco: string;
  criadoEm: string;
  imagemUrl: string | null;
}

// Máscara aplicada enquanto digita, igual ao site
const MASCARAS: Partial<Record<keyof DadosPerfil, (valor: string) => string>> = {
  telefone: formatarTelefone,
  contato_emergencia_telefone: formatarTelefone,
  cep: formatarCep,
  data_nascimento: formatarDataDigitada,
};

const LINK_WHATSAPP = WHATSAPP_ALERTAS
  ? `https://wa.me/${WHATSAPP_ALERTAS.replace(/\D/g, "")}?text=${encodeURIComponent("pluvite")}`
  : "";

// Confere só os campos do bloco que está sendo salvo
function validarBloco(bloco: Bloco, p: DadosPerfil): Erros {
  const erros: Erros = {};
  const anotar = (campo: keyof DadosPerfil, erro: string | null) => {
    if (erro) erros[campo] = erro;
  };
  if (bloco === "pessoais") {
    anotar("nome_completo", validarNome(p.nome_completo, true));
    anotar("telefone", validarTelefone(p.telefone));
    anotar("data_nascimento", validarNascimento(p.data_nascimento));
  }
  if (bloco === "endereco") anotar("cep", validarCep(p.cep));
  if (bloco === "acessibilidade" && p.pcd && !p.tipo_deficiencia.trim()) {
    erros.tipo_deficiencia = "Informe qual é a deficiência.";
  }
  if (bloco === "contatoEmergencia") {
    const temNome = Boolean(p.contato_emergencia_nome.trim());
    const temTelefone = Boolean(p.contato_emergencia_telefone);
    anotar("contato_emergencia_nome", validarNome(p.contato_emergencia_nome, temTelefone));
    anotar("contato_emergencia_telefone", validarTelefone(p.contato_emergencia_telefone));
    if (temNome && !temTelefone) erros.contato_emergencia_telefone = "Informe o telefone do contato.";
  }
  return erros;
}

function formatarData(iso: string | null, opcoes: Intl.DateTimeFormatOptions) {
  if (!iso) return "—";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "—" : data.toLocaleDateString("pt-BR", opcoes);
}

const NOMES_PROVEDOR: Record<string, string> = { email: "E-mail e senha", google: "Google", facebook: "Facebook" };

// ───────────────────────────── COMPONENTES DA TELA ─────────────────────────────
// FICAM FORA DO COMPONENTE PRINCIPAL DE PROPÓSITO: componente declarado dentro de outro é
// recriado a cada letra digitada, o TextInput é desmontado e o teclado fecha.

function CardHeader({
  Icone,
  title,
  editando,
  carregando,
  onEditar,
  onCancelar,
  onSalvar,
}: {
  Icone: LucideIcon;
  title: string;
  editando: boolean;
  carregando: boolean;
  onEditar: () => void;
  onCancelar: () => void;
  onSalvar: () => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.cardCabecalho}>
      <Icone size={18} color={cores.textoSecundario} />
      <Text style={styles.cardTitulo}>{title}</Text>
      {editando ? (
        <View style={styles.acoesEdicao}>
          <TouchableOpacity onPress={onCancelar} disabled={carregando} style={styles.botaoTexto}>
            <Text style={styles.botaoTextoCancelar}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onSalvar} disabled={carregando} style={styles.botaoSalvar}>
            {carregando ? (
              <ActivityIndicator size="small" color={cores.sobrePrimaria} />
            ) : (
              <Text style={styles.botaoSalvarTexto}>Salvar</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity onPress={onEditar} style={styles.botaoEditar} accessibilityLabel={`Editar ${title}`}>
          <Pencil size={14} color={cores.link} />
          <Text style={styles.botaoEditarTexto}>Editar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function Campo({
  label,
  value,
  editando,
  onChangeText,
  erro,
  placeholder,
  multiline,
  keyboardType,
  maxLength,
  autoCapitalize,
  ultimo,
}: {
  label: string;
  value: string;
  editando: boolean;
  onChangeText: (texto: string) => void;
  erro?: string;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: "default" | "phone-pad" | "number-pad";
  maxLength?: number;
  autoCapitalize?: "none" | "sentences" | "words";
  ultimo?: boolean;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <View style={[styles.campo, !ultimo && !editando && styles.campoDivisor]}>
      <Text style={styles.campoRotulo}>{label}</Text>
      {editando ? (
        <TextInput
          style={[
            styles.campoInput,
            multiline && { height: 72, textAlignVertical: "top", paddingTop: ESPACO.sm },
            erro ? styles.campoInputErro : null,
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={cores.textoTerciario}
          multiline={multiline}
          keyboardType={keyboardType || "default"}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
        />
      ) : (
        <Text style={[styles.campoValor, !value && styles.campoVazio]}>{value || "Não informado"}</Text>
      )}
      {editando && erro ? <Text style={styles.campoErro}>{erro}</Text> : null}
    </View>
  );
}

/** Linha de lista no padrão das configurações do Android/iOS */
function LinhaLista({
  Icone,
  titulo,
  descricao,
  valor,
  onPress,
  direita,
  perigo,
  primeira,
}: {
  Icone: LucideIcon;
  titulo: string;
  descricao?: string;
  valor?: string;
  onPress?: () => void;
  direita?: React.ReactNode;
  perigo?: boolean;
  primeira?: boolean;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const conteudo = (
    <>
      <Icone size={20} color={perigo ? cores.perigo : cores.textoSecundario} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.linhaTitulo, perigo && { color: cores.perigo }]}>{titulo}</Text>
        {descricao ? <Text style={styles.linhaDescricao}>{descricao}</Text> : null}
      </View>
      {valor ? <Text style={styles.linhaValor}>{valor}</Text> : null}
      {direita ?? (onPress && !perigo ? <ChevronRight size={18} color={cores.textoTerciario} /> : null)}
    </>
  );
  const estilo = [styles.linha, !primeira && styles.divisor];
  return onPress ? (
    <TouchableOpacity style={estilo} onPress={onPress} accessibilityRole="button">
      {conteudo}
    </TouchableOpacity>
  ) : (
    <View style={estilo}>{conteudo}</View>
  );
}

// ───────────────────────────── TELA ─────────────────────────────

export default function Perfil() {
  const { atualizarMunicipioAlertas } = useAlerta();
  const { cores, preferencia, definirPreferencia } = useTema();
  const styles = useEstilos(criarEstilos);

  const [carregando, setCarregando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [editandoBloco, setEditandoBloco] = useState<Bloco>(null);
  const [secaoAtiva, setSecaoAtiva] = useState<Secao>("dados");
  const [seletorMunicipioAberto, setSeletorMunicipioAberto] = useState(false);
  const [buscaMunicipio, setBuscaMunicipio] = useState("");

  const [perfil, setPerfil] = useState<DadosPerfil>(PERFIL_VAZIO);
  // Cópia do que está no banco: o Cancelar volta para ela e descarta o que foi digitado
  const [perfilSalvo, setPerfilSalvo] = useState<DadosPerfil>(PERFIL_VAZIO);
  const [erros, setErros] = useState<Erros>({});
  const [cidadaoId, setCidadaoId] = useState<string | null>(null);
  const [conta, setConta] = useState<ContaInfo>({ provedor: "email", emailConfirmado: false, criadoEm: null, ultimoAcesso: null });

  const [publicacoes, setPublicacoes] = useState<Publicacao[]>([]);
  const [carregandoPublicacoes, setCarregandoPublicacoes] = useState(false);

  const [senhaAberta, setSenhaAberta] = useState(false);
  const [senha, setSenha] = useState({ atual: "", nova: "", confirmar: "" });
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  // Atualiza a tela e a cópia salva juntas (dados que vieram do banco)
  const aplicarDadosDoBanco = (dados: Partial<DadosPerfil>) => {
    setPerfil((prev) => ({ ...prev, ...dados }));
    setPerfilSalvo((prev) => ({ ...prev, ...dados }));
  };

  // ───── CARREGAMENTO DO PERFIL ─────
  useEffect(() => {
    let ativo = true;

    async function carregarPerfil(authUser: any) {
      try {
        const nomeDoCadastro =
          authUser.user_metadata?.nome_completo ||
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          "Usuário";

        if (ativo) {
          aplicarDadosDoBanco({ email: authUser.email || "", nome_completo: nomeDoCadastro });
          setConta({
            provedor: authUser.app_metadata?.provider || "email",
            emailConfirmado: Boolean(authUser.email_confirmed_at),
            criadoEm: authUser.created_at ?? null,
            ultimoAcesso: authUser.last_sign_in_at ?? null,
          });
        }

        const { data, error } = await supabase
          .from("cidadao")
          .select("*")
          .eq("auth_id", authUser.id)
          .maybeSingle();

        if (error) {
          console.error("Erro ao buscar perfil:", error);
          return;
        }

        if (data && ativo) {
          setCidadaoId(data.id ?? null);
          aplicarDadosDoBanco({
            nome_completo: data.nome_completo || nomeDoCadastro,
            telefone: formatarTelefone(data.telefone || ""),
            data_nascimento: dataIsoParaBr(data.data_nascimento),
            cidade: data.cidade || "",
            municipio_alertas: data.municipio_alertas || "",
            bairro: data.bairro || "",
            cep: formatarCep(data.cep || ""),
            pcd: data.pcd ?? false,
            avatar_url: data.avatar_url || "",
            tipo_deficiencia: data.tipo_deficiencia || "Nenhuma",
            tipo_sanguineo: data.tipo_sanguineo || "",
            alergias: data.alergias || "",
            condicoes_medicas: data.condicoes_medicas || "",
            medicamentos_uso: data.medicamentos_uso || "",
            contato_emergencia_nome: data.contato_emergencia_nome || "",
            contato_emergencia_telefone: formatarTelefone(data.contato_emergencia_telefone || ""),
            contato_emergencia_parentesco: data.contato_emergencia_parentesco || "",
            notif_chuva_forte: data.notif_chuva_forte ?? true,
            notif_deslizamento: data.notif_deslizamento ?? true,
            notif_email: data.notif_email ?? true,
            notif_push: data.notif_push ?? true,
          });
        }
      } catch (err) {
        console.error("Erro ao carregar dados do perfil:", err);
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) carregarPerfil(session.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) setTimeout(() => void carregarPerfil(session.user), 0);
    });

    return () => {
      ativo = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  // ───── MINHAS PUBLICAÇÕES (recarrega ao abrir a seção e ao voltar para a aba) ─────
  const carregarPublicacoes = useCallback(async () => {
    if (!cidadaoId) return;
    setCarregandoPublicacoes(true);
    const { data, error } = await supabase
      .from("ocorrencias")
      .select("id, tipo, status, endereco, bairro, cidade, criado_em, imagem_url")
      .eq("autor_id", cidadaoId)
      .order("criado_em", { ascending: false });
    setCarregandoPublicacoes(false);
    if (error) {
      console.error("Erro ao carregar publicações:", error);
      return;
    }
    setPublicacoes(
      (data ?? []).map((o) => ({
        id: o.id,
        tipo: o.tipo,
        status: o.status,
        endereco: [o.endereco, o.bairro, o.cidade].filter(Boolean).join(", "),
        criadoEm: o.criado_em,
        imagemUrl: o.imagem_url,
      })),
    );
  }, [cidadaoId]);

  useFocusEffect(
    useCallback(() => {
      if (secaoAtiva === "publicacoes") void carregarPublicacoes();
    }, [secaoAtiva, carregarPublicacoes]),
  );

  const apagarPublicacao = (pub: Publicacao) => {
    Alert.alert("Apagar publicação", `Apagar "${pub.tipo}"? Os comentários também serão removidos.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Apagar",
        style: "destructive",
        onPress: async () => {
          await supabase.from("comentarios").delete().eq("ocorrencia_id", pub.id);
          const { error } = await supabase.from("ocorrencias").delete().eq("id", pub.id);
          if (error) {
            Alert.alert("Publicações", "Não foi possível apagar: " + error.message);
            return;
          }
          setPublicacoes((prev) => prev.filter((p) => p.id !== pub.id));
        },
      },
    ]);
  };

  // ───── EDIÇÃO ─────
  const handleChange = (name: keyof DadosPerfil, value: string) => {
    const mascara = MASCARAS[name];
    setPerfil((prev) => ({ ...prev, [name]: mascara ? mascara(value) : value }));
    // Some o aviso do campo assim que ele é corrigido
    if (erros[name]) setErros((prev) => ({ ...prev, [name]: undefined }));
  };

  // CEP completo: preenche cidade e bairro pelo ViaCEP, igual ao site
  const handleCep = async (texto: string) => {
    handleChange("cep", texto);
    const numeros = texto.replace(/\D/g, "");
    if (numeros.length !== 8) return;
    try {
      const resposta = await fetch(`https://viacep.com.br/ws/${numeros}/json/`);
      const dados = await resposta.json();
      if (dados.erro) {
        setErros((prev) => ({ ...prev, cep: "CEP não encontrado. Confira os números." }));
        return;
      }
      setPerfil((prev) => ({
        ...prev,
        cidade: dados.localidade || prev.cidade,
        bairro: dados.bairro || prev.bairro,
      }));
    } catch {
      // Sem conexão com o ViaCEP: o cidadão preenche cidade e bairro à mão
    }
  };

  // Liga a edição de um card; se outro estava aberto, descarta o que não foi salvo nele
  const editarBloco = (bloco: Bloco) => {
    setPerfil(perfilSalvo);
    setErros({});
    setEditandoBloco(bloco);
  };

  const cancelarEdicao = () => {
    setPerfil(perfilSalvo);
    setErros({});
    setEditandoBloco(null);
  };

  // ───── FOTO DE PERFIL (galeria + upload pro Supabase Storage) ─────
  const handleTrocarFoto = async () => {
    try {
      const resultado = await launchImageLibrary({
        mediaType: "photo",
        selectionLimit: 1,
        quality: 0.7,
        includeBase64: true,
      });

      if (resultado.didCancel) return;
      if (resultado.errorCode) throw new Error(resultado.errorMessage || "Não foi possível abrir a galeria.");
      if (!resultado.assets?.[0]) return;

      const asset = resultado.assets[0];
      setEnviandoFoto(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      if (!asset.base64) throw new Error("A imagem selecionada não pôde ser lida.");

      const fileExt = asset.fileName?.split(".").pop()?.toLowerCase() || "jpg";
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, decode(asset.base64), { contentType: asset.type || `image/${fileExt}`, upsert: true });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(fileName);

      const { error: upsertError } = await supabase
        .from("cidadao")
        .upsert(
          { auth_id: user.id, email: user.email, avatar_url: publicUrl, nome_completo: perfil.nome_completo || "Usuário" },
          { onConflict: "auth_id" },
        );
      if (upsertError) throw upsertError;

      setPerfil((prev) => ({ ...prev, avatar_url: publicUrl }));
      setPerfilSalvo((prev) => ({ ...prev, avatar_url: publicUrl }));
    } catch (error: any) {
      console.error("Erro ao salvar a foto:", error);
      Alert.alert("Foto de perfil", "Não foi possível enviar a imagem: " + error.message);
    } finally {
      setEnviandoFoto(false);
    }
  };

  // ───── SALVAR NO BANCO ─────
  const salvarDados = async (bloco: Bloco) => {
    const errosDoBloco = validarBloco(bloco, perfil);
    if (Object.keys(errosDoBloco).length > 0) {
      setErros(errosDoBloco);
      Alert.alert("Confira os campos", Object.values(errosDoBloco).join("\n"));
      return;
    }

    setCarregando(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("cidadao").upsert(
        {
          auth_id: user.id,
          email: user.email,
          nome_completo: perfil.nome_completo.trim() || null,
          telefone: perfil.telefone || null,
          data_nascimento: perfil.data_nascimento ? dataBrParaIso(perfil.data_nascimento) : null,
          cidade: perfil.cidade || null,
          municipio_alertas: perfil.municipio_alertas || null,
          bairro: perfil.bairro || null,
          cep: perfil.cep || null,
          pcd: perfil.pcd,
          tipo_deficiencia: perfil.pcd ? perfil.tipo_deficiencia || "Nenhuma" : "Nenhuma",
          tipo_sanguineo: perfil.tipo_sanguineo || null,
          alergias: perfil.alergias || null,
          condicoes_medicas: perfil.condicoes_medicas || null,
          medicamentos_uso: perfil.medicamentos_uso || null,
          contato_emergencia_nome: perfil.contato_emergencia_nome || null,
          contato_emergencia_telefone: perfil.contato_emergencia_telefone || null,
          contato_emergencia_parentesco: perfil.contato_emergencia_parentesco || null,
        },
        { onConflict: "auth_id" },
      );
      if (error) throw error;

      if (bloco === "alertas" && perfil.municipio_alertas) {
        const pushAtualizado = await atualizarMunicipioAlertas(perfil.municipio_alertas, user.id);
        if (!pushAtualizado) {
          Alert.alert(
            "Preferência salva",
            "A cidade foi salva no perfil, mas não foi possível registrar este aparelho para as notificações. Verifique a conexão e abra o app novamente.",
          );
        }
      }

      setPerfilSalvo(perfil);
      setErros({});
      setEditandoBloco(null);
    } catch (err: any) {
      console.error("Erro ao salvar dados no Supabase:", err);
      Alert.alert("Perfil", "Não foi possível salvar: " + err.message);
    } finally {
      setCarregando(false);
    }
  };

  // Interruptores de notificação: salvam na hora, como no site
  const alternarNotificacao = async (campo: CampoNotificacao) => {
    const novoValor = !perfil[campo];
    setPerfil((prev) => ({ ...prev, [campo]: novoValor }));
    setPerfilSalvo((prev) => ({ ...prev, [campo]: novoValor }));
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { error } = await supabase
        .from("cidadao")
        .upsert(
          { auth_id: user.id, email: user.email, nome_completo: perfil.nome_completo || "Usuário", [campo]: novoValor },
          { onConflict: "auth_id" },
        );
      if (error) throw error;
    } catch (err: any) {
      console.error("Erro ao salvar notificação:", err);
      setPerfil((prev) => ({ ...prev, [campo]: !novoValor }));
      setPerfilSalvo((prev) => ({ ...prev, [campo]: !novoValor }));
      Alert.alert("Notificações", "Não foi possível salvar a preferência: " + err.message);
    }
  };

  // ───── CONTA ─────
  const salvarNovaSenha = async () => {
    if (!senha.atual) return Alert.alert("Alterar senha", "Digite sua senha atual.");
    if (senha.nova.length < 8) return Alert.alert("Alterar senha", "A nova senha precisa ter pelo menos 8 caracteres.");
    if (senha.nova !== senha.confirmar) return Alert.alert("Alterar senha", "A confirmação não é igual à nova senha.");

    setSalvandoSenha(true);
    try {
      // Confere a senha atual antes de trocar (mesmo fluxo do site)
      const { error: erroLogin } = await supabase.auth.signInWithPassword({ email: perfil.email, password: senha.atual });
      if (erroLogin) {
        Alert.alert("Alterar senha", "A senha atual está incorreta.");
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: senha.nova });
      if (error) throw error;
      setSenha({ atual: "", nova: "", confirmar: "" });
      setSenhaAberta(false);
      Alert.alert("Alterar senha", "Senha alterada com sucesso.");
    } catch (err: any) {
      Alert.alert("Alterar senha", "Não foi possível alterar a senha: " + err.message);
    } finally {
      setSalvandoSenha(false);
    }
  };

  const enviarLinkRedefinicao = async () => {
    if (!perfil.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(perfil.email);
    Alert.alert(
      "Redefinir senha",
      error ? "Não foi possível enviar o e-mail: " + error.message : `Enviamos um link para ${perfil.email}.`,
    );
  };

  const confirmarSaida = () => {
    Alert.alert("Sair da conta", "Você deixará de receber alertas personalizados neste aparelho até entrar de novo.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Sair",
        style: "destructive",
        onPress: async () => {
          setSaindo(true);
          // O App.tsx volta para o Login no evento SIGNED_OUT
          const { error } = await supabase.auth.signOut();
          setSaindo(false);
          if (error) Alert.alert("Sair da conta", "Não foi possível sair: " + error.message);
        },
      },
    ]);
  };

  const abrirLink = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert("Abrir link", "Não foi possível abrir o link neste aparelho."));

  // ───── COMPLETUDE DO PERFIL (mesmos itens do site) ─────
  const itensCompletude: { label: string; ok: boolean; secao: Secao; bloco: Bloco }[] = [
    { label: "Foto de perfil", ok: Boolean(perfilSalvo.avatar_url), secao: "dados", bloco: null },
    { label: "Telefone", ok: Boolean(perfilSalvo.telefone), secao: "dados", bloco: "pessoais" },
    { label: "Data de nascimento", ok: Boolean(perfilSalvo.data_nascimento), secao: "dados", bloco: "pessoais" },
    { label: "Cidade e bairro", ok: Boolean(perfilSalvo.cidade && perfilSalvo.bairro), secao: "dados", bloco: "endereco" },
    { label: "CEP", ok: Boolean(perfilSalvo.cep), secao: "dados", bloco: "endereco" },
    { label: "Tipo sanguíneo", ok: Boolean(perfilSalvo.tipo_sanguineo), secao: "emergencia", bloco: "medico" },
    {
      label: "Contato de emergência",
      ok: Boolean(perfilSalvo.contato_emergencia_nome && perfilSalvo.contato_emergencia_telefone),
      secao: "emergencia",
      bloco: "contatoEmergencia",
    },
  ];
  const itensFaltando = itensCompletude.filter((i) => !i.ok);
  const percentual = Math.round(((itensCompletude.length - itensFaltando.length) / itensCompletude.length) * 100);
  const corProgresso = percentual === 100 ? cores.sucesso : percentual >= 50 ? cores.primaria : cores.aviso;

  const irParaItem = (item: (typeof itensCompletude)[number]) => {
    setSecaoAtiva(item.secao);
    if (item.bloco) editarBloco(item.bloco);
    else void handleTrocarFoto();
  };

  const controlesDoBloco = (bloco: Bloco) => ({
    editando: editandoBloco === bloco,
    carregando,
    onEditar: () => editarBloco(bloco),
    onCancelar: cancelarEdicao,
    onSalvar: () => salvarDados(bloco),
  });

  const SECOES: { id: Secao; label: string }[] = [
    { id: "dados", label: "Meus dados" },
    { id: "emergencia", label: "Emergência" },
    { id: "publicacoes", label: "Publicações" },
    { id: "notificacoes", label: "Notificações" },
    { id: "configuracoes", label: "Configurações" },
  ];

  const OPCOES_TEMA: { id: PreferenciaTema; label: string; Icone: LucideIcon }[] = [
    { id: "claro", label: "Claro", Icone: Sun },
    { id: "escuro", label: "Escuro", Icone: Moon },
    { id: "sistema", label: "Sistema", Icone: Monitor },
  ];

  const entraComSenha = conta.provedor === "email";

  return (
    <View style={styles.container}>
      <Cabecalho />
      <ScrollView contentContainerStyle={styles.rolagem} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* IDENTIDADE */}
        <View style={styles.identidade}>
          <TouchableOpacity onPress={handleTrocarFoto} disabled={enviandoFoto} accessibilityLabel="Trocar foto de perfil">
            <View style={styles.avatar}>
              {perfil.avatar_url ? (
                <Image source={{ uri: perfil.avatar_url }} style={styles.avatarImagem} />
              ) : (
                <Text style={styles.avatarInicial}>{perfil.nome_completo ? perfil.nome_completo.charAt(0).toUpperCase() : "P"}</Text>
              )}
            </View>
            <View style={styles.avatarBotao}>
              {enviandoFoto ? <ActivityIndicator size="small" color={cores.link} /> : <Camera size={13} color={cores.link} />}
            </View>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.nome} numberOfLines={1}>
              {perfil.nome_completo || "Usuário"}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {perfil.email}
            </Text>
            <View style={styles.localLinha}>
              <MapPin size={13} color={cores.textoTerciario} />
              <Text style={styles.localTexto}>{perfil.municipio_alertas || perfil.cidade || "Cidade não definida"}</Text>
            </View>
          </View>
        </View>

        {/* PROGRESSO DO PERFIL */}
        {percentual < 100 && (
          <View style={styles.card}>
            <View style={styles.progressoTopo}>
              <Text style={styles.progressoTitulo}>Perfil {percentual}% completo</Text>
              <Text style={styles.progressoContagem}>
                {itensFaltando.length} {itensFaltando.length === 1 ? "item" : "itens"}
              </Text>
            </View>
            <View style={styles.barra}>
              <View style={[styles.barraPreenchida, { width: `${percentual}%`, backgroundColor: corProgresso }]} />
            </View>
            <Text style={styles.progressoTexto}>
              Dados completos ajudam a Defesa Civil a te encontrar e atender mais rápido numa emergência.
            </Text>
            <View style={styles.pendencias}>
              {itensFaltando.map((item) => (
                <TouchableOpacity key={item.label} style={styles.pendencia} onPress={() => irParaItem(item)}>
                  <Text style={styles.pendenciaTexto}>{item.label}</Text>
                  <ChevronRight size={14} color={cores.link} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* ABAS */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.abas} contentContainerStyle={styles.abasConteudo}>
          {SECOES.map((secao) => {
            const ativa = secaoAtiva === secao.id;
            return (
              <TouchableOpacity
                key={secao.id}
                style={[styles.aba, ativa && styles.abaAtiva]}
                onPress={() => {
                  if (editandoBloco) cancelarEdicao();
                  setSecaoAtiva(secao.id);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: ativa }}
              >
                <Text style={[styles.abaTexto, ativa && styles.abaTextoAtivo]}>{secao.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ───── MEUS DADOS ───── */}
        {secaoAtiva === "dados" && (
          <>
            <View style={styles.card}>
              <CardHeader Icone={User} title="Informações pessoais" {...controlesDoBloco("pessoais")} />
              <Campo
                label="Nome completo"
                value={perfil.nome_completo}
                editando={editandoBloco === "pessoais"}
                onChangeText={(t) => handleChange("nome_completo", t)}
                erro={erros.nome_completo}
                autoCapitalize="words"
                maxLength={120}
              />
              <Campo
                label="Telefone"
                value={perfil.telefone}
                editando={editandoBloco === "pessoais"}
                onChangeText={(t) => handleChange("telefone", t)}
                erro={erros.telefone}
                placeholder="(12) 99999-9999"
                keyboardType="phone-pad"
                maxLength={15}
              />
              <Campo
                label="Data de nascimento"
                value={perfil.data_nascimento}
                editando={editandoBloco === "pessoais"}
                onChangeText={(t) => handleChange("data_nascimento", t)}
                erro={erros.data_nascimento}
                placeholder="DD/MM/AAAA"
                keyboardType="number-pad"
                maxLength={10}
              />
              <View style={styles.campo}>
                <Text style={styles.campoRotulo}>E-mail</Text>
                <Text style={styles.campoValor}>{perfil.email}</Text>
                <Text style={styles.campoAjuda}>O e-mail da conta não pode ser alterado.</Text>
              </View>
            </View>

            <View style={styles.card}>
              <CardHeader Icone={MapPin} title="Endereço" {...controlesDoBloco("endereco")} />
              <Campo
                label="CEP"
                value={perfil.cep}
                editando={editandoBloco === "endereco"}
                onChangeText={handleCep}
                erro={erros.cep}
                placeholder="12345-678"
                keyboardType="number-pad"
                maxLength={9}
              />
              <Campo
                label="Cidade"
                value={perfil.cidade}
                editando={editandoBloco === "endereco"}
                onChangeText={(t) => handleChange("cidade", t)}
                autoCapitalize="words"
                maxLength={80}
              />
              <Campo
                label="Bairro"
                value={perfil.bairro}
                editando={editandoBloco === "endereco"}
                onChangeText={(t) => handleChange("bairro", t)}
                autoCapitalize="words"
                maxLength={80}
                ultimo
              />
            </View>

            <View style={styles.card}>
              <CardHeader Icone={Accessibility} title="Acessibilidade" {...controlesDoBloco("acessibilidade")} />
              {editandoBloco === "acessibilidade" ? (
                <>
                  <View style={styles.interruptorLinha}>
                    <Text style={[styles.linhaTitulo, { flex: 1 }]}>Sou pessoa com deficiência</Text>
                    <Switch
                      value={perfil.pcd}
                      onValueChange={(valor) =>
                        setPerfil((prev) => ({ ...prev, pcd: valor, tipo_deficiencia: valor ? "" : "Nenhuma" }))
                      }
                      trackColor={{ false: cores.bordaForte, true: cores.primaria }}
                      thumbColor="#ffffff"
                    />
                  </View>
                  {perfil.pcd && (
                    <Campo
                      label="Qual deficiência?"
                      value={perfil.tipo_deficiencia}
                      editando
                      onChangeText={(t) => handleChange("tipo_deficiencia", t)}
                      erro={erros.tipo_deficiencia}
                      placeholder="Ex.: mobilidade reduzida, deficiência visual"
                      maxLength={120}
                    />
                  )}
                  <Text style={styles.campoAjuda}>Ajuda as equipes de resgate a priorizar o atendimento.</Text>
                </>
              ) : (
                <Campo
                  label="Condição PCD"
                  value={perfil.pcd ? perfil.tipo_deficiencia || "Sim" : "Não"}
                  editando={false}
                  onChangeText={() => {}}
                  ultimo
                />
              )}
            </View>
          </>
        )}

        {/* ───── EMERGÊNCIA ───── */}
        {secaoAtiva === "emergencia" && (
          <>
            <View style={styles.nota}>
              <Shield size={16} color={cores.textoSecundario} />
              <Text style={styles.notaTexto}>
                Só você vê estes dados. Eles ficam no seu perfil para uso em resgates durante uma emergência.
              </Text>
            </View>

            <View style={styles.card}>
              <CardHeader Icone={HeartPulse} title="Informações médicas" {...controlesDoBloco("medico")} />
              <View style={[styles.campo, editandoBloco !== "medico" && styles.campoDivisor]}>
                <Text style={styles.campoRotulo}>Tipo sanguíneo</Text>
                {editandoBloco === "medico" ? (
                  <View style={styles.tiposSanguineos}>
                    {TIPOS_SANGUINEOS.map((tipo) => {
                      const ativo = perfil.tipo_sanguineo === tipo;
                      return (
                        <TouchableOpacity
                          key={tipo}
                          style={[styles.tipoSanguineo, ativo && styles.tipoSanguineoAtivo]}
                          onPress={() => handleChange("tipo_sanguineo", ativo ? "" : tipo)}
                          accessibilityState={{ selected: ativo }}
                        >
                          <Text style={[styles.tipoSanguineoTexto, ativo && styles.tipoSanguineoTextoAtivo]}>{tipo}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={[styles.campoValor, !perfil.tipo_sanguineo && styles.campoVazio]}>
                    {perfil.tipo_sanguineo || "Não informado"}
                  </Text>
                )}
              </View>
              <Campo
                label="Alergias"
                value={perfil.alergias}
                editando={editandoBloco === "medico"}
                onChangeText={(t) => handleChange("alergias", t)}
                placeholder="Ex.: dipirona, látex"
                multiline
                maxLength={500}
              />
              <Campo
                label="Condições médicas"
                value={perfil.condicoes_medicas}
                editando={editandoBloco === "medico"}
                onChangeText={(t) => handleChange("condicoes_medicas", t)}
                placeholder="Ex.: diabetes, hipertensão"
                multiline
                maxLength={500}
              />
              <Campo
                label="Medicamentos de uso contínuo"
                value={perfil.medicamentos_uso}
                editando={editandoBloco === "medico"}
                onChangeText={(t) => handleChange("medicamentos_uso", t)}
                placeholder="Ex.: losartana 50 mg"
                multiline
                maxLength={500}
                ultimo
              />
            </View>

            <View style={styles.card}>
              <CardHeader Icone={Phone} title="Contato de emergência" {...controlesDoBloco("contatoEmergencia")} />
              <Campo
                label="Nome"
                value={perfil.contato_emergencia_nome}
                editando={editandoBloco === "contatoEmergencia"}
                onChangeText={(t) => handleChange("contato_emergencia_nome", t)}
                erro={erros.contato_emergencia_nome}
                autoCapitalize="words"
                maxLength={120}
              />
              <Campo
                label="Telefone"
                value={perfil.contato_emergencia_telefone}
                editando={editandoBloco === "contatoEmergencia"}
                onChangeText={(t) => handleChange("contato_emergencia_telefone", t)}
                erro={erros.contato_emergencia_telefone}
                placeholder="(12) 99999-9999"
                keyboardType="phone-pad"
                maxLength={15}
              />
              <Campo
                label="Parentesco ou relação"
                value={perfil.contato_emergencia_parentesco}
                editando={editandoBloco === "contatoEmergencia"}
                onChangeText={(t) => handleChange("contato_emergencia_parentesco", t)}
                placeholder="Ex.: mãe, cônjuge"
                maxLength={60}
                ultimo
              />
            </View>
          </>
        )}

        {/* ───── PUBLICAÇÕES ───── */}
        {secaoAtiva === "publicacoes" && (
          <View style={[styles.card, styles.cardLista]}>
            {carregandoPublicacoes ? (
              <ActivityIndicator color={cores.primaria} style={{ padding: ESPACO.xl }} />
            ) : publicacoes.length === 0 ? (
              <View style={styles.vazio}>
                <IconeImagem size={26} color={cores.textoTerciario} />
                <Text style={styles.vazioTitulo}>Nenhuma publicação ainda</Text>
                <Text style={styles.vazioTexto}>As ocorrências que você relatar no Feed aparecem aqui.</Text>
              </View>
            ) : (
              publicacoes.map((pub, indice) => {
                const estilo = cores.status[pub.status] ?? cores.status.Aguardando;
                const IconeStatus = ICONE_STATUS[pub.status] ?? ICONE_STATUS.Aguardando;
                return (
                  <View key={pub.id} style={[styles.publicacao, indice > 0 && styles.divisor]}>
                    {pub.imagemUrl ? (
                      <Image source={{ uri: pub.imagemUrl }} style={styles.publicacaoImagem} />
                    ) : (
                      <View style={[styles.publicacaoImagem, styles.publicacaoSemImagem]}>
                        <FileText size={18} color={cores.textoTerciario} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.linhaTitulo} numberOfLines={1}>
                        {pub.tipo}
                      </Text>
                      <Text style={styles.linhaDescricao} numberOfLines={1}>
                        {pub.endereco || "Sem endereço"} · {formatarData(pub.criadoEm, { day: "2-digit", month: "short" })}
                      </Text>
                      <View style={[styles.status, { backgroundColor: estilo.bg }]}>
                        <IconeStatus size={11} color={estilo.texto} />
                        <Text style={[styles.statusTexto, { color: estilo.texto }]}>{pub.status}</Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => apagarPublicacao(pub)} style={styles.botaoIcone} accessibilityLabel="Apagar publicação">
                      <Trash2 size={18} color={cores.textoTerciario} />
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ───── NOTIFICAÇÕES ───── */}
        {secaoAtiva === "notificacoes" && (
          <>
            <Text style={styles.grupo}>MUNICÍPIO DOS ALERTAS</Text>
            <View style={[styles.card, styles.cardLista]}>
              <LinhaLista
                Icone={MapPin}
                titulo={perfil.municipio_alertas || "Escolher cidade"}
                descricao="Alertas meteorológicos e da Defesa Civil desta cidade"
                onPress={() => setSeletorMunicipioAberto(true)}
                primeira
              />
            </View>
            {perfil.municipio_alertas !== perfilSalvo.municipio_alertas && (
              <TouchableOpacity style={styles.botaoPrimario} onPress={() => salvarDados("alertas")} disabled={carregando}>
                {carregando ? (
                  <ActivityIndicator color={cores.sobrePrimaria} />
                ) : (
                  <Text style={styles.botaoPrimarioTexto}>Salvar cidade</Text>
                )}
              </TouchableOpacity>
            )}

            <Text style={styles.grupo}>TIPOS DE ALERTA</Text>
            <View style={[styles.card, styles.cardLista]}>
              {(
                [
                  { campo: "notif_chuva_forte", Icone: CloudRain, titulo: "Chuva forte", descricao: "Tempestades e acumulados de chuva" },
                  { campo: "notif_deslizamento", Icone: Mountain, titulo: "Risco de deslizamento", descricao: "Áreas de encosta e alagamento iminente" },
                ] as const
              ).map(({ campo, Icone, titulo, descricao }, indice) => (
                <LinhaLista
                  key={campo}
                  Icone={Icone}
                  titulo={titulo}
                  descricao={descricao}
                  primeira={indice === 0}
                  direita={
                    <Switch
                      value={perfil[campo]}
                      onValueChange={() => alternarNotificacao(campo)}
                      trackColor={{ false: cores.bordaForte, true: cores.primaria }}
                      thumbColor="#ffffff"
                    />
                  }
                />
              ))}
            </View>

            <Text style={styles.grupo}>CANAIS</Text>
            <View style={[styles.card, styles.cardLista]}>
              {(
                [
                  { campo: "notif_push", Icone: BellRing, titulo: "Notificações no celular", descricao: "Avisos mesmo com o app fechado" },
                  { campo: "notif_email", Icone: Mail, titulo: "E-mail", descricao: "Resumos e avisos importantes" },
                ] as const
              ).map(({ campo, Icone, titulo, descricao }, indice) => (
                <LinhaLista
                  key={campo}
                  Icone={Icone}
                  titulo={titulo}
                  descricao={descricao}
                  primeira={indice === 0}
                  direita={
                    <Switch
                      value={perfil[campo]}
                      onValueChange={() => alternarNotificacao(campo)}
                      trackColor={{ false: cores.bordaForte, true: cores.primaria }}
                      thumbColor="#ffffff"
                    />
                  }
                />
              ))}
              {LINK_WHATSAPP !== "" && (
                <LinhaLista
                  Icone={MessageCircle}
                  titulo="WhatsApp"
                  descricao="Inscreva-se no chatbot de alertas"
                  onPress={() => abrirLink(LINK_WHATSAPP)}
                  direita={<ExternalLink size={16} color={cores.textoTerciario} />}
                />
              )}
            </View>
          </>
        )}

        {/* ───── CONFIGURAÇÕES ───── */}
        {secaoAtiva === "configuracoes" && (
          <>
            <Text style={styles.grupo}>APARÊNCIA</Text>
            <View style={styles.card}>
              <Text style={styles.linhaTitulo}>Tema</Text>
              <Text style={[styles.linhaDescricao, { marginBottom: ESPACO.md }]}>
                "Sistema" segue o modo escuro do seu celular.
              </Text>
              <View style={styles.segmentado}>
                {OPCOES_TEMA.map(({ id, label, Icone }) => {
                  const ativo = preferencia === id;
                  return (
                    <TouchableOpacity
                      key={id}
                      style={[styles.segmento, ativo && styles.segmentoAtivo]}
                      onPress={() => definirPreferencia(id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: ativo }}
                    >
                      <Icone size={16} color={ativo ? cores.link : cores.textoSecundario} />
                      <Text style={[styles.segmentoTexto, ativo && styles.segmentoTextoAtivo]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <Text style={styles.grupo}>CONTA E SEGURANÇA</Text>
            <View style={[styles.card, styles.cardLista]}>
              <LinhaLista Icone={KeyRound} titulo="Forma de login" valor={NOMES_PROVEDOR[conta.provedor] ?? conta.provedor} primeira />
              <LinhaLista
                Icone={Mail}
                titulo="E-mail"
                valor={conta.emailConfirmado ? "Verificado" : "Não verificado"}
              />
              <LinhaLista
                Icone={User}
                titulo="Membro desde"
                valor={formatarData(conta.criadoEm, { month: "long", year: "numeric" })}
              />
              {entraComSenha && (
                <>
                  <LinhaLista Icone={Shield} titulo="Alterar senha" onPress={() => setSenhaAberta(true)} />
                  <LinhaLista Icone={Mail} titulo="Esqueci minha senha" descricao="Enviar link de redefinição por e-mail" onPress={enviarLinkRedefinicao} />
                </>
              )}
            </View>

            <Text style={styles.grupo}>PERMISSÕES DO APARELHO</Text>
            <View style={[styles.card, styles.cardLista]}>
              <LinhaLista
                Icone={Bell}
                titulo="Notificações e localização"
                descricao="Gerencie nas configurações do Android"
                onPress={() => Linking.openSettings()}
                primeira
              />
            </View>

            <Text style={styles.grupo}>AJUDA E INFORMAÇÕES</Text>
            <View style={[styles.card, styles.cardLista]}>
              <LinhaLista
                Icone={FileText}
                titulo="Política de privacidade"
                onPress={() => abrirLink(`${SITE_PLUVITE}/privacidade`)}
                direita={<ExternalLink size={16} color={cores.textoTerciario} />}
                primeira
              />
              <LinhaLista
                Icone={FileText}
                titulo="Termos de uso"
                onPress={() => abrirLink(`${SITE_PLUVITE}/termos`)}
                direita={<ExternalLink size={16} color={cores.textoTerciario} />}
              />
              <LinhaLista Icone={Smartphone} titulo="Versão do app" valor="1.0" />
            </View>

            <View style={[styles.card, styles.cardLista]}>
              <LinhaLista
                Icone={LogOut}
                titulo={saindo ? "Saindo…" : "Sair da conta"}
                onPress={saindo ? undefined : confirmarSaida}
                perigo
                primeira
              />
            </View>
          </>
        )}
      </ScrollView>

      {/* SELETOR DE MUNICÍPIO */}
      <Modal
        visible={seletorMunicipioAberto}
        transparent
        animationType="slide"
        onRequestClose={() => setSeletorMunicipioAberto(false)}
      >
        <Pressable style={styles.veu} onPress={() => setSeletorMunicipioAberto(false)}>
          <Pressable style={styles.folha} onPress={() => {}}>
            <View style={styles.alca} />
            <Text style={styles.folhaTitulo}>Município dos alertas</Text>
            <TextInput
              style={styles.folhaBusca}
              placeholder="Buscar cidade"
              placeholderTextColor={cores.textoTerciario}
              value={buscaMunicipio}
              onChangeText={setBuscaMunicipio}
            />
            <FlatList
              data={MUNICIPIOS.filter((municipio) => normalizar(municipio).includes(normalizar(buscaMunicipio)))}
              keyExtractor={(municipio) => municipio}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => {
                const ativo = perfil.municipio_alertas === item;
                return (
                  <TouchableOpacity
                    style={[styles.opcao, ativo && { backgroundColor: cores.primariaSuave }]}
                    onPress={() => {
                      setPerfil((prev) => ({ ...prev, municipio_alertas: item }));
                      setBuscaMunicipio("");
                      setSeletorMunicipioAberto(false);
                    }}
                  >
                    <Text style={[styles.opcaoTexto, ativo && { color: cores.link, fontWeight: "600" }]}>{item}</Text>
                    {ativo && <Check size={18} color={cores.link} />}
                  </TouchableOpacity>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* ALTERAR SENHA */}
      <Modal visible={senhaAberta} transparent animationType="slide" onRequestClose={() => setSenhaAberta(false)}>
        <Pressable style={styles.veu} onPress={() => setSenhaAberta(false)}>
          <Pressable style={styles.folha} onPress={() => {}}>
            <View style={styles.alca} />
            <View style={styles.folhaCabecalho}>
              <Text style={styles.folhaTitulo}>Alterar senha</Text>
              <TouchableOpacity onPress={() => setSenhaAberta(false)} accessibilityLabel="Fechar">
                <X size={20} color={cores.textoSecundario} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.linhaDescricao, { marginBottom: ESPACO.md }]}>
              Use pelo menos 8 caracteres, misturando letras, números e símbolos.
            </Text>
            <CampoAutenticacao
              placeholder="Senha atual"
              senha
              value={senha.atual}
              onChangeText={(t) => setSenha((p) => ({ ...p, atual: t }))}
            />
            <CampoAutenticacao
              placeholder="Nova senha"
              senha
              value={senha.nova}
              onChangeText={(t) => setSenha((p) => ({ ...p, nova: t }))}
            />
            <CampoAutenticacao
              placeholder="Confirmar nova senha"
              senha
              value={senha.confirmar}
              onChangeText={(t) => setSenha((p) => ({ ...p, confirmar: t }))}
            />
            <TouchableOpacity style={styles.botaoPrimario} onPress={salvarNovaSenha} disabled={salvandoSenha}>
              {salvandoSenha ? (
                <ActivityIndicator color={cores.sobrePrimaria} />
              ) : (
                <Text style={styles.botaoPrimarioTexto}>Salvar nova senha</Text>
              )}
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },
    rolagem: { padding: ESPACO.lg, paddingBottom: ESPACO.xxl },

    identidade: { flexDirection: "row", alignItems: "center", gap: ESPACO.lg, marginBottom: ESPACO.lg },
    avatar: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: c.primariaSuave,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImagem: { width: "100%", height: "100%" },
    avatarInicial: { fontSize: 28, fontWeight: "600", color: c.link },
    avatarBotao: {
      position: "absolute",
      bottom: -2,
      right: -2,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.borda,
      alignItems: "center",
      justifyContent: "center",
    },
    nome: { ...TIPO.titulo, fontSize: 20, color: c.texto },
    email: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 1 },
    localLinha: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: ESPACO.xs },
    localTexto: { fontSize: 12, color: c.textoTerciario },

    card: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      padding: ESPACO.lg,
      marginBottom: ESPACO.lg,
    },
    cardLista: { paddingVertical: 0 },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.borda },

    progressoTopo: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
    progressoTitulo: { ...TIPO.secao, color: c.texto },
    progressoContagem: { fontSize: 12, color: c.textoTerciario },
    barra: { height: 6, borderRadius: 3, backgroundColor: c.superficieAlt, marginTop: ESPACO.sm, overflow: "hidden" },
    barraPreenchida: { height: "100%", borderRadius: 3 },
    progressoTexto: { ...TIPO.legenda, color: c.textoSecundario, marginTop: ESPACO.sm },
    pendencias: { flexDirection: "row", flexWrap: "wrap", gap: ESPACO.sm, marginTop: ESPACO.md },
    pendencia: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      height: 30,
      paddingLeft: ESPACO.md,
      paddingRight: ESPACO.sm,
      borderRadius: RAIO.pilula,
      backgroundColor: c.primariaSuave,
    },
    pendenciaTexto: { fontSize: 13, fontWeight: "500", color: c.link },

    abas: { marginBottom: ESPACO.lg, marginHorizontal: -ESPACO.lg, borderBottomWidth: 1, borderBottomColor: c.borda },
    abasConteudo: { paddingHorizontal: ESPACO.lg, gap: ESPACO.xl },
    aba: { paddingVertical: ESPACO.md, borderBottomWidth: 2, borderBottomColor: "transparent", marginBottom: -1 },
    abaAtiva: { borderBottomColor: c.link },
    abaTexto: { fontSize: 14, fontWeight: "500", color: c.textoSecundario },
    abaTextoAtivo: { color: c.link, fontWeight: "600" },

    cardCabecalho: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm, marginBottom: ESPACO.sm },
    cardTitulo: { ...TIPO.secao, color: c.texto, flex: 1 },
    botaoEditar: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: ESPACO.xs, paddingHorizontal: ESPACO.xs },
    botaoEditarTexto: { fontSize: 14, fontWeight: "500", color: c.link },
    acoesEdicao: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm },
    botaoTexto: { paddingHorizontal: ESPACO.sm, paddingVertical: ESPACO.xs },
    botaoTextoCancelar: { fontSize: 14, fontWeight: "500", color: c.textoSecundario },
    botaoSalvar: {
      height: 32,
      minWidth: 72,
      paddingHorizontal: ESPACO.md,
      borderRadius: RAIO.md,
      backgroundColor: c.primaria,
      alignItems: "center",
      justifyContent: "center",
    },
    botaoSalvarTexto: { color: c.sobrePrimaria, fontSize: 14, fontWeight: "600" },

    campo: { paddingVertical: ESPACO.md },
    campoDivisor: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.borda },
    campoRotulo: { ...TIPO.rotulo, color: c.textoSecundario, marginBottom: ESPACO.xs },
    campoValor: { fontSize: 15, color: c.texto },
    campoVazio: { color: c.textoTerciario },
    campoAjuda: { fontSize: 12, color: c.textoTerciario, marginTop: ESPACO.xs },
    campoInput: {
      height: 46,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.bordaForte,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md,
      fontSize: 15,
      color: c.texto,
    },
    campoInputErro: { borderColor: c.perigo },
    campoErro: { fontSize: 12, fontWeight: "500", color: c.perigo, marginTop: ESPACO.xs },

    interruptorLinha: { flexDirection: "row", alignItems: "center", paddingVertical: ESPACO.sm },
    tiposSanguineos: { flexDirection: "row", flexWrap: "wrap", gap: ESPACO.sm, marginTop: 2 },
    tipoSanguineo: {
      width: 52,
      height: 36,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
      alignItems: "center",
      justifyContent: "center",
    },
    tipoSanguineoAtivo: { backgroundColor: c.primariaSuave, borderColor: c.link },
    tipoSanguineoTexto: { fontSize: 14, fontWeight: "500", color: c.textoSecundario },
    tipoSanguineoTextoAtivo: { color: c.link, fontWeight: "600" },

    nota: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: ESPACO.sm,
      backgroundColor: c.superficieAlt,
      borderRadius: RAIO.md,
      padding: ESPACO.md,
      marginBottom: ESPACO.lg,
    },
    notaTexto: { flex: 1, ...TIPO.legenda, color: c.textoSecundario },

    grupo: { ...TIPO.grupo, color: c.textoTerciario, marginBottom: ESPACO.sm, marginLeft: ESPACO.xs },
    linha: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, minHeight: 56, paddingVertical: ESPACO.md },
    linhaTitulo: { fontSize: 15, color: c.texto },
    linhaDescricao: { ...TIPO.legenda, fontSize: 12, color: c.textoSecundario, marginTop: 1 },
    linhaValor: { fontSize: 14, color: c.textoSecundario },

    segmentado: { flexDirection: "row", backgroundColor: c.superficieAlt, borderRadius: RAIO.md, padding: 3 },
    segmento: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 38,
      borderRadius: RAIO.sm,
    },
    segmentoAtivo: { backgroundColor: c.superficie, borderWidth: 1, borderColor: c.borda },
    segmentoTexto: { fontSize: 14, fontWeight: "500", color: c.textoSecundario },
    segmentoTextoAtivo: { color: c.link, fontWeight: "600" },

    publicacao: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, paddingVertical: ESPACO.md },
    publicacaoImagem: { width: 52, height: 52, borderRadius: RAIO.md, backgroundColor: c.superficieAlt },
    publicacaoSemImagem: { alignItems: "center", justifyContent: "center" },
    status: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      alignSelf: "flex-start",
      height: 22,
      paddingHorizontal: ESPACO.sm,
      borderRadius: RAIO.sm,
      marginTop: ESPACO.xs,
    },
    statusTexto: { fontSize: 11, fontWeight: "600" },
    botaoIcone: { padding: ESPACO.sm },
    vazio: { alignItems: "center", gap: ESPACO.sm, paddingVertical: ESPACO.xxl },
    vazioTitulo: { ...TIPO.corpoForte, color: c.texto },
    vazioTexto: { ...TIPO.legenda, color: c.textoSecundario, textAlign: "center" },

    botaoPrimario: {
      height: 48,
      borderRadius: RAIO.md,
      backgroundColor: c.primaria,
      alignItems: "center",
      justifyContent: "center",
      marginTop: -ESPACO.sm,
      marginBottom: ESPACO.lg,
    },
    botaoPrimarioTexto: { color: c.sobrePrimaria, fontSize: 15, fontWeight: "600" },

    veu: { flex: 1, backgroundColor: c.veu, justifyContent: "flex-end" },
    folha: {
      backgroundColor: c.superficie,
      borderTopLeftRadius: RAIO.lg + 4,
      borderTopRightRadius: RAIO.lg + 4,
      padding: ESPACO.lg,
      paddingTop: ESPACO.sm,
      paddingBottom: ESPACO.xl,
      maxHeight: "80%",
    },
    alca: {
      alignSelf: "center",
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.bordaForte,
      marginBottom: ESPACO.md,
    },
    folhaCabecalho: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    folhaTitulo: { ...TIPO.titulo, color: c.texto, marginBottom: ESPACO.sm },
    folhaBusca: {
      height: 42,
      borderRadius: RAIO.md,
      backgroundColor: c.superficieAlt,
      paddingHorizontal: ESPACO.md,
      fontSize: 15,
      color: c.texto,
      marginBottom: ESPACO.sm,
    },
    opcao: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      minHeight: 48,
      paddingHorizontal: ESPACO.sm,
      borderRadius: RAIO.md,
    },
    opcaoTexto: { fontSize: 15, color: c.texto },
  });
