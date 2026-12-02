import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import {
  ChevronRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Info,
  MapPin,
  Search,
  Sun,
  Thermometer,
  Wind,
  type LucideIcon,
} from "lucide-react-native";

import Cabecalho from "../../components/Cabecalho";
import BotaoAjudaWhatsApp from "../../components/BotaoAjudaWhatsApp";
// Alerta de emergencia: card em destaque + modal na tela inicial
import { useAlerta } from "../../context/AlertaContext";
import AlertaDestaqueCard from "../../components/AlertaDestaqueCard";
import AlertaEmergenciaModal from "../../components/AlertaEmergenciaModal";
import { CENTRO_MUNICIPIO, MUNICIPIOS, normalizar, type Municipio } from "../../lib/constantes";
import { distanciaMetros, type Coordenada } from "../../lib/geo";
import { useEstilos, useTema } from "../../context/TemaContext";
import { ESPACO, RAIO, TIPO, type Paleta } from "../../lib/tema";

interface DadosClima {
  temperatura: number;
  tempMax: number;
  tempMin: number;
  chuva: number;
  sensacao: number;
  vento: number;
  umidade: number;
  codigo: number;
  cidade: string;
}

interface PrevisaoDia {
  dia: string;
  max: number;
  min: number;
  chuva: number;
  codigo: number;
}

interface CidadeProxima {
  nome: Municipio;
  temp: number;
  codigo: number;
}

interface RespostaOpenMeteo {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation_probability?: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
    precipitation_probability_max: number[];
  };
}

const CIDADE_PADRAO: Municipio = "Taubaté";
const DIAS_PREVISAO = 6;

// Ícone (traço, mesma família do resto do app) para o weathercode da Open-Meteo
function iconeClima(codigo: number): LucideIcon {
  if (codigo === 0) return Sun;
  if (codigo <= 2) return CloudSun;
  if (codigo === 3) return Cloud;
  if (codigo <= 49) return CloudFog;
  if (codigo <= 69) return CloudRain;
  if (codigo <= 79) return CloudSnow;
  if (codigo <= 82) return CloudRain;
  if (codigo <= 99) return CloudLightning;
  return CloudSun;
}

// "Sex., 27 de nov." — só a primeira letra em maiúscula
function dataCurta(data: Date) {
  const texto = data.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function getCondicaoTexto(codigo: number) {
  if (codigo === 0) return "Céu limpo";
  if (codigo <= 3) return "Parcialmente nublado";
  if (codigo <= 49) return "Nevoeiro";
  if (codigo <= 69) return "Chuvoso";
  if (codigo <= 79) return "Neve";
  if (codigo <= 99) return "Tempestade";
  return "Indefinido";
}

function getDiaSemana(dataStr: string) {
  const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  // "2026-11-12" é lido como UTC; meio-dia evita cair no dia anterior no fuso de SP
  return dias[new Date(`${dataStr}T12:00:00`).getDay()];
}

// Busca o clima para uma latitude/longitude
async function buscarClima([lat, lon]: Coordenada): Promise<RespostaOpenMeteo> {
  const resposta = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=America%2FSao_Paulo`,
  );
  if (!resposta.ok) throw new Error(`Open-Meteo HTTP ${resposta.status}`);
  return resposta.json();
}

/** Coordenadas: municípios do Vale usam o centro conhecido; fora dele, geocodifica. */
async function localizarCidade(nome: string): Promise<{ nome: string; coordenada: Coordenada } | null> {
  const municipio = MUNICIPIOS.find((m) => normalizar(m) === normalizar(nome));
  if (municipio) return { nome: municipio, coordenada: CENTRO_MUNICIPIO[municipio] };

  const resposta = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nome)}&count=1&language=pt&format=json&countryCode=BR`,
  );
  const dados = (await resposta.json()) as {
    results?: { name: string; latitude: number; longitude: number }[];
  };
  const local = dados.results?.[0];
  return local ? { nome: local.name, coordenada: [local.latitude, local.longitude] } : null;
}

/** As 3 sedes do Vale mais próximas de um ponto */
function municipiosProximos(coordenada: Coordenada, excluir: string): Municipio[] {
  return MUNICIPIOS.filter((m) => normalizar(m) !== normalizar(excluir))
    .map((m) => ({ m, d: distanciaMetros(coordenada, CENTRO_MUNICIPIO[m]) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map(({ m }) => m);
}

export default function Clima() {
  // Alerta vindo do push, do WebSocket ou da consulta feita ao abrir o app
  const { alerta, ultimoAlerta, dispensar, reabrir, municipioAlertas } = useAlerta();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const navigation = useNavigation();

  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [cidadeAtual, setCidadeAtual] = useState<string>(CIDADE_PADRAO);
  const [dadosClima, setDadosClima] = useState<DadosClima | null>(null);
  const [previsao, setPrevisao] = useState<PrevisaoDia[]>([]);
  const [cidadesProximas, setCidadesProximas] = useState<CidadeProxima[]>([]);

  // CARREGAMENTO DO CLIMA DA CIDADE
  const carregarCidade = useCallback(async (nomeCidade: string) => {
    setCarregando(true);
    setErro(null);
    try {
      const local = await localizarCidade(nomeCidade);
      if (!local) {
        Alert.alert("Clima", "Cidade não encontrada.");
        return;
      }

      const clima = await buscarClima(local.coordenada);
      setDadosClima({
        temperatura: Math.round(clima.current.temperature_2m),
        tempMax: Math.round(clima.daily.temperature_2m_max[0]),
        tempMin: Math.round(clima.daily.temperature_2m_min[0]),
        chuva: clima.current.precipitation_probability ?? clima.daily.precipitation_probability_max[0] ?? 0,
        sensacao: Math.round(clima.current.apparent_temperature),
        vento: Math.round(clima.current.wind_speed_10m),
        umidade: clima.current.relative_humidity_2m,
        codigo: clima.current.weather_code,
        cidade: local.nome,
      });

      setPrevisao(
        clima.daily.time.slice(1, DIAS_PREVISAO + 1).map((data, i) => ({
          dia: getDiaSemana(data),
          max: Math.round(clima.daily.temperature_2m_max[i + 1]),
          min: Math.round(clima.daily.temperature_2m_min[i + 1]),
          chuva: clima.daily.precipitation_probability_max[i + 1] ?? 0,
          codigo: clima.daily.weather_code[i + 1],
        })),
      );
      setCidadeAtual(local.nome);

      // CIDADES PRÓXIMAS (em paralelo; uma falha não derruba as outras)
      const vizinhas = municipiosProximos(local.coordenada, local.nome);
      const resultados = await Promise.allSettled(
        vizinhas.map(async (nome) => {
          const dados = await buscarClima(CENTRO_MUNICIPIO[nome]);
          return {
            nome,
            temp: Math.round(dados.current.temperature_2m),
            codigo: dados.current.weather_code,
          };
        }),
      );
      setCidadesProximas(resultados.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    } catch (erroClima) {
      console.error("Erro ao carregar o clima:", erroClima);
      setErro("Não foi possível carregar o clima. Verifique sua conexão.");
    } finally {
      setCarregando(false);
    }
  }, []);

  // Abre na cidade dos alertas do perfil (ou Taubaté)
  useEffect(() => {
    void carregarCidade(municipioAlertas || CIDADE_PADRAO);
  }, [municipioAlertas, carregarCidade]);

  const handleBuscar = () => {
    if (!busca.trim()) return;
    void carregarCidade(busca.trim());
    setBusca("");
  };

  const handleAtualizar = async () => {
    setAtualizando(true);
    await carregarCidade(cidadeAtual);
    setAtualizando(false);
  };

  const hoje = new Date();
  const IconeAtual = dadosClima ? iconeClima(dadosClima.codigo) : CloudSun;
  // Faixa de temperatura da semana, para as barras mín–máx da previsão
  const menorMin = previsao.length ? Math.min(...previsao.map((d) => d.min)) : 0;
  const maiorMax = previsao.length ? Math.max(...previsao.map((d) => d.max)) : 1;
  const amplitude = Math.max(1, maiorMax - menorMin);

  return (
    <View style={styles.container}>
      <Cabecalho />

      {carregando && !dadosClima ? (
        <View style={styles.carregando}>
          <ActivityIndicator size="large" color={cores.primaria} />
          <Text style={styles.carregandoTexto}>Carregando previsão</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.rolagem}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={handleAtualizar}
              colors={[cores.primaria]}
              progressBackgroundColor={cores.superficie}
            />
          }
          keyboardShouldPersistTaps="handled"
        >
          {/* Emergência em andamento — fica no topo enquanto o alerta vale */}
          <AlertaDestaqueCard alerta={ultimoAlerta} aoTocar={reabrir} />

          {!municipioAlertas && (
            <TouchableOpacity
              style={styles.aviso}
              onPress={() => navigation.navigate("Perfil" as never)}
              accessibilityRole="button"
            >
              <Info size={18} color={cores.link} />
              <View style={{ flex: 1 }}>
                <Text style={styles.avisoTitulo}>Ative os alertas da sua cidade</Text>
                <Text style={styles.avisoTexto}>Escolha o município em Perfil › Notificações.</Text>
              </View>
              <ChevronRight size={18} color={cores.textoTerciario} />
            </TouchableOpacity>
          )}

          {/* BUSCA */}
          <View style={styles.busca}>
            <Search size={18} color={cores.textoTerciario} />
            <TextInput
              style={styles.buscaInput}
              placeholder="Buscar cidade"
              placeholderTextColor={cores.textoTerciario}
              value={busca}
              onChangeText={setBusca}
              onSubmitEditing={handleBuscar}
              returnKeyType="search"
            />
            {carregando && <ActivityIndicator size="small" color={cores.primaria} />}
          </View>

          {erro && <Text style={styles.erro}>{erro}</Text>}

          {dadosClima && (
            <>
              {/* AGORA */}
              <View style={styles.card}>
                <View style={styles.agoraTopo}>
                  <MapPin size={15} color={cores.textoSecundario} />
                  <Text style={styles.agoraCidade} numberOfLines={1}>
                    {dadosClima.cidade}
                  </Text>
                  <Text style={styles.agoraData}>
                    {dataCurta(hoje)}
                  </Text>
                </View>
                <View style={styles.agoraCentro}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.agoraTemperatura}>{dadosClima.temperatura}°</Text>
                    <Text style={styles.agoraCondicao}>{getCondicaoTexto(dadosClima.codigo)}</Text>
                    <Text style={styles.agoraMinMax}>
                      Máx. {dadosClima.tempMax}° · Mín. {dadosClima.tempMin}°
                    </Text>
                  </View>
                  <IconeAtual size={72} color={cores.link} strokeWidth={1.4} />
                </View>

                {/* DETALHES */}
                <View style={styles.detalhes}>
                  {[
                    { rotulo: "Chuva", valor: `${dadosClima.chuva}%`, Icone: CloudRain },
                    { rotulo: "Sensação", valor: `${dadosClima.sensacao}°`, Icone: Thermometer },
                    { rotulo: "Vento", valor: `${dadosClima.vento} km/h`, Icone: Wind },
                    { rotulo: "Umidade", valor: `${dadosClima.umidade}%`, Icone: Droplets },
                  ].map(({ rotulo, valor, Icone }) => (
                    <View key={rotulo} style={styles.detalhe}>
                      <Icone size={16} color={cores.textoTerciario} />
                      <Text style={styles.detalheValor}>{valor}</Text>
                      <Text style={styles.detalheRotulo}>{rotulo}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* PRÓXIMOS DIAS */}
              <Text style={styles.secaoTitulo}>Próximos {previsao.length} dias</Text>
              <View style={[styles.card, styles.cardLista]}>
                {previsao.map((dia, indice) => {
                  const IconeDia = iconeClima(dia.codigo);
                  return (
                    <View key={dia.dia + dia.max} style={[styles.diaLinha, indice > 0 && styles.divisor]}>
                      <Text style={styles.diaNome} numberOfLines={1}>{dia.dia}</Text>
                      <IconeDia size={20} color={cores.textoSecundario} strokeWidth={1.6} />
                      <Text style={[styles.diaChuva, dia.chuva < 30 && { color: cores.textoTerciario }]} numberOfLines={1}>
                        {dia.chuva}%
                      </Text>
                      <Text style={styles.diaMin} numberOfLines={1}>{dia.min}°</Text>
                      <View style={styles.faixa}>
                        <View
                          style={[
                            styles.faixaPreenchida,
                            {
                              left: `${((dia.min - menorMin) / amplitude) * 100}%`,
                              right: `${((maiorMax - dia.max) / amplitude) * 100}%`,
                            },
                          ]}
                        />
                      </View>
                      <Text style={styles.diaMax} numberOfLines={1}>{dia.max}°</Text>
                    </View>
                  );
                })}
              </View>

              {/* CIDADES PRÓXIMAS */}
              {cidadesProximas.length > 0 && (
                <>
                  <Text style={styles.secaoTitulo}>Cidades próximas</Text>
                  <View style={[styles.card, styles.cardLista]}>
                    {cidadesProximas.map((c, indice) => {
                      const IconeCidade = iconeClima(c.codigo);
                      return (
                        <TouchableOpacity
                          key={c.nome}
                          style={[styles.proxima, indice > 0 && styles.divisor]}
                          onPress={() => carregarCidade(c.nome)}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.proximaNome}>{c.nome}</Text>
                            <Text style={styles.proximaCondicao}>{getCondicaoTexto(c.codigo)}</Text>
                          </View>
                          <IconeCidade size={20} color={cores.textoSecundario} strokeWidth={1.6} />
                          <Text style={styles.proximaTemp} numberOfLines={1}>{c.temp}°</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {/* ALERTAS PELO WHATSAPP */}
              <View style={[styles.card, styles.whatsapp]}>
                <BotaoAjudaWhatsApp variante="destaque" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.whatsappTitulo}>Alertas pelo WhatsApp</Text>
                  <Text style={styles.whatsappTexto}>
                    Receba os avisos de risco da sua cidade sem precisar abrir o app.
                  </Text>
                </View>
              </View>

              <Text style={styles.fonte}>Dados: Open-Meteo · puxe a tela para atualizar</Text>
            </>
          )}
        </ScrollView>
      )}

      {/* Modal com o resumo da emergência */}
      <AlertaEmergenciaModal alerta={alerta} aoFechar={dispensar} />
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },
    carregando: { flex: 1, alignItems: "center", justifyContent: "center", gap: ESPACO.md },
    carregandoTexto: { ...TIPO.legenda, color: c.textoSecundario },
    rolagem: { padding: ESPACO.lg, paddingBottom: ESPACO.xxl },

    aviso: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.md,
      backgroundColor: c.primariaSuave,
      borderRadius: RAIO.lg,
      padding: ESPACO.md,
      marginBottom: ESPACO.md,
    },
    avisoTitulo: { ...TIPO.corpoForte, fontSize: 14, color: c.texto },
    avisoTexto: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 1 },

    busca: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      height: 44,
      backgroundColor: c.superficie,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.borda,
      paddingHorizontal: ESPACO.md,
      marginBottom: ESPACO.md,
    },
    buscaInput: { flex: 1, fontSize: 15, color: c.texto, paddingVertical: 0 },
    erro: {
      backgroundColor: c.perigoSuave,
      color: c.perigo,
      ...TIPO.legenda,
      padding: ESPACO.md,
      borderRadius: RAIO.md,
      marginBottom: ESPACO.md,
    },

    card: {
      backgroundColor: c.superficie,
      borderRadius: RAIO.lg,
      borderWidth: 1,
      borderColor: c.borda,
      padding: ESPACO.lg,
      marginBottom: ESPACO.lg,
    },
    cardLista: { paddingVertical: ESPACO.xs },
    secaoTitulo: { ...TIPO.secao, color: c.texto, marginBottom: ESPACO.sm, marginLeft: 2 },
    divisor: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.borda },

    agoraTopo: { flexDirection: "row", alignItems: "center", gap: 6 },
    agoraCidade: { ...TIPO.corpoForte, color: c.texto, flexShrink: 1 },
    agoraData: { ...TIPO.legenda, color: c.textoTerciario, marginLeft: "auto" },
    agoraCentro: { flexDirection: "row", alignItems: "center", marginTop: ESPACO.sm },
    agoraTemperatura: { fontSize: 64, fontWeight: "300", color: c.texto, letterSpacing: -2, lineHeight: 72 },
    agoraCondicao: { ...TIPO.corpoForte, color: c.texto },
    agoraMinMax: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 2 },

    detalhes: {
      flexDirection: "row",
      marginTop: ESPACO.lg,
      paddingTop: ESPACO.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.borda,
    },
    detalhe: { flex: 1, alignItems: "center", gap: 3 },
    detalheValor: { ...TIPO.corpoForte, fontSize: 14, color: c.texto },
    detalheRotulo: { fontSize: 11, color: c.textoTerciario },

    diaLinha: { flexDirection: "row", alignItems: "center", gap: ESPACO.sm + 2, minHeight: 48, paddingVertical: ESPACO.xs },
    diaNome: { ...TIPO.corpoForte, fontSize: 14, color: c.texto, minWidth: 40 },
    diaChuva: { fontSize: 12, fontWeight: "500", color: c.link, minWidth: 40 },
    diaMin: { fontSize: 14, color: c.textoTerciario, minWidth: 30, textAlign: "right" },
    faixa: { flex: 1, minWidth: 40, height: 4, borderRadius: 2, backgroundColor: c.superficieAlt },
    faixaPreenchida: { position: "absolute", top: 0, bottom: 0, borderRadius: 2, backgroundColor: c.link },
    diaMax: { fontSize: 14, fontWeight: "600", color: c.texto, minWidth: 30 },

    proxima: { flexDirection: "row", alignItems: "center", gap: ESPACO.md, minHeight: 56, paddingVertical: ESPACO.sm },
    proximaNome: { ...TIPO.corpoForte, fontSize: 14, color: c.texto },
    proximaCondicao: { ...TIPO.legenda, fontSize: 12, color: c.textoTerciario, marginTop: 1 },
    proximaTemp: { fontSize: 16, fontWeight: "600", color: c.texto, minWidth: 36, textAlign: "right" },

    whatsapp: { flexDirection: "row", alignItems: "center", gap: ESPACO.lg },
    whatsappTitulo: { ...TIPO.corpoForte, color: c.texto },
    whatsappTexto: { ...TIPO.legenda, color: c.textoSecundario, marginTop: 2 },
    fonte: { fontSize: 11, color: c.textoTerciario, textAlign: "center", marginTop: -ESPACO.xs },
  });
