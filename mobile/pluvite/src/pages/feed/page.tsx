/**
 * FEED DE OCORRÊNCIAS — versão mobile do /Feed do site, ligada ao Supabase.
 *
 * Lista, filtra (cidade, categoria, busca), publica com foto e local (GPS opcional),
 * curte, comenta e compartilha. Atualiza sozinho via Supabase Realtime.
 * IMPORTANTE: autor_id / usuario_id referenciam cidadao.id (não auth.users.id).
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { launchCamera, launchImageLibrary, type Asset } from "react-native-image-picker";
import { decode } from "base64-arraybuffer";
import {
  Camera,
  CheckCircle,
  Eye,
  Filter,
  ImagePlus,
  LocateFixed,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  ThumbsUp,
  TrendingUp,
  Users,
  AlertTriangle,
  Wrench,
  X,
} from "lucide-react-native";

import { useNavigation } from "@react-navigation/native";

import Cabecalho from "../../components/Cabecalho";
import SeletorOpcoes, { paraOpcoes } from "../../components/SeletorOpcoes";
import {
  IDADE_MINIMA,
  MENSAGEM_IDADE_MINIMA,
  MUNICIPIOS,
  calcularIdade,
  normalizar,
  TIPOS_OCORRENCIA,
  type StatusOcorrencia,
  type TipoOcorrencia,
} from "../../lib/constantes";
import { formatarDistancia, type Coordenada } from "../../lib/geo";
import { obterPosicaoAtual } from "../../lib/localizacao";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, ICONE_STATUS, RAIO, TIPO, type Paleta } from "../../lib/tema";
import { supabase } from "../lib/supabase";

// LINHAS DO SUPABASE
interface OcorrenciaLinha {
  id: string;
  autor_id: string;
  tipo: TipoOcorrencia;
  cidade: string;
  bairro: string | null;
  endereco: string | null;
  descricao: string | null;
  imagem_url: string | null;
  status: StatusOcorrencia;
  criado_em: string;
  cidadao: { nome_completo: string | null; avatar_url: string | null } | null;
}

interface CurtidaLinha {
  ocorrencia_id: string;
  usuario_id: string;
}

interface ComentarioLinha {
  id: string;
  ocorrencia_id: string;
  texto: string;
  cidadao: { nome_completo: string | null } | null;
}

interface Comentario {
  id: string;
  autor: string;
  texto: string;
}

interface Ocorrencia {
  id: string;
  autorId: string;
  autor: string;
  autorAvatarUrl: string | null;
  iniciais: string;
  endereco: string;
  bairro: string;
  cidade: string;
  tipo: TipoOcorrencia;
  criadoEm: string;
  status: StatusOcorrencia;
  descricao: string;
  imagemUrl: string | null;
  curtido: boolean;
  curtidas: number;
  comentarios: Comentario[];
}

const CATEGORIAS = ["Todas", ...TIPOS_OCORRENCIA] as const;

const gerarIniciais = (nome: string) =>
  nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** "há 15 minutos", "há 2 horas"... a partir de criado_em */
const tempoRelativo = (dataIso: string) => {
  const minutos = Math.floor((Date.now() - new Date(dataIso).getTime()) / 60000);
  if (minutos < 1) return "Agora mesmo";
  if (minutos < 60) return `há ${minutos} ${minutos === 1 ? "minuto" : "minutos"}`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} ${horas === 1 ? "hora" : "horas"}`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
};

export default function Feed() {
  const navigation = useNavigation();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [carregandoFeed, setCarregandoFeed] = useState(true);
  const [atualizando, setAtualizando] = useState(false);

  // FILTROS
  const [busca, setBusca] = useState("");
  const [cidade, setCidade] = useState("");
  const [categoriaAtiva, setCategoriaAtiva] = useState<string>("Todas");

  // USUÁRIO LOGADO (id da tabela cidadao)
  const [usuarioId, setUsuarioId] = useState<string | null>(null);
  const [usuarioNome, setUsuarioNome] = useState("Você");

  // MODAIS
  const [publicacaoAberta, setPublicacaoAberta] = useState(false);
  const [comentariosDe, setComentariosDe] = useState<string | null>(null);

  // ───── USUÁRIO LOGADO ─────
  const carregarUsuario = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setUsuarioId(null);
      return null;
    }
    const { data: linha, error } = await supabase
      .from("cidadao")
      .select("id, nome_completo")
      .eq("auth_id", data.user.id)
      .maybeSingle();
    if (error) {
      console.error("Erro ao carregar o cidadão logado:", error);
      return null;
    }
    if (!linha) {
      console.warn(`Sem linha em "cidadao" para o auth_id ${data.user.id}.`);
      setUsuarioId(null);
      return null;
    }
    setUsuarioId(linha.id);
    setUsuarioNome(linha.nome_completo || "Você");
    return linha.id as string;
  }, []);

  // ───── CARREGAR FEED ─────
  const carregarFeed = useCallback(async () => {
    const idUsuario = await carregarUsuario();

    const [resOcorrencias, resCurtidas, resComentarios] = await Promise.all([
      supabase
        .from("ocorrencias")
        .select("*, cidadao:cidadao_publico!ocorrencias_autor_id_fkey(nome_completo, avatar_url)")
        .order("criado_em", { ascending: false }),
      supabase.from("curtidas").select("ocorrencia_id, usuario_id"),
      supabase
        .from("comentarios")
        .select("id, ocorrencia_id, texto, cidadao:cidadao_publico(nome_completo)")
        .order("criado_em", { ascending: true }),
    ]);

    if (resOcorrencias.error) {
      console.error("Erro ao carregar feed:", resOcorrencias.error);
      Alert.alert("Feed", "Não foi possível carregar as ocorrências. Verifique sua internet.");
      setCarregandoFeed(false);
      return;
    }
    if (resCurtidas.error) console.error("Erro ao carregar curtidas:", resCurtidas.error);
    if (resComentarios.error) console.error("Erro ao carregar comentários:", resComentarios.error);

    const curtidas = (resCurtidas.data ?? []) as CurtidaLinha[];
    const comentarios = (resComentarios.data ?? []) as unknown as ComentarioLinha[];

    const montadas = ((resOcorrencias.data ?? []) as unknown as OcorrenciaLinha[]).map((linha) => {
      const curtidasDela = curtidas.filter((c) => c.ocorrencia_id === linha.id);
      const nomeAutor = linha.cidadao?.nome_completo || "Cidadão";
      const avatar = linha.cidadao?.avatar_url;
      return {
        id: linha.id,
        autorId: linha.autor_id,
        autor: nomeAutor,
        autorAvatarUrl: avatar && avatar.startsWith("http") ? avatar : null,
        iniciais: gerarIniciais(nomeAutor),
        endereco: linha.endereco ?? "",
        bairro: linha.bairro ?? "",
        cidade: linha.cidade,
        tipo: linha.tipo,
        criadoEm: linha.criado_em,
        status: linha.status,
        descricao: linha.descricao ?? "",
        imagemUrl: linha.imagem_url,
        curtido: idUsuario ? curtidasDela.some((c) => c.usuario_id === idUsuario) : false,
        curtidas: curtidasDela.length,
        comentarios: comentarios
          .filter((c) => c.ocorrencia_id === linha.id)
          .map((c) => ({ id: c.id, autor: c.cidadao?.nome_completo || "Cidadão", texto: c.texto })),
      } satisfies Ocorrencia;
    });

    setOcorrencias(montadas);
    setCarregandoFeed(false);
  }, [carregarUsuario]);

  useEffect(() => {
    void carregarFeed();

    // TEMPO REAL: nova publicação ou mudança de status pela prefeitura
    const canal = supabase
      .channel("feed-mobile")
      .on("postgres_changes", { event: "*", schema: "public", table: "ocorrencias" }, () => {
        void carregarFeed();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [carregarFeed]);

  const handleAtualizar = async () => {
    setAtualizando(true);
    await carregarFeed();
    setAtualizando(false);
  };

  // ───── FILTROS ─────
  const filtradas = useMemo(() => {
    const termo = normalizar(busca);
    return ocorrencias.filter((oc) => {
      if (cidade && oc.cidade !== cidade) return false;
      if (categoriaAtiva !== "Todas" && oc.tipo !== categoriaAtiva) return false;
      if (termo) {
        const texto = normalizar(`${oc.bairro} ${oc.endereco} ${oc.cidade} ${oc.tipo} ${oc.descricao}`);
        if (!texto.includes(termo)) return false;
      }
      return true;
    });
  }, [ocorrencias, busca, cidade, categoriaAtiva]);

  const contagem = {
    aguardando: filtradas.filter((o) => o.status === "Aguardando").length,
    andamento: filtradas.filter((o) => o.status === "Em Andamento").length,
    visualizado: filtradas.filter((o) => o.status === "Visualizado").length,
  };

  const bairrosRanking = Object.entries(
    ocorrencias
      .filter((o) => (!cidade || o.cidade === cidade) && o.bairro)
      .reduce<Record<string, number>>((acc, o) => {
        acc[o.bairro] = (acc[o.bairro] || 0) + 1;
        return acc;
      }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const estatisticas = {
    total: ocorrencias.length,
    concluidas: ocorrencias.filter((o) => o.status === "Concluído").length,
    cidadaosAtivos: new Set(ocorrencias.map((o) => o.autorId)).size,
  };

  const exigirCadastro = (acao: string) => {
    if (usuarioId) return true;
    Alert.alert("Perfil incompleto", `Entre na sua conta e salve seu perfil antes de ${acao}.`);
    return false;
  };

  // Publicar e comentar: só maiores de 18 (o banco também barra — migration 20261127120000).
  // Lê a data na hora, porque ela pode ter acabado de ser salva no Perfil.
  const exigirMaioridade = async (acao: string) => {
    if (!exigirCadastro(acao)) return false;
    const { data, error } = await supabase
      .from("cidadao")
      .select("data_nascimento")
      .eq("id", usuarioId)
      .maybeSingle();
    if (error) {
      console.error("Erro ao conferir a idade:", error);
      Alert.alert("Feed", "Não foi possível conferir seu perfil. Tente novamente.");
      return false;
    }
    const idade = calcularIdade(data?.data_nascimento);
    if (idade === null) {
      Alert.alert(
        "Data de nascimento",
        `Para ${acao}, informe sua data de nascimento no perfil. O Pluvite é permitido apenas para maiores de ${IDADE_MINIMA} anos.`,
        [
          { text: "Agora não", style: "cancel" },
          { text: "Ir para o perfil", onPress: () => navigation.navigate("Perfil" as never) },
        ],
      );
      return false;
    }
    if (idade < IDADE_MINIMA) {
      Alert.alert("Feed", MENSAGEM_IDADE_MINIMA);
      return false;
    }
    return true;
  };

  // O banco recusou pela regra de idade (RLS → código 42501)
  const erroDeIdade = (erro: { code?: string } | null) => erro?.code === "42501";

  // ───── CURTIR ─────
  const handleCurtir = async (id: string) => {
    if (!exigirCadastro("curtir")) return;
    const ocorrencia = ocorrencias.find((oc) => oc.id === id);
    if (!ocorrencia) return;
    const vaiCurtir = !ocorrencia.curtido;

    // Atualização otimista
    setOcorrencias((prev) =>
      prev.map((oc) =>
        oc.id === id
          ? { ...oc, curtido: vaiCurtir, curtidas: oc.curtidas + (vaiCurtir ? 1 : -1) }
          : oc,
      ),
    );

    const { error } = vaiCurtir
      ? await supabase.from("curtidas").insert({ ocorrencia_id: id, usuario_id: usuarioId })
      : await supabase
          .from("curtidas")
          .delete()
          .eq("ocorrencia_id", id)
          .eq("usuario_id", usuarioId);
    if (error) {
      console.error("Erro ao curtir:", error);
      void carregarFeed();
    }
  };

  // ───── COMPARTILHAR ─────
  const handleCompartilhar = async (oc: Ocorrencia) => {
    try {
      await Share.share({
        message:
          `${oc.tipo} em ${oc.bairro ? `${oc.bairro}, ` : ""}${oc.cidade} — ${oc.endereco}\n` +
          `${oc.descricao ? `${oc.descricao}\n` : ""}Status: ${oc.status} — via Pluvite`,
      });
    } catch (erro) {
      console.error("Erro ao compartilhar:", erro);
    }
  };

  // ───── COMENTAR ─────
  const handleEnviarComentario = async (id: string, texto: string) => {
    const limpo = texto.trim();
    if (!limpo) return false;
    if (!(await exigirMaioridade("comentar"))) return false;

    setOcorrencias((prev) =>
      prev.map((oc) =>
        oc.id === id
          ? {
              ...oc,
              comentarios: [...oc.comentarios, { id: `temp-${Date.now()}`, autor: usuarioNome, texto: limpo }],
            }
          : oc,
      ),
    );

    const { error } = await supabase
      .from("comentarios")
      .insert({ ocorrencia_id: id, autor_id: usuarioId, texto: limpo });
    if (error) {
      console.error("Erro ao comentar:", error);
      Alert.alert("Comentários", erroDeIdade(error) ? MENSAGEM_IDADE_MINIMA : "Não foi possível enviar o comentário.");
      void carregarFeed();
      return false;
    }
    return true;
  };

  const ocorrenciaComentarios = ocorrencias.find((o) => o.id === comentariosDe) ?? null;

  // ───── CABEÇALHO DA LISTA ─────
  const abrirPublicacao = async () => {
    if (await exigirMaioridade("publicar uma ocorrência")) setPublicacaoAberta(true);
  };

  const cabecalhoLista = (
    <View>
      {/* TÍTULO + AÇÃO PRINCIPAL */}
      <View style={styles.tituloLinha}>
        <View style={{ flex: 1 }}>
          <Text style={styles.titulo}>Ocorrências</Text>
          <Text style={styles.subtitulo}>Problemas relatados pelos cidadãos do Vale.</Text>
        </View>
        <TouchableOpacity style={styles.botaoPublicar} onPress={abrirPublicacao} accessibilityRole="button">
          <Plus size={18} color={cores.sobrePrimaria} />
          <Text style={styles.botaoPublicarTexto}>Relatar</Text>
        </TouchableOpacity>
      </View>

      {/* RESUMO */}
      <View style={styles.resumo}>
        {[
          { rotulo: "Relatos", valor: estatisticas.total, cor: null },
          { rotulo: "Aguardando", valor: contagem.aguardando, cor: cores.status.Aguardando.texto },
          { rotulo: "Em andamento", valor: contagem.andamento, cor: cores.status["Em Andamento"].texto },
          { rotulo: "Resolvidos", valor: estatisticas.concluidas, cor: cores.status.Visualizado.texto },
        ].map(({ rotulo, valor, cor }, indice) => (
          <View key={rotulo} style={[styles.resumoItem, indice > 0 && styles.resumoDivisor]}>
            <View style={styles.resumoRotuloLinha}>
              {cor && <View style={[styles.ponto, { backgroundColor: cor }]} />}
              <Text style={styles.resumoValor}>{valor}</Text>
            </View>
            <Text style={styles.resumoRotulo} numberOfLines={2}>
              {rotulo}
            </Text>
          </View>
        ))}
      </View>

      {/* FILTROS */}
      <View style={styles.busca}>
        <Search size={18} color={cores.textoTerciario} />
        <TextInput
          style={styles.buscaInput}
          placeholder="Buscar por bairro, rua ou descrição"
          placeholderTextColor={cores.textoTerciario}
          value={busca}
          onChangeText={setBusca}
        />
        {busca !== "" && (
          <TouchableOpacity onPress={() => setBusca("")} accessibilityLabel="Limpar busca">
            <X size={16} color={cores.textoTerciario} />
          </TouchableOpacity>
        )}
      </View>
      <SeletorOpcoes
        titulo="Filtrar por cidade"
        opcoes={[{ valor: "", rotulo: "Todas as cidades" }, ...paraOpcoes(MUNICIPIOS)]}
        valor={cidade}
        aoSelecionar={setCidade}
        icone={<MapPin size={16} color={cores.textoTerciario} />}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={{ gap: ESPACO.sm }}
      >
        {CATEGORIAS.map((cat) => {
          const ativo = categoriaAtiva === cat;
          return (
            <TouchableOpacity
              key={cat}
              style={[styles.chip, ativo && styles.chipAtivo]}
              onPress={() => setCategoriaAtiva(cat)}
              accessibilityState={{ selected: ativo }}
            >
              <Text style={[styles.chipTexto, ativo && styles.chipTextoAtivo]}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* BAIRROS COM MAIS RELATOS */}
      {bairrosRanking.length > 0 && (
        <>
          <View style={styles.secaoLinha}>
            <TrendingUp size={16} color={cores.textoSecundario} />
            <Text style={styles.secaoTitulo}>Bairros com mais relatos</Text>
          </View>
          <View style={styles.cardLista}>
            {bairrosRanking.map(([bairro, total], indice) => (
              <View key={bairro} style={[styles.bairroLinha, indice > 0 && styles.divisor]}>
                <Text style={styles.bairroPosicao}>{indice + 1}</Text>
                <Text style={styles.bairroNome} numberOfLines={1}>
                  {bairro}
                </Text>
                <Text style={styles.bairroTotal}>
                  {total} {total === 1 ? "relato" : "relatos"}
                </Text>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={[styles.secaoTitulo, { marginBottom: ESPACO.sm }]}>
        {filtradas.length === ocorrencias.length
          ? "Mais recentes"
          : `${filtradas.length} de ${ocorrencias.length} ocorrências`}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Cabecalho />

      {carregandoFeed ? (
        <View style={styles.carregando}>
          <ActivityIndicator size="large" color={cores.primaria} />
          <Text style={styles.carregandoTexto}>Carregando ocorrências</Text>
        </View>
      ) : (
        <FlatList
          data={filtradas}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.lista}
          ListHeaderComponent={cabecalhoLista}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={handleAtualizar}
              colors={[cores.primaria]}
              progressBackgroundColor={cores.superficie}
            />
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.vazio}>
              <Users size={28} color={cores.textoTerciario} />
              <Text style={styles.vazioTitulo}>Nenhuma ocorrência encontrada</Text>
              <Text style={styles.vazioTexto}>Ajuste os filtros ou publique o primeiro relato.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <CartaoOcorrencia
              oc={item}
              aoCurtir={() => handleCurtir(item.id)}
              aoComentar={() => setComentariosDe(item.id)}
              aoCompartilhar={() => handleCompartilhar(item)}
            />
          )}
        />
      )}

      <ModalPublicacao
        aberto={publicacaoAberta}
        usuarioId={usuarioId}
        cidadeSugerida={cidade}
        aoFechar={() => setPublicacaoAberta(false)}
        aoPublicar={() => {
          setPublicacaoAberta(false);
          setBusca("");
          setCategoriaAtiva("Todas");
          setCidade("");
          void carregarFeed();
        }}
      />

      <ModalComentarios
        ocorrencia={ocorrenciaComentarios}
        aoFechar={() => setComentariosDe(null)}
        aoEnviar={handleEnviarComentario}
      />
    </View>
  );
}

// ───── CARTÃO DA OCORRÊNCIA ─────
function CartaoOcorrencia({
  oc,
  aoCurtir,
  aoComentar,
  aoCompartilhar,
}: {
  oc: Ocorrencia;
  aoCurtir: () => void;
  aoComentar: () => void;
  aoCompartilhar: () => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const estilo = cores.status[oc.status] ?? cores.status.Aguardando;
  const IconeStatus = ICONE_STATUS[oc.status] ?? ICONE_STATUS.Aguardando;

  return (
    <View style={styles.post}>
      {/* AUTOR */}
      <View style={styles.postCabecalho}>
        <View style={styles.avatar}>
          {oc.autorAvatarUrl ? (
            <Image source={{ uri: oc.autorAvatarUrl }} style={styles.avatarImagem} />
          ) : (
            <Text style={styles.avatarIniciais}>{oc.iniciais}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.postAutor}>{oc.autor}</Text>
          <View style={styles.enderecoLinha}>
            <MapPin size={11} color={cores.textoTerciario} />
            <Text style={styles.enderecoTexto} numberOfLines={1}>
              {[oc.endereco, oc.bairro, oc.cidade].filter(Boolean).join(" · ")}
            </Text>
          </View>
        </View>
      </View>

      {/* TIPO, TEMPO E STATUS */}
      <View style={styles.postMeta}>
        <Text style={styles.tipoTexto}>{oc.tipo}</Text>
        <Text style={styles.tempoTexto}>· {tempoRelativo(oc.criadoEm)}</Text>
        <View style={{ flexGrow: 1 }} />
        <View style={[styles.statusBadge, { backgroundColor: estilo.bg }]}>
          <IconeStatus size={11} color={estilo.texto} />
          <Text style={[styles.statusBadgeTexto, { color: estilo.texto }]}>{oc.status}</Text>
        </View>
      </View>

      {oc.descricao !== "" && <Text style={styles.descricao}>{oc.descricao}</Text>}

      {oc.imagemUrl && (
        <Image source={{ uri: oc.imagemUrl }} style={styles.postImagem} resizeMode="cover" />
      )}

      {/* INTERAÇÕES */}
      <View style={styles.interacoes}>
        <TouchableOpacity
          style={styles.interacao}
          onPress={aoCurtir}
          accessibilityLabel={oc.curtido ? "Remover curtida" : "Curtir"}
        >
          <ThumbsUp
            size={16}
            color={oc.curtido ? cores.link : cores.textoSecundario}
            fill={oc.curtido ? cores.link : "transparent"}
          />
          <Text style={[styles.interacaoTexto, oc.curtido && { color: cores.link }]}>{oc.curtidas}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.interacao} onPress={aoComentar} accessibilityLabel="Comentários">
          <MessageSquare size={16} color={cores.textoSecundario} />
          <Text style={styles.interacaoTexto}>{oc.comentarios.length}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={styles.interacao} onPress={aoCompartilhar} accessibilityLabel="Compartilhar">
          <Share2 size={16} color={cores.textoSecundario} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ───── MODAL DE COMENTÁRIOS ─────
function ModalComentarios({
  ocorrencia,
  aoFechar,
  aoEnviar,
}: {
  ocorrencia: Ocorrencia | null;
  aoFechar: () => void;
  aoEnviar: (id: string, texto: string) => Promise<boolean>;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  const handleEnviar = async () => {
    if (!ocorrencia) return;
    setEnviando(true);
    const enviado = await aoEnviar(ocorrencia.id, texto);
    setEnviando(false);
    if (enviado) setTexto("");
  };

  return (
    <Modal visible={!!ocorrencia} transparent animationType="slide" onRequestClose={aoFechar}>
      <KeyboardAvoidingView
        style={styles.folhaFundo}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={{ flex: 1 }} onPress={aoFechar} />
        <View style={styles.folha}>
          <View style={styles.folhaCabecalho}>
            <Text style={styles.folhaTitulo}>Comentários</Text>
            <TouchableOpacity onPress={aoFechar} accessibilityLabel="Fechar">
              <X size={20} color={cores.textoSecundario} />
            </TouchableOpacity>
          </View>
          <FlatList
            data={ocorrencia?.comentarios ?? []}
            keyExtractor={(c) => c.id}
            style={{ maxHeight: 360 }}
            ListEmptyComponent={<Text style={styles.vazioTexto}>Seja o primeiro a comentar.</Text>}
            renderItem={({ item }) => (
              <View style={styles.comentario}>
                <Text style={styles.comentarioAutor}>{item.autor}</Text>
                <Text style={styles.comentarioTexto}>{item.texto}</Text>
              </View>
            )}
          />
          <View style={styles.comentarioEntrada}>
            <TextInput
              style={styles.comentarioInput}
              placeholder="Escreva um comentário"
              placeholderTextColor={cores.textoTerciario}
              value={texto}
              onChangeText={setTexto}
              editable={!enviando}
              multiline
            />
            <TouchableOpacity
              style={[styles.botaoEnviar, (!texto.trim() || enviando) && { opacity: 0.5 }]}
              onPress={handleEnviar}
              disabled={!texto.trim() || enviando}
              accessibilityLabel="Enviar comentário"
            >
              {enviando ? <ActivityIndicator size="small" color="#ffffff" /> : <Send size={16} color="#ffffff" />}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ───── MODAL DE NOVA PUBLICAÇÃO ─────
function ModalPublicacao({
  aberto,
  usuarioId,
  cidadeSugerida,
  aoFechar,
  aoPublicar,
}: {
  aberto: boolean;
  usuarioId: string | null;
  cidadeSugerida: string;
  aoFechar: () => void;
  aoPublicar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoOcorrencia | "">("");
  const [cidade, setCidade] = useState("");
  const [bairro, setBairro] = useState("");
  const [endereco, setEndereco] = useState("");
  const [descricao, setDescricao] = useState("");
  const [imagem, setImagem] = useState<Asset | null>(null);
  const [local, setLocal] = useState<{ coordenada: Coordenada; precisao: number } | null>(null);
  const [buscandoLocal, setBuscandoLocal] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  useEffect(() => {
    if (aberto) setCidade(cidadeSugerida);
  }, [aberto, cidadeSugerida]);

  const limpar = () => {
    setTipo("");
    setCidade("");
    setBairro("");
    setEndereco("");
    setDescricao("");
    setImagem(null);
    setLocal(null);
  };

  const handleFechar = () => {
    limpar();
    aoFechar();
  };

  const etapas = [tipo !== "", cidade !== "" && endereco.trim() !== "", descricao.trim() !== "" || !!imagem];
  const valido = etapas.every(Boolean);

  const handleEscolherImagem = async (origem: "camera" | "galeria") => {
    const opcoes = { mediaType: "photo" as const, quality: 0.7 as const, includeBase64: true, maxWidth: 1600, maxHeight: 1600 };
    const resultado = origem === "camera" ? await launchCamera(opcoes) : await launchImageLibrary(opcoes);
    if (resultado.didCancel) return;
    if (resultado.errorCode) {
      console.error("Erro ao escolher imagem:", resultado.errorMessage);
      Alert.alert("Foto", resultado.errorMessage || "Não foi possível abrir a câmera/galeria.");
      return;
    }
    if (resultado.assets?.[0]) setImagem(resultado.assets[0]);
  };

  const handleUsarLocalizacao = async () => {
    setBuscandoLocal(true);
    try {
      const posicao = await obterPosicaoAtual();
      setLocal({ coordenada: posicao.coordenada, precisao: posicao.precisao });
    } catch (erro) {
      Alert.alert("Localização", erro instanceof Error ? erro.message : "GPS indisponível.");
    } finally {
      setBuscandoLocal(false);
    }
  };

  const handlePublicar = async () => {
    if (!usuarioId || !valido || !tipo) return;
    setPublicando(true);
    try {
      let imagemUrl: string | null = null;

      if (imagem?.base64) {
        const extensao = imagem.fileName?.split(".").pop()?.toLowerCase() || "jpg";
        const caminho = `${usuarioId}/${Date.now()}-${imagem.fileName || `foto.${extensao}`}`;
        const { error: erroUpload } = await supabase.storage
          .from("ocorrencias")
          .upload(caminho, decode(imagem.base64), { contentType: imagem.type || "image/jpeg" });
        if (erroUpload) {
          console.error("Erro ao enviar imagem:", erroUpload);
          Alert.alert("Foto", `Não foi possível enviar a foto: ${erroUpload.message}`);
          return;
        }
        imagemUrl = supabase.storage.from("ocorrencias").getPublicUrl(caminho).data.publicUrl;
      }

      const linha: Record<string, string | number | null> = {
        autor_id: usuarioId,
        tipo,
        cidade,
        bairro: bairro.trim(),
        endereco: endereco.trim(),
        descricao: descricao.trim() || null,
        imagem_url: imagemUrl,
        status: "Aguardando",
      };

      // Com GPS, publica o ponto exato (a rota desvia só do trecho). Sem a migration
      // 20260923120000 aplicada, as colunas não existem: publica sem o ponto.
      let { error } = await supabase
        .from("ocorrencias")
        .insert(local ? { ...linha, latitude: local.coordenada[0], longitude: local.coordenada[1] } : linha);
      if (error && local && /latitude|longitude/i.test(error.message)) {
        console.warn("Colunas latitude/longitude ausentes; publicando sem o ponto exato.");
        ({ error } = await supabase.from("ocorrencias").insert(linha));
      }
      if (error) {
        console.error("Erro ao inserir ocorrência:", error);
        Alert.alert(
          "Publicação",
          error.code === "42501" ? MENSAGEM_IDADE_MINIMA : `Não foi possível publicar a ocorrência: ${error.message}`,
        );
        return;
      }

      limpar();
      aoPublicar();
    } finally {
      setPublicando(false);
    }
  };

  return (
    <Modal visible={aberto} transparent animationType="slide" onRequestClose={handleFechar}>
      <KeyboardAvoidingView
        style={styles.folhaFundo}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={[styles.folha, { maxHeight: "92%" }]}>
          <View style={styles.folhaCabecalho}>
            <View>
              <Text style={styles.folhaTitulo}>Nova ocorrência</Text>
              <Text style={styles.folhaSubtitulo}>{etapas.filter(Boolean).length} de 3 etapas concluídas</Text>
            </View>
            <TouchableOpacity onPress={handleFechar} accessibilityLabel="Fechar">
              <X size={20} color={cores.textoSecundario} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* 1. TIPO */}
            <Text style={styles.rotuloForm}>Tipo de ocorrência</Text>
            <SeletorOpcoes
              titulo="Tipo de ocorrência"
              opcoes={paraOpcoes(TIPOS_OCORRENCIA)}
              valor={tipo}
              aoSelecionar={(v) => setTipo(v as TipoOcorrencia)}
              comBusca={false}
              desabilitado={publicando}
            />

            {/* 2. LOCAL */}
            <Text style={styles.rotuloForm}>Local</Text>
            <SeletorOpcoes
              titulo="Cidade"
              opcoes={paraOpcoes(MUNICIPIOS)}
              valor={cidade}
              aoSelecionar={setCidade}
              placeholder="Cidade"
              desabilitado={publicando}
            />
            <TextInput
              style={[styles.campo, { marginTop: 8 }]}
              placeholder="Rua e número (ex.: Av. Independência, 500)"
              placeholderTextColor={cores.textoTerciario}
              value={endereco}
              onChangeText={setEndereco}
              editable={!publicando}
            />
            <TextInput
              style={[styles.campo, { marginTop: 8 }]}
              placeholder="Bairro"
              placeholderTextColor={cores.textoTerciario}
              value={bairro}
              onChangeText={setBairro}
              editable={!publicando}
            />
            <TouchableOpacity
              style={[styles.botaoLocal, local && styles.botaoLocalAtivo]}
              onPress={handleUsarLocalizacao}
              disabled={buscandoLocal || publicando}
            >
              {buscandoLocal ? (
                <ActivityIndicator size="small" color={cores.link} />
              ) : local ? (
                <CheckCircle size={16} color={cores.sucesso} />
              ) : (
                <LocateFixed size={16} color={cores.link} />
              )}
              <Text style={[styles.botaoLocalTexto, local && { color: cores.sucesso }]}>
                {local
                  ? `Localização marcada (precisão ${formatarDistancia(local.precisao)})`
                  : "Usar minha localização atual"}
              </Text>
            </TouchableOpacity>

            {/* 3. CONTEÚDO */}
            <Text style={styles.rotuloForm}>Descrição ou foto</Text>
            <TextInput
              style={[styles.campo, { height: 90, textAlignVertical: "top" }]}
              placeholder="Descreva o que está acontecendo"
              placeholderTextColor={cores.textoTerciario}
              value={descricao}
              onChangeText={setDescricao}
              multiline
              editable={!publicando}
            />

            {imagem?.uri ? (
              <View style={{ marginTop: 10 }}>
                <Image source={{ uri: imagem.uri }} style={styles.previa} />
                <TouchableOpacity
                  style={styles.removerFoto}
                  onPress={() => setImagem(null)}
                  accessibilityLabel="Remover foto"
                >
                  <X size={16} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.fotoLinha}>
                <TouchableOpacity style={styles.botaoFoto} onPress={() => handleEscolherImagem("camera")}>
                  <Camera size={18} color={cores.link} />
                  <Text style={styles.botaoFotoTexto}>Câmera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.botaoFoto} onPress={() => handleEscolherImagem("galeria")}>
                  <ImagePlus size={18} color={cores.link} />
                  <Text style={styles.botaoFotoTexto}>Galeria</Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              style={[styles.botaoPrimario, (!valido || publicando) && { opacity: 0.5 }]}
              onPress={handlePublicar}
              disabled={!valido || publicando}
            >
              {publicando ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.botaoPrimarioTexto}>Publicar</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },
    lista: { padding: ESPACO.lg, paddingBottom: ESPACO.xxl },
    carregando: { flex: 1, alignItems: "center", justifyContent: "center", gap: ESPACO.md },
    carregandoTexto: { ...TIPO.legenda, color: c.textoSecundario },

    tituloLinha: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, marginBottom: ESPACO.lg },
    titulo: { ...TIPO.tituloTela, color: c.texto },
    subtitulo: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 2 },
    botaoPublicar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 40,
      paddingHorizontal: ESPACO.lg,
      borderRadius: RAIO.md,
      backgroundColor: c.primaria,
    },
    botaoPublicarTexto: { color: c.sobrePrimaria, fontSize: 14, fontWeight: "600" },

    resumo: {
      flexDirection: "row",
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      paddingVertical: ESPACO.md,
      marginBottom: ESPACO.lg,
    },
    resumoItem: { flex: 1, paddingHorizontal: ESPACO.sm, alignItems: "center" },
    resumoDivisor: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.borda },
    resumoValor: { ...TIPO.numero, fontSize: 20, color: c.texto },
    resumoRotuloLinha: { flexDirection: "row", alignItems: "center", gap: 6 },
    resumoRotulo: { fontSize: 11, color: c.textoSecundario, textAlign: "center", marginTop: 2 },
    ponto: { width: 6, height: 6, borderRadius: 3 },

    busca: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      height: 44,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md,
      marginBottom: ESPACO.sm,
    },
    buscaInput: { flex: 1, fontSize: 15, color: c.texto, paddingVertical: 0 },
    chips: { marginTop: ESPACO.md, marginBottom: ESPACO.xl },
    chip: {
      height: 32,
      justifyContent: "center",
      paddingHorizontal: ESPACO.md,
      borderRadius: RAIO.pilula,
      borderWidth: 1,
      borderColor: c.bordaForte,
      backgroundColor: c.superficie,
    },
    chipAtivo: { backgroundColor: c.primariaSuave, borderColor: c.link },
    chipTexto: { fontSize: 13, fontWeight: "500", color: c.textoSecundario },
    chipTextoAtivo: { color: c.link, fontWeight: "600" },

    secaoLinha: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm, marginBottom: ESPACO.sm },
    secaoTitulo: { ...TIPO.secao, color: c.texto },
    cardLista: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      paddingHorizontal: ESPACO.lg,
      marginBottom: ESPACO.xl,
    },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.borda },
    bairroLinha: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, height: 44 },
    bairroPosicao: { width: 18, fontSize: 13, fontWeight: "600", color: c.textoTerciario },
    bairroNome: { flex: 1, fontSize: 14, color: c.texto },
    bairroTotal: { fontSize: 13, color: c.textoSecundario },

    vazio: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      padding: ESPACO.xxl,
      alignItems: "center",
      gap: ESPACO.sm,
    },
    vazioTitulo: { ...TIPO.corpoForte, color: c.texto },
    vazioTexto: { ...TIPO.legenda, color: c.textoSecundario, textAlign: "center", paddingVertical: ESPACO.sm },

    post: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      marginBottom: ESPACO.md,
      overflow: "hidden",
    },
    postCabecalho: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md,
      paddingHorizontal: ESPACO.lg,
      paddingTop: ESPACO.lg,
      paddingBottom: ESPACO.sm,
    },
    avatar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.primariaSuave,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImagem: { width: "100%", height: "100%" },
    avatarIniciais: { color: c.link, fontSize: 13, fontWeight: "600" },
    postAutor: { ...TIPO.corpoForte, fontSize: 14, color: c.texto },
    enderecoLinha: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 },
    enderecoTexto: { fontSize: 12, color: c.textoSecundario, flexShrink: 1 },
    postMeta: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: ESPACO.xs,
      alignItems: "center",
      gap: 6,
      paddingHorizontal: ESPACO.lg,
      marginBottom: ESPACO.sm,
    },
    tipoTexto: { fontSize: 13, fontWeight: "600", color: c.texto },
    tempoTexto: { fontSize: 12, color: c.textoTerciario },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: ESPACO.sm,
      height: 24,
      borderRadius: RAIO.sm,
    },
    statusBadgeTexto: { fontSize: 12, fontWeight: "600" },
    descricao: { ...TIPO.corpo, fontSize: 14, color: c.texto, paddingHorizontal: ESPACO.lg, paddingBottom: ESPACO.md },
    postImagem: { width: "100%", height: 220, backgroundColor: c.superficieAlt },
    interacoes: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.xl,
      paddingHorizontal: ESPACO.lg,
      height: 48,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.borda,
    },
    interacao: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: ESPACO.xs },
    interacaoTexto: { fontSize: 13, fontWeight: "500", color: c.textoSecundario },

    folhaFundo: { flex: 1, backgroundColor: c.veu, justifyContent: "flex-end" },
    folha: {
      backgroundColor: c.superficie,
      borderTopLeftRadius: RAIO.lg + 4,
      borderTopRightRadius: RAIO.lg + 4,
      padding: ESPACO.lg,
      paddingBottom: ESPACO.xl,
    },
    folhaCabecalho: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: ESPACO.md,
    },
    folhaTitulo: { ...TIPO.titulo, color: c.texto },
    folhaSubtitulo: { ...TIPO.legenda, fontSize: 12, color: c.textoSecundario, marginTop: 2 },
    comentario: {
      paddingVertical: ESPACO.sm + 2,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.borda,
    },
    comentarioAutor: { fontSize: 13, fontWeight: "600", color: c.texto },
    comentarioTexto: { ...TIPO.legenda, fontSize: 14, color: c.texto, marginTop: 2 },
    comentarioEntrada: { flexDirection: "row", alignItems: "flex-end", gap: ESPACO.sm, marginTop: ESPACO.md },
    comentarioInput: {
      flex: 1,
      backgroundColor: c.superficieAlt,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md,
      paddingVertical: ESPACO.sm + 2,
      fontSize: 15,
      color: c.texto,
      maxHeight: 100,
    },
    botaoEnviar: {
      width: 44,
      height: 44,
      borderRadius: RAIO.md,
      backgroundColor: c.primaria,
      alignItems: "center",
      justifyContent: "center",
    },

    rotuloForm: { ...TIPO.rotulo, fontSize: 13, color: c.textoSecundario, marginTop: ESPACO.lg, marginBottom: ESPACO.sm },
    campo: {
      minHeight: 46,
      backgroundColor: c.superficie,
      borderWidth: 1,
      borderColor: c.bordaForte,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.md,
      paddingVertical: ESPACO.sm + 2,
      fontSize: 15,
      color: c.texto,
    },
    botaoLocal: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      marginTop: ESPACO.sm,
      height: 44,
      paddingHorizontal: ESPACO.md,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
    },
    botaoLocalAtivo: { borderColor: c.sucesso, backgroundColor: c.sucessoSuave },
    botaoLocalTexto: { flex: 1, fontSize: 14, fontWeight: "500", color: c.link },
    fotoLinha: { flexDirection: "row", gap: ESPACO.sm, marginTop: ESPACO.sm },
    botaoFoto: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: ESPACO.sm,
      height: 48,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
    },
    botaoFotoTexto: { fontSize: 14, fontWeight: "500", color: c.link },
    previa: { width: "100%", height: 190, borderRadius: RAIO.md, backgroundColor: c.superficieAlt },
    removerFoto: {
      position: "absolute",
      top: ESPACO.sm,
      right: ESPACO.sm,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "rgba(15,23,42,0.7)",
      alignItems: "center",
      justifyContent: "center",
    },
    botaoPrimario: {
      backgroundColor: c.primaria,
      borderRadius: RAIO.md,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      marginTop: ESPACO.xl,
    },
    botaoPrimarioTexto: { color: c.sobrePrimaria, fontSize: 15, fontWeight: "600" },
  });
