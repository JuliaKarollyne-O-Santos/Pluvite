/**
 * ROTAS SEGURAS — versão mobile do /Rotas do site.
 *
 * Planejamento: cidade + origem (GPS, rua ou toque no mapa) + destino (rua ou toque no mapa);
 * o backend Express calcula a rota com o modelo realista de tempo de viagem e desvia das
 * ocorrências ativas do Feed. Navegação: acompanha o GPS, mostra a próxima manobra e recalcula
 * quando a pessoa sai da rota ou quando surge uma ocorrência nova no caminho.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCcw,
  Route as IconeRota,
  ShieldAlert,
  X,
} from "lucide-react-native";

import Cabecalho from "../../components/Cabecalho";
import MapaRotas, { type EstadoMapa } from "../../components/MapaRotas";
import SeletorOpcoes, { paraOpcoes } from "../../components/SeletorOpcoes";
import { useAlerta } from "../../context/AlertaContext";
import { CENTRO_MUNICIPIO, MUNICIPIOS, normalizar, type Municipio } from "../../lib/constantes";
import {
  distanciaMetros,
  formatarDistancia,
  formatarDuracao,
  localizarNaRota,
  type Coordenada,
} from "../../lib/geo";
import {
  acompanharPosicao,
  obterPosicaoAtual,
  type PosicaoUsuario,
} from "../../lib/localizacao";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, RAIO, SOMBRA_FLUTUANTE, TIPO, type Paleta } from "../../lib/tema";
import {
  buscarOcorrenciasDaCidade,
  calcularRota,
  carregarDadosCidade,
  descreverConfirmacao,
  descreverOcorrencia,
  listarCidadesComRotas,
  mensagemDeErro,
  type Instrucao,
  type OcorrenciaRota,
  type Ponto,
  type ResultadoRota,
  type TipoManobra,
} from "../../services/rotas";

// Origem/destino escolhidos pela pessoa
type Local =
  | { modo: "gps" }
  | { modo: "rua"; rua: string }
  | { modo: "mapa"; coordenada: Coordenada };

/** Fora da rota por mais que isso (m), em duas leituras seguidas, recalcula */
const DESVIO_RECALCULO_M = 40;
/** Intervalo mínimo entre recálculos automáticos */
const INTERVALO_RECALCULO_MS = 10_000;
/** Recarrega as ocorrências do Feed durante a navegação */
const ATUALIZAR_OCORRENCIAS_MS = 60_000;
/** Chegou quando falta menos que isso (m) */
const CHEGADA_M = 25;

const ICONE_MANOBRA: Record<TipoManobra, typeof ArrowUp> = {
  inicio: Navigation,
  reto: ArrowUp,
  direita: ArrowRight,
  esquerda: ArrowLeft,
  retorno: RotateCcw,
  chegada: Flag,
};

const descreverLocal = (local: Local | null) =>
  !local
    ? null
    : local.modo === "gps"
      ? "Minha localização"
      : local.modo === "rua"
        ? local.rua
        : "Ponto marcado no mapa";

export default function Rotas() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { municipioAlertas } = useAlerta();

  // CIDADE E RUAS
  const [cidadesDisponiveis, setCidadesDisponiveis] = useState<Set<string> | null>(null);
  const [cidade, setCidade] = useState<Municipio>("Taubaté");
  const [ruas, setRuas] = useState<string[]>([]);
  const [carregandoCidade, setCarregandoCidade] = useState(false);
  const [erroCidade, setErroCidade] = useState<string | null>(null);
  const cidadeEscolhidaRef = useRef(false);

  // PLANEJAMENTO
  const [origem, setOrigem] = useState<Local | null>({ modo: "gps" });
  const [destino, setDestino] = useState<Local | null>(null);
  const [marcandoNoMapa, setMarcandoNoMapa] = useState<"origem" | "destino" | null>(null);
  const [painelAberto, setPainelAberto] = useState(true);
  const [calculando, setCalculando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoRota | null>(null);
  const [indiceRota, setIndiceRota] = useState(0);
  const [ocorrencias, setOcorrencias] = useState<OcorrenciaRota[]>([]);

  // NAVEGAÇÃO
  const [navegando, setNavegando] = useState(false);
  const [posicao, setPosicao] = useState<PosicaoUsuario | null>(null);
  const [avisoGps, setAvisoGps] = useState<string | null>(null);
  const [recalculando, setRecalculando] = useState(false);
  const foraDaRotaRef = useRef(0);
  const ultimoRecalculoRef = useRef(0);

  const opcoesRota = useMemo(
    () => (resultado ? [resultado, ...(resultado.alternativas ?? [])] : []),
    [resultado],
  );
  const rotaAtual = opcoesRota[indiceRota] ?? null;

  // CARREGAMENTO DAS CIDADES COM GRAFO
  useEffect(() => {
    listarCidadesComRotas()
      .then(setCidadesDisponiveis)
      .catch((erro) => {
        console.warn("[rotas] Lista de cidades indisponível:", erro);
        setErroCidade(mensagemDeErro(erro));
      });
  }, []);

  // CIDADE PADRÃO = MUNICÍPIO DOS ALERTAS DO PERFIL
  useEffect(() => {
    if (cidadeEscolhidaRef.current || !municipioAlertas) return;
    const encontrado = MUNICIPIOS.find((m) => normalizar(m) === normalizar(municipioAlertas));
    if (encontrado) setCidade(encontrado);
  }, [municipioAlertas]);

  // CARREGAMENTO DAS RUAS E OCORRÊNCIAS DA CIDADE
  const carregarCidade = useCallback(async (nome: Municipio) => {
    setCarregandoCidade(true);
    setErroCidade(null);
    try {
      const dados = await carregarDadosCidade(nome);
      setRuas([...dados.ruas].sort((a, b) => a.localeCompare(b, "pt-BR")));
    } catch (erro) {
      console.error("Erro ao carregar dados da cidade:", erro);
      setRuas([]);
      setErroCidade(mensagemDeErro(erro));
    } finally {
      setCarregandoCidade(false);
    }
    try {
      setOcorrencias(await buscarOcorrenciasDaCidade(nome));
    } catch (erro) {
      console.warn("[rotas] Ocorrências indisponíveis:", erro);
      setOcorrencias([]);
    }
  }, []);

  useEffect(() => {
    void carregarCidade(cidade);
  }, [cidade, carregarCidade]);

  // Atualiza as ocorrências ao voltar para a aba (pode ter publicado algo no Feed)
  useFocusEffect(
    useCallback(() => {
      if (!navegando) {
        buscarOcorrenciasDaCidade(cidade)
          .then(setOcorrencias)
          .catch(() => {});
      }
    }, [cidade, navegando]),
  );

  const handleTrocarCidade = (valor: string) => {
    cidadeEscolhidaRef.current = true;
    setCidade(valor as Municipio);
    setResultado(null);
    setIndiceRota(0);
    setDestino(null);
    setOrigem({ modo: "gps" });
  };

  // CONVERSÃO DO LOCAL ESCOLHIDO NO PONTO DO BACKEND
  const resolverPonto = async (local: Local): Promise<{ ponto: Ponto; coordenada: Coordenada | null }> => {
    if (local.modo === "rua") return { ponto: { rua: local.rua }, coordenada: null };
    if (local.modo === "mapa") {
      return { ponto: { lat: local.coordenada[0], lng: local.coordenada[1] }, coordenada: local.coordenada };
    }
    const atual = await obterPosicaoAtual();
    setPosicao(atual);
    const [lat, lng] = atual.coordenada;
    return {
      ponto: atual.rumo != null ? { lat, lng, rumo: atual.rumo } : { lat, lng },
      coordenada: atual.coordenada,
    };
  };

  const handleCalcular = async () => {
    if (!origem || !destino) {
      Alert.alert("Rotas", "Escolha a origem e o destino.");
      return;
    }
    setCalculando(true);
    try {
      const [o, d] = await Promise.all([resolverPonto(origem), resolverPonto(destino)]);
      const rota = await calcularRota(cidade, o.ponto, d.ponto, { alternativas: true });
      setResultado(rota);
      setIndiceRota(0);
      setPainelAberto(false);
      setMarcandoNoMapa(null);
    } catch (erro) {
      console.error("Erro ao calcular rota:", erro);
      Alert.alert("Não foi possível calcular a rota", mensagemDeErro(erro));
    } finally {
      setCalculando(false);
    }
  };

  const handleTocarMapa = (coordenada: Coordenada) => {
    if (!marcandoNoMapa || navegando) return;
    const local: Local = { modo: "mapa", coordenada };
    if (marcandoNoMapa === "origem") setOrigem(local);
    else setDestino(local);
    setMarcandoNoMapa(null);
    setPainelAberto(true);
  };

  const handleLimpar = () => {
    setResultado(null);
    setIndiceRota(0);
    setDestino(null);
    setOrigem({ modo: "gps" });
    setPainelAberto(true);
  };

  // ───── NAVEGAÇÃO ─────
  // Distância acumulada de cada ponto da rota a partir do início (para a próxima manobra)
  const acumulado = useMemo(() => {
    const linha = rotaAtual?.coordenadas ?? [];
    const lista = [0];
    for (let i = 1; i < linha.length; i++) {
      lista.push(lista[i - 1] + distanciaMetros(linha[i - 1], linha[i]));
    }
    return lista;
  }, [rotaAtual]);

  const progresso = useMemo(() => {
    if (!navegando || !rotaAtual || !posicao) return null;
    const linha = rotaAtual.coordenadas;
    const { segmento, distanciaDaRota, restante } = localizarNaRota(posicao.coordenada, linha);
    const total = acumulado[acumulado.length - 1] || 1;
    const proxima: Instrucao | undefined = rotaAtual.instrucoes.find(
      (instrucao) => instrucao.inicio > segmento && instrucao.tipo !== "inicio",
    );
    const ateManobra = proxima ? restante - (total - (acumulado[proxima.inicio] ?? total)) : restante;
    return {
      distanciaDaRota,
      restante,
      // ETA restante proporcional ao tempo do modelo (o backend é a fonte do tempo)
      tempoRestante: rotaAtual.duracaoSegundos * (restante / total),
      proxima,
      ateManobra: Math.max(0, ateManobra),
    };
  }, [navegando, rotaAtual, posicao, acumulado]);

  const recalcular = useCallback(
    async (motivo: string) => {
      if (!destino || !posicao) return;
      ultimoRecalculoRef.current = Date.now();
      setRecalculando(true);
      try {
        const [lat, lng] = posicao.coordenada;
        const { ponto } = await resolverPontoSemGps(destino);
        const rota = await calcularRota(
          cidade,
          posicao.rumo != null ? { lat, lng, rumo: posicao.rumo } : { lat, lng },
          ponto,
        );
        setResultado(rota);
        setIndiceRota(0);
        console.log(`[rotas] Rota recalculada: ${motivo}`);
      } catch (erro) {
        console.warn("[rotas] Falha ao recalcular:", erro);
      } finally {
        setRecalculando(false);
      }
    },
    [cidade, destino, posicao],
  );

  // GPS CONTÍNUO DURANTE A NAVEGAÇÃO
  useEffect(() => {
    if (!navegando) return;
    return acompanharPosicao(
      (nova) => {
        setAvisoGps(null);
        setPosicao(nova);
      },
      setAvisoGps,
    );
  }, [navegando]);

  // DESVIO DA ROTA E CHEGADA
  useEffect(() => {
    if (!progresso || recalculando) return;
    if (progresso.restante < CHEGADA_M) {
      setNavegando(false);
      Alert.alert("Você chegou!", "Destino alcançado com segurança.");
      return;
    }
    if (progresso.distanciaDaRota > DESVIO_RECALCULO_M) {
      foraDaRotaRef.current += 1;
      if (
        foraDaRotaRef.current >= 2 &&
        Date.now() - ultimoRecalculoRef.current > INTERVALO_RECALCULO_MS
      ) {
        foraDaRotaRef.current = 0;
        void recalcular("saiu da rota");
      }
    } else {
      foraDaRotaRef.current = 0;
    }
  }, [progresso, recalculando, recalcular]);

  // OCORRÊNCIAS NOVAS NO CAMINHO → RECALCULA
  useEffect(() => {
    if (!navegando) return;
    const intervalo = setInterval(async () => {
      try {
        const novas = await buscarOcorrenciasDaCidade(cidade);
        const conhecidas = new Set(ocorrencias.map((o) => o.id));
        setOcorrencias(novas);
        if (novas.some((o) => !conhecidas.has(o.id))) void recalcular("nova ocorrência no Feed");
      } catch {
        /* backend fora do ar: mantém a rota atual */
      }
    }, ATUALIZAR_OCORRENCIAS_MS);
    return () => clearInterval(intervalo);
  }, [navegando, cidade, ocorrencias, recalcular]);

  const handleIniciarNavegacao = async () => {
    try {
      setPosicao(await obterPosicaoAtual());
      foraDaRotaRef.current = 0;
      ultimoRecalculoRef.current = Date.now();
      setNavegando(true);
    } catch (erro) {
      Alert.alert("Localização", erro instanceof Error ? erro.message : "GPS indisponível.");
    }
  };

  // ESTADO DO MAPA
  const estadoMapa: EstadoMapa = useMemo(
    () => ({
      centro: CENTRO_MUNICIPIO[cidade],
      rota: rotaAtual?.coordenadas ?? [],
      alternativas: navegando
        ? []
        : opcoesRota.filter((_, i) => i !== indiceRota).map((r) => r.coordenadas),
      origem: rotaAtual?.coordenadas[0] ?? (origem?.modo === "mapa" ? origem.coordenada : null),
      destino:
        rotaAtual?.coordenadas[rotaAtual.coordenadas.length - 1] ??
        (destino?.modo === "mapa" ? destino.coordenada : null),
      posicao: posicao?.coordenada ?? null,
      ocorrencias: ocorrencias.map((o) => ({
        id: o.id,
        tipo: o.tipo,
        efeito: o.efeito,
        posicao: o.posicao,
        trechos: o.trechos,
        local: o.rua ?? o.endereco,
        detalhe: descreverConfirmacao(o),
      })),
      seguir: navegando,
    }),
    [cidade, rotaAtual, opcoesRota, indiceRota, origem, destino, posicao, ocorrencias, navegando],
  );

  const disponivel = !cidadesDisponiveis || cidadesDisponiveis.has(normalizar(cidade));
  const opcoesCidade = paraOpcoes(
    cidadesDisponiveis ? MUNICIPIOS.filter((m) => cidadesDisponiveis.has(normalizar(m))) : MUNICIPIOS,
  );
  const opcoesRua = useMemo(() => paraOpcoes(ruas), [ruas]);

  const IconeProxima = progresso?.proxima ? ICONE_MANOBRA[progresso.proxima.tipo] : Navigation;
  const evitadas = rotaAtual?.ocorrencias.evitadas ?? [];
  const naRota = rotaAtual?.ocorrencias.naRota ?? [];

  return (
    <View style={styles.container}>
      <Cabecalho />

      <View style={{ flex: 1 }}>
        <MapaRotas estado={estadoMapa} aoTocarMapa={handleTocarMapa} escuro={cores.escuro} />

        {/* AVISO DE MARCAÇÃO NO MAPA */}
        {marcandoNoMapa && (
          <View style={styles.faixaTopo}>
            <Crosshair size={16} color={cores.textoSecundario} />
            <Text style={styles.faixaTexto}>
              Toque no mapa para marcar {marcandoNoMapa === "origem" ? "a origem" : "o destino"}
            </Text>
            <TouchableOpacity onPress={() => setMarcandoNoMapa(null)} accessibilityLabel="Cancelar marcação">
              <X size={18} color={cores.textoSecundario} />
            </TouchableOpacity>
          </View>
        )}

        {/* PAINEL DE NAVEGAÇÃO — PRÓXIMA MANOBRA */}
        {navegando && (
          <View style={styles.manobra}>
            <View style={styles.manobraIcone}>
              <IconeProxima size={28} color={cores.sobreMarca} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.manobraDistancia}>
                {progresso ? formatarDistancia(progresso.ateManobra) : "—"}
              </Text>
              <Text style={styles.manobraTexto} numberOfLines={2}>
                {progresso?.proxima
                  ? `${progresso.proxima.texto}${progresso.proxima.rua ? ` — ${progresso.proxima.rua}` : ""}`
                  : "Siga em frente até o destino"}
              </Text>
              {(recalculando || avisoGps) && (
                <Text style={styles.manobraAviso}>{recalculando ? "Recalculando rota" : avisoGps}</Text>
              )}
            </View>
          </View>
        )}

        {/* PAINEL DE PLANEJAMENTO */}
        {!navegando && !marcandoNoMapa && (
          <View style={styles.painel}>
            <TouchableOpacity
              style={styles.painelCabecalho}
              onPress={() => setPainelAberto((v) => !v)}
              accessibilityLabel={painelAberto ? "Recolher painel" : "Expandir painel"}
            >
              <View style={styles.iconeTile}>
                <IconeRota size={16} color={cores.link} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.painelTitulo}>Rotas seguras</Text>
                <Text style={styles.painelSubtitulo} numberOfLines={1}>
                  {painelAberto
                    ? "Desvia de alagamentos, quedas e vias interditadas"
                    : `${descreverLocal(origem) ?? "Origem"} → ${descreverLocal(destino) ?? "Destino"}`}
                </Text>
              </View>
              {painelAberto ? (
                <ChevronUp size={18} color={cores.textoTerciario} />
              ) : (
                <ChevronDown size={18} color={cores.textoTerciario} />
              )}
            </TouchableOpacity>

            {painelAberto && (
              <ScrollView style={{ maxHeight: 340 }} keyboardShouldPersistTaps="handled">
                <Text style={styles.rotulo}>Cidade</Text>
                <SeletorOpcoes
                  titulo="Cidade"
                  opcoes={opcoesCidade}
                  valor={cidade}
                  aoSelecionar={handleTrocarCidade}
                  icone={<MapPin size={15} color={cores.textoTerciario} />}
                />
                {!disponivel && (
                  <Text style={styles.erro}>Esta cidade ainda não tem mapa de rotas.</Text>
                )}
                {erroCidade && <Text style={styles.erro}>{erroCidade}</Text>}

                {/* ORIGEM */}
                <Text style={styles.rotulo}>Origem</Text>
                <View style={styles.linhaLocal}>
                  <View style={{ flex: 1 }}>
                    <SeletorOpcoes
                      titulo="Rua de origem"
                      opcoes={opcoesRua}
                      valor={origem?.modo === "rua" ? origem.rua : ""}
                      aoSelecionar={(rua) => setOrigem({ modo: "rua", rua })}
                      placeholder={descreverLocal(origem) ?? "Escolha a rua"}
                      desabilitado={carregandoCidade || ruas.length === 0}
                      icone={<View style={[styles.bolinha, { backgroundColor: cores.sucesso }]} />}
                    />
                  </View>
                  <TouchableOpacity
                    style={[styles.botaoQuadrado, origem?.modo === "gps" && styles.botaoQuadradoAtivo]}
                    onPress={() => setOrigem({ modo: "gps" })}
                    accessibilityLabel="Usar minha localização como origem"
                  >
                    <LocateFixed size={18} color={origem?.modo === "gps" ? cores.link : cores.textoSecundario} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.botaoQuadrado}
                    onPress={() => setMarcandoNoMapa("origem")}
                    accessibilityLabel="Marcar origem no mapa"
                  >
                    <Crosshair size={18} color={cores.textoSecundario} />
                  </TouchableOpacity>
                </View>

                {/* DESTINO */}
                <Text style={styles.rotulo}>Destino</Text>
                <View style={styles.linhaLocal}>
                  <View style={{ flex: 1 }}>
                    <SeletorOpcoes
                      titulo="Rua de destino"
                      opcoes={opcoesRua}
                      valor={destino?.modo === "rua" ? destino.rua : ""}
                      aoSelecionar={(rua) => setDestino({ modo: "rua", rua })}
                      placeholder={descreverLocal(destino) ?? "Escolha a rua"}
                      desabilitado={carregandoCidade || ruas.length === 0}
                      icone={<View style={[styles.bolinha, { backgroundColor: cores.perigo }]} />}
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.botaoQuadrado}
                    onPress={() => setMarcandoNoMapa("destino")}
                    accessibilityLabel="Marcar destino no mapa"
                  >
                    <Crosshair size={18} color={cores.textoSecundario} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={[styles.botaoPrimario, (calculando || !disponivel) && { opacity: 0.6 }]}
                  onPress={handleCalcular}
                  disabled={calculando || !disponivel}
                >
                  {calculando ? (
                    <ActivityIndicator color={cores.sobrePrimaria} />
                  ) : (
                    <>
                      <IconeRota size={16} color={cores.sobrePrimaria} />
                      <Text style={styles.botaoPrimarioTexto}>Calcular rota</Text>
                    </>
                  )}
                </TouchableOpacity>
                {carregandoCidade && <Text style={styles.dica}>Carregando ruas de {cidade}</Text>}
              </ScrollView>
            )}
          </View>
        )}

        {/* RESUMO DA ROTA / NAVEGAÇÃO */}
        {rotaAtual && !marcandoNoMapa && (
          <View style={styles.resumo}>
            <View style={styles.resumoLinha}>
              <View>
                <Text style={styles.resumoTempo}>
                  {formatarDuracao(progresso?.tempoRestante ?? rotaAtual.duracaoSegundos)}
                </Text>
                <Text style={styles.resumoDistancia}>
                  {formatarDistancia(progresso?.restante ?? rotaAtual.distanciaMetros)}
                  {navegando ? " restantes" : ""}
                </Text>
              </View>
              {navegando ? (
                <TouchableOpacity style={styles.botaoEncerrar} onPress={() => setNavegando(false)}>
                  <X size={16} color="#ffffff" />
                  <Text style={styles.botaoEncerrarTexto}>Encerrar</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity
                    style={styles.botaoSecundario}
                    onPress={handleLimpar}
                    accessibilityLabel="Nova rota"
                  >
                    <X size={16} color={cores.textoSecundario} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.botaoIniciar} onPress={handleIniciarNavegacao}>
                    <Navigation size={16} color={cores.sobrePrimaria} />
                    <Text style={styles.botaoPrimarioTexto}>Iniciar</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* ALTERNATIVAS */}
            {!navegando && opcoesRota.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                {opcoesRota.map((opcao, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.chip, i === indiceRota && styles.chipAtivo]}
                    onPress={() => setIndiceRota(i)}
                  >
                    <Clock size={13} color={i === indiceRota ? cores.link : cores.textoSecundario} />
                    <Text style={[styles.chipTexto, i === indiceRota && styles.chipTextoAtivo]}>
                      {i === 0 ? "Melhor" : `Opção ${i + 1}`} · {formatarDuracao(opcao.duracaoSegundos)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* OCORRÊNCIAS */}
            {/* Mesmos avisos do site: ocorrências desviadas e as que a rota ainda cruza */}
            {evitadas.length > 0 && (
              <View style={[styles.ocorrenciasCaixa, styles.ocorrenciasEvitadas]}>
                <View style={styles.ocorrenciasTitulo}>
                  <ShieldAlert size={15} color={cores.aviso} />
                  <Text style={[styles.ocorrenciasTituloTexto, { color: cores.aviso }]}>
                    Rota desviada de{" "}
                    {evitadas.length === 1 ? "1 ocorrência do Feed" : `${evitadas.length} ocorrências do Feed`}
                  </Text>
                </View>
                {evitadas.map((o) => (
                  <View key={o.id} style={styles.ocorrenciaItem}>
                    <Text style={styles.ocorrenciasTexto}>• {descreverOcorrencia(o)}</Text>
                    <Text style={styles.ocorrenciaDetalhe}>{descreverConfirmacao(o)}</Text>
                  </View>
                ))}
              </View>
            )}
            {naRota.length > 0 && (
              <View style={[styles.ocorrenciasCaixa, styles.ocorrenciasNaRota]}>
                <View style={styles.ocorrenciasTitulo}>
                  <ShieldAlert size={15} color={cores.perigo} />
                  <Text style={[styles.ocorrenciasTituloTexto, { color: cores.perigo }]}>A rota ainda passa por</Text>
                </View>
                {naRota.map((o) => (
                  <View key={o.id} style={styles.ocorrenciaItem}>
                    <Text style={styles.ocorrenciasTexto}>
                      • {descreverOcorrencia(o)}
                      {o.efeito === "bloqueio" ? " — sem desvio possível" : " — desviar seria mais demorado"}
                    </Text>
                    <Text style={styles.ocorrenciaDetalhe}>{descreverConfirmacao(o)}</Text>
                  </View>
                ))}
              </View>
            )}
            {rotaAtual.avisos?.map((aviso) => (
              <Text key={aviso} style={styles.dica}>
                {aviso}
              </Text>
            ))}
            {rotaAtual.ocorrencias.indisponiveis && (
              <Text style={styles.dica}>Ocorrências do Feed indisponíveis no momento.</Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

/** Destino durante a navegação: rua ou ponto do mapa (o GPS só vale para a origem). */
async function resolverPontoSemGps(local: Local): Promise<{ ponto: Ponto }> {
  if (local.modo === "rua") return { ponto: { rua: local.rua } };
  if (local.modo === "mapa") return { ponto: { lat: local.coordenada[0], lng: local.coordenada[1] } };
  const atual = await obterPosicaoAtual();
  return { ponto: { lat: atual.coordenada[0], lng: atual.coordenada[1] } };
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },

    faixaTopo: {
      position: "absolute",
      top: ESPACO.md,
      left: ESPACO.md,
      right: ESPACO.md,
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      paddingHorizontal: ESPACO.lg,
      height: 48,
      ...SOMBRA_FLUTUANTE,
    },
    faixaTexto: { flex: 1, fontSize: 14, fontWeight: "500", color: c.texto },

    painel: {
      position: "absolute",
      top: ESPACO.md,
      left: ESPACO.md,
      right: ESPACO.md,
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      padding: ESPACO.lg,
      ...SOMBRA_FLUTUANTE,
    },
    painelCabecalho: { flexDirection: "row", alignItems: "center", gap: ESPACO.md },
    iconeTile: {
      width: 36,
      height: 36,
      borderRadius: RAIO.md,
      backgroundColor: c.primariaSuave,
      alignItems: "center",
      justifyContent: "center",
    },
    painelTitulo: { ...TIPO.secao, color: c.texto },
    painelSubtitulo: { fontSize: 12, color: c.textoSecundario, marginTop: 1 },
    rotulo: { ...TIPO.rotulo, color: c.textoSecundario, marginTop: ESPACO.md, marginBottom: 6 },
    linhaLocal: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm },
    bolinha: { width: 10, height: 10, borderRadius: 5 },
    botaoQuadrado: {
      width: 46,
      height: 46,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
      backgroundColor: c.superficie,
      alignItems: "center",
      justifyContent: "center",
    },
    botaoQuadradoAtivo: { backgroundColor: c.primariaSuave, borderColor: c.link },
    botaoPrimario: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: ESPACO.sm,
      backgroundColor: c.primaria,
      borderRadius: RAIO.md,
      height: 48,
      marginTop: ESPACO.lg,
    },
    botaoPrimarioTexto: { color: c.sobrePrimaria, fontSize: 15, fontWeight: "600" },
    erro: {
      marginTop: ESPACO.sm,
      backgroundColor: c.perigoSuave,
      color: c.perigo,
      ...TIPO.legenda,
      padding: ESPACO.sm + 2,
      borderRadius: RAIO.md,
    },
    dica: { fontSize: 12, color: c.textoSecundario, marginTop: ESPACO.sm },

    // Próxima manobra: faixa da marca, como nos apps de navegação
    manobra: {
      position: "absolute",
      top: ESPACO.md,
      left: ESPACO.md,
      right: ESPACO.md,
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md + 2,
      backgroundColor: c.marca,
      borderRadius: RAIO.lg,
      padding: ESPACO.md + 2,
      ...SOMBRA_FLUTUANTE,
    },
    manobraIcone: {
      width: 52,
      height: 52,
      borderRadius: RAIO.md,
      backgroundColor: "rgba(255,255,255,0.14)",
      alignItems: "center",
      justifyContent: "center",
    },
    manobraDistancia: { color: c.sobreMarca, fontSize: 24, fontWeight: "700", letterSpacing: -0.4 },
    manobraTexto: { color: c.sobreMarcaSuave, fontSize: 14, fontWeight: "500" },
    manobraAviso: { color: "#f5c451", fontSize: 12, fontWeight: "600", marginTop: 3 },

    resumo: {
      position: "absolute",
      bottom: ESPACO.md,
      left: ESPACO.md,
      right: ESPACO.md,
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      padding: ESPACO.lg,
      ...SOMBRA_FLUTUANTE,
    },
    resumoLinha: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    resumoTempo: { fontSize: 26, fontWeight: "700", color: c.sucesso, letterSpacing: -0.5 },
    resumoDistancia: { fontSize: 13, color: c.textoSecundario },
    botaoIniciar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.primaria,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.lg + 2,
      height: 46,
    },
    botaoEncerrar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: c.perigo,
      borderRadius: RAIO.md,
      paddingHorizontal: ESPACO.lg + 2,
      height: 46,
    },
    botaoEncerrarTexto: { color: "#ffffff", fontSize: 15, fontWeight: "600" },
    botaoSecundario: {
      width: 46,
      height: 46,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
      alignItems: "center",
      justifyContent: "center",
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: ESPACO.md,
      height: 32,
      borderRadius: RAIO.pilula,
      borderWidth: 1,
      borderColor: c.bordaForte,
      marginRight: ESPACO.sm,
    },
    chipAtivo: { backgroundColor: c.primariaSuave, borderColor: c.link },
    chipTexto: { fontSize: 13, fontWeight: "500", color: c.textoSecundario },
    chipTextoAtivo: { color: c.link, fontWeight: "600" },
    ocorrenciasCaixa: {
      marginTop: ESPACO.md,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      paddingVertical: ESPACO.sm + 2,
      paddingHorizontal: ESPACO.md,
      gap: ESPACO.xs,
    },
    ocorrenciasEvitadas: { backgroundColor: c.avisoSuave, borderColor: c.aviso + "40" },
    ocorrenciasNaRota: { backgroundColor: c.perigoSuave, borderColor: c.perigo + "40" },
    ocorrenciasTitulo: { flexDirection: "row", alignItems: "center", gap: 6 },
    ocorrenciasTituloTexto: { fontSize: 13, fontWeight: "700", flex: 1 },
    ocorrenciaItem: { paddingLeft: ESPACO.xs },
    ocorrenciasTexto: { fontSize: 13, color: c.texto },
    ocorrenciaDetalhe: { fontSize: 11, color: c.textoSecundario, marginTop: 1, paddingLeft: ESPACO.md },
  });
