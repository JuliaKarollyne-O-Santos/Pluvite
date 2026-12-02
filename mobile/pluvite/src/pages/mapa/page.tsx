// MAPA (aba): os 39 municípios do Vale coloridos pela situação de cada um, igual ao Mapa do site
// (web/app/Mapa/page.tsx). Mesma regra de risco (lib/riscoMapa.ts, cópia da do site): ocorrências
// ativas do Feed + chuva da WeatherAPI (intensidade e acumulado em 24h).
// - Card do Vale: ocorrências ativas, críticas e cidades afetadas + legenda dos níveis
// - Municípios monitorados: lista com busca (bottom sheet)
// - Card da cidade: situação, clima agora, próximas horas e ocorrências recentes

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import {
  CircleAlert,
  CircleCheckBig,
  Clock,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  Sun,
  Thermometer,
  TriangleAlert,
  Wind,
  X,
} from "lucide-react-native";

import Cabecalho from "../../components/Cabecalho";
import MapaVale, { type EstadoMapaVale } from "../../components/MapaVale";
import SeletorOpcoes from "../../components/SeletorOpcoes";
import { useEstilos, useTema } from "../../context/TemaContext";
import { WEATHER_API_KEY } from "../../lib/configuracao";
import { CENTRO_MUNICIPIO, MUNICIPIOS, normalizar, type StatusOcorrencia } from "../../lib/constantes";
import {
  GRAVIDADE_POR_TIPO,
  NIVEIS_MAPA,
  STATUS_INATIVO,
  analisarChuva,
  cidadeDaOcorrencia,
  motivoDaChuva,
  nivelNoMapa,
  riscoDaChuva,
  situacaoDaCidade,
  type ContagemGravidade,
  type NivelMapa,
  type PrevisaoWeatherApi,
} from "../../lib/riscoMapa";
import { ESPACO, RAIO, SOMBRA_FLUTUANTE, TIPO, type Paleta } from "../../lib/tema";
import { supabase } from "../lib/supabase";

interface OcorrenciaMapa {
  id: string;
  tipo: string;
  cidade: string;
  bairro: string | null;
  status: string;
  criado_em: string;
}

// Campos extras do forecast.json usados no card da cidade
type Previsao = PrevisaoWeatherApi & {
  current: {
    temp_c?: number;
    feelslike_c?: number;
    humidity?: number;
    wind_kph?: number;
    uv?: number;
    last_updated?: string;
  };
  forecast: {
    forecastday: {
      day?: { maxtemp_c: number; mintemp_c: number; daily_chance_of_rain: number };
      hour: { time: string; precip_mm?: number; chance_of_rain?: number; is_day?: number }[];
    }[];
  };
};

const VALIDADE_CLIMA_MS = 10 * 60 * 1000; // renova a previsão das cidades a cada 10 min
const SEM_OCORRENCIAS: ContagemGravidade = { critico: 0, medio: 0, baixo: 0 };

// Pelas coordenadas do município (evita cidades homônimas de outros estados na WeatherAPI)
async function buscarClimaCidade(cidade: string): Promise<Previsao> {
  const centro = CENTRO_MUNICIPIO[cidade as keyof typeof CENTRO_MUNICIPIO];
  const q = centro ? `${centro[0]},${centro[1]}` : `${cidade}, São Paulo, Brazil`;
  const resposta = await fetch(
    `https://api.weatherapi.com/v1/forecast.json?key=${WEATHER_API_KEY}&q=${encodeURIComponent(q)}&days=2&aqi=no&alerts=no&lang=pt`,
  );
  if (!resposta.ok) throw new Error(`Sem dados de clima para ${cidade}`);
  return resposta.json();
}

const plural = (n: number, singular: string, pluralTxt: string) => `${n} ${n === 1 ? singular : pluralTxt}`;

const tempoRelativo = (iso: string) => {
  const minutos = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutos < 1) return "agora mesmo";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `há ${dias} ${dias === 1 ? "dia" : "dias"}`;
};

export default function Mapa() {
  const navigation = useNavigation();
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  const [ocorrencias, setOcorrencias] = useState<OcorrenciaMapa[]>([]);
  const [carregandoOcorrencias, setCarregandoOcorrencias] = useState(true);
  // Previsão por cidade (chave: nome normalizado). dados null = a consulta falhou
  const [clima, setClima] = useState<Record<string, { dados: Previsao | null; ts: number }>>({});
  const [cidadeAberta, setCidadeAberta] = useState<string | null>(null);

  // OCORRÊNCIAS DO FEED + TEMPO REAL (mesma tabela do Feed)
  useEffect(() => {
    const carregar = async () => {
      const { data, error } = await supabase
        .from("ocorrencias")
        .select("id, tipo, cidade, bairro, status, criado_em");
      if (error) console.error("[mapa] Erro ao carregar ocorrências:", error.message);
      else setOcorrencias((data as OcorrenciaMapa[]) ?? []);
      setCarregandoOcorrencias(false);
    };
    void carregar();
    const canal = supabase
      .channel("canal-ocorrencias-mapa-app")
      .on("postgres_changes", { event: "*", schema: "public", table: "ocorrencias" }, () => void carregar())
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, []);

  // PREVISÃO DAS 39 CIDADES (cores do mapa), renovada a cada 10 min
  useEffect(() => {
    let cancelado = false;
    const carregarVale = () => {
      for (const cidade of MUNICIPIOS) {
        buscarClimaCidade(cidade)
          .then((dados) => ({ dados, ts: Date.now() }))
          .catch(() => ({ dados: null, ts: Date.now() }))
          .then((entrada) => {
            if (!cancelado) setClima((anterior) => ({ ...anterior, [normalizar(cidade)]: entrada }));
          });
      }
    };
    carregarVale();
    const intervalo = setInterval(carregarVale, VALIDADE_CLIMA_MS);
    return () => {
      cancelado = true;
      clearInterval(intervalo);
    };
  }, []);

  // ───── RESUMO DO VALE E NÍVEL DE CADA CIDADE (mesma conta do site) ─────
  const ativasVale = useMemo(() => ocorrencias.filter((oc) => oc.status !== STATUS_INATIVO), [ocorrencias]);
  const criticasVale = ativasVale.filter((oc) => (GRAVIDADE_POR_TIPO[oc.tipo] ?? "baixo") === "critico").length;
  const cidadesAfetadas = new Set(ativasVale.map((oc) => normalizar(cidadeDaOcorrencia(oc)))).size;

  const ativasPorCidade = useMemo(() => {
    const mapa: Record<string, ContagemGravidade> = {};
    for (const oc of ativasVale) {
      const chave = normalizar(cidadeDaOcorrencia(oc));
      mapa[chave] ??= { critico: 0, medio: 0, baixo: 0 };
      mapa[chave][GRAVIDADE_POR_TIPO[oc.tipo] ?? "baixo"]++;
    }
    return mapa;
  }, [ativasVale]);

  const niveis = useMemo(() => {
    const resultado: Record<string, NivelMapa> = {};
    if (carregandoOcorrencias) return resultado;
    for (const [chave, entrada] of Object.entries(clima)) {
      resultado[chave] = nivelNoMapa(ativasPorCidade[chave] ?? SEM_OCORRENCIAS, riscoDaChuva(analisarChuva(entrada.dados)));
    }
    return resultado;
  }, [clima, ativasPorCidade, carregandoOcorrencias]);

  const estadoMapa = useMemo<EstadoMapaVale>(() => ({ niveis, selecionada: cidadeAberta }), [niveis, cidadeAberta]);

  const opcoesCidades = useMemo(
    () =>
      MUNICIPIOS.map((nome) => {
        const ativas = ativasVale.filter((oc) => normalizar(cidadeDaOcorrencia(oc)) === normalizar(nome)).length;
        return { valor: nome, rotulo: ativas > 0 ? `${nome} · ${plural(ativas, "ativa", "ativas")}` : nome };
      }),
    [ativasVale],
  );

  const abrirCidade = useCallback((nome: string) => setCidadeAberta(nome), []);
  const valor = (n: number) => (carregandoOcorrencias ? "–" : String(n));

  return (
    <View style={styles.container}>
      <Cabecalho />
      <View style={{ flex: 1 }}>
        <MapaVale estado={estadoMapa} aoEscolherCidade={abrirCidade} />

        {/* RESUMO DO VALE + LEGENDA + MUNICÍPIOS (some com o card da cidade aberto) */}
        {!cidadeAberta && (
          <View style={styles.gaveta}>
            <View style={styles.cardVale}>
              <View style={styles.valeTopo}>
                <Text style={styles.valeRotulo}>VALE DO PARAÍBA · AGORA</Text>
                <View style={styles.valeNumeros}>
                  {[
                    { rotulo: "Ativas", n: ativasVale.length },
                    { rotulo: "Críticas", n: criticasVale },
                    { rotulo: "Cidades", n: cidadesAfetadas },
                  ].map((item, i) => (
                    <View key={item.rotulo} style={[styles.valeItem, i > 0 && styles.valeItemDivisor]}>
                      <Text style={styles.valeNumero}>{valor(item.n)}</Text>
                      <Text style={styles.valeItemRotulo}>{item.rotulo}</Text>
                    </View>
                  ))}
                </View>
              </View>
              <View style={styles.legenda}>
                <Text style={styles.legendaTitulo}>Nível de risco no mapa</Text>
                <View style={styles.legendaItens}>
                  {NIVEIS_MAPA.map((n) => (
                    <View key={n.nivel} style={styles.legendaItem}>
                      <View style={[styles.legendaCor, { backgroundColor: n.cor }]} />
                      <Text style={styles.legendaTexto}>{n.rotulo}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.cardMunicipios}>
              <SeletorOpcoes
                titulo={`Municípios monitorados (${MUNICIPIOS.length})`}
                opcoes={opcoesCidades}
                valor=""
                aoSelecionar={abrirCidade}
                placeholder={`${MUNICIPIOS.length} cidades · toque para escolher`}
                icone={<MapPin size={15} color={cores.textoTerciario} />}
                comBusca
              />
            </View>
          </View>
        )}

        {cidadeAberta && (
          <CardCidade
            cidade={cidadeAberta}
            previsao={clima[normalizar(cidadeAberta)]}
            ocorrencias={ocorrencias}
            carregandoOcorrencias={carregandoOcorrencias}
            aoFechar={() => setCidadeAberta(null)}
            aoVerFeed={() => navigation.navigate("Feed" as never)}
          />
        )}
      </View>
    </View>
  );
}

// ───── CARD DA CIDADE (declarado fora do componente da tela: não remonta a cada render) ─────
function CardCidade({
  cidade,
  previsao,
  ocorrencias,
  carregandoOcorrencias,
  aoFechar,
  aoVerFeed,
}: {
  cidade: string;
  previsao: { dados: Previsao | null; ts: number } | undefined;
  ocorrencias: OcorrenciaMapa[];
  carregandoOcorrencias: boolean;
  aoFechar: () => void;
  aoVerFeed: () => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const dados = previsao?.dados ?? null;

  const chuva = analisarChuva(dados);
  const daCidade = ocorrencias
    .filter((oc) => normalizar(cidadeDaOcorrencia(oc)) === normalizar(cidade))
    .sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime());
  const ativas = { critico: 0, medio: 0, baixo: 0 };
  let resolvidas = 0;
  for (const oc of daCidade) {
    if (oc.status === STATUS_INATIVO) resolvidas++;
    else ativas[GRAVIDADE_POR_TIPO[oc.tipo] ?? "baixo"]++;
  }
  const totalAtivas = ativas.critico + ativas.medio + ativas.baixo;
  const nivel = situacaoDaCidade(ativas, riscoDaChuva(chuva));

  // Mesmas mensagens do card "Situação" do site
  const sufixo = resolvidas > 0 ? ` ${plural(resolvidas, "ocorrência já resolvida", "ocorrências já resolvidas")}.` : "";
  const motivoChuva = motivoDaChuva(chuva, cidade);
  let mensagem = `Nenhum alerta ativo para ${cidade} no momento.${sufixo}`;
  if (nivel === "critico") {
    mensagem =
      ativas.critico > 0
        ? `${plural(ativas.critico, "alerta crítico ativo", "alertas críticos ativos")} em ${cidade}.${sufixo}`
        : motivoChuva;
  } else if (nivel === "atencao") {
    mensagem =
      ativas.medio > 0
        ? `${plural(ativas.medio, "alerta de gravidade média ativo", "alertas de gravidade média ativos")} em ${cidade}. Fique atento.${sufixo}`
        : motivoChuva;
  } else if (ativas.baixo > 0) {
    mensagem = `Apenas ${plural(ativas.baixo, "alerta de baixa gravidade ativo", "alertas de baixa gravidade ativos")} em ${cidade}.${sufixo}`;
  }

  const situacao = {
    critico: { Icone: TriangleAlert, titulo: "Situação crítica", cor: cores.perigo, fundo: cores.perigoSuave },
    atencao: { Icone: CircleAlert, titulo: "Situação de atenção", cor: cores.aviso, fundo: cores.avisoSuave },
    tranquilo: { Icone: CircleCheckBig, titulo: "Situação tranquila", cor: cores.sucesso, fundo: cores.sucessoSuave },
  }[nivel];

  const atual = dados?.current;
  const hoje = dados?.forecast?.forecastday?.[0]?.day;
  const atualizadoAs = atual?.last_updated?.split(" ")[1];

  return (
    <View style={styles.cardCidade}>
      <View style={styles.cidadeTopo}>
        <View style={{ flex: 1 }}>
          <Text style={styles.cidadeRotulo}>Município monitorado</Text>
          <Text style={styles.cidadeNome}>{cidade}</Text>
          {atualizadoAs && (
            <View style={styles.linhaPequena}>
              <Clock size={12} color={cores.textoSecundario} />
              <Text style={styles.textoPequeno}>Clima atualizado às {atualizadoAs}</Text>
            </View>
          )}
        </View>
        <TouchableOpacity onPress={aoFechar} style={styles.botaoFechar} accessibilityLabel="Fechar">
          <X size={18} color={cores.textoSecundario} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: ESPACO.lg }} showsVerticalScrollIndicator={false}>
        {/* SITUAÇÃO */}
        <View style={[styles.situacao, { backgroundColor: situacao.fundo, borderColor: situacao.cor + "40" }]}>
          <View style={styles.linhaPequena}>
            <situacao.Icone size={16} color={situacao.cor} />
            <Text style={[styles.situacaoTitulo, { color: situacao.cor }]}>{situacao.titulo}</Text>
          </View>
          <Text style={styles.situacaoTexto}>{carregandoOcorrencias ? "Carregando ocorrências..." : mensagem}</Text>
        </View>

        {/* CLIMA AGORA */}
        <Text style={styles.secao}>Clima agora</Text>
        {dados && atual ? (
          <>
            <View style={styles.climaLinha}>
              <View>
                <Text style={styles.temperatura}>{atual.temp_c?.toFixed(1)}°</Text>
                <Text style={styles.textoPequeno}>
                  {dados.current.condition.text}
                  {atual.feelslike_c !== undefined && ` · sensação de ${atual.feelslike_c.toFixed(0)}°`}
                </Text>
              </View>
              {hoje && (
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.textoPequeno}>
                    Máx. {Math.round(hoje.maxtemp_c)}° · Mín. {Math.round(hoje.mintemp_c)}°
                  </Text>
                  <Text style={styles.textoPequeno}>Chuva hoje: {hoje.daily_chance_of_rain}%</Text>
                </View>
              )}
            </View>
            <View style={styles.metricas}>
              {[
                { Icone: Droplets, valor: `${atual.humidity ?? "–"}%`, rotulo: "Umidade" },
                { Icone: CloudRain, valor: `${chuva.total.toFixed(1)} mm`, rotulo: "Chuva 24h" },
                { Icone: Wind, valor: `${atual.wind_kph?.toFixed(0) ?? "–"} km/h`, rotulo: "Vento" },
                { Icone: Sun, valor: String(atual.uv ?? "–"), rotulo: "Índice UV" },
              ].map((m) => (
                <View key={m.rotulo} style={styles.metrica}>
                  <m.Icone size={15} color={cores.link} />
                  <Text style={styles.metricaValor} numberOfLines={1}>
                    {m.valor}
                  </Text>
                  <Text style={styles.metricaRotulo} numberOfLines={1}>
                    {m.rotulo}
                  </Text>
                </View>
              ))}
            </View>
            <View style={[styles.linhaPequena, { marginTop: ESPACO.sm }]}>
              <Thermometer size={13} color={cores.aviso} />
              <Text style={styles.textoPequeno}>{chuva.linha}</Text>
            </View>
            {chuva.proximasHoras.length > 0 && (
              <View style={styles.horas}>
                {chuva.proximasHoras.map((h) => {
                  const chance = h.chance_of_rain ?? 0;
                  const ehDia = (h as { is_day?: number }).is_day !== 0;
                  const IconeHora = chance >= 60 ? CloudRain : chance >= 30 ? CloudSun : ehDia ? Sun : Moon;
                  return (
                    <View key={h.time} style={styles.hora}>
                      <Text style={styles.metricaRotulo}>{h.time.split(" ")[1]}</Text>
                      <IconeHora size={16} color={chance >= 30 ? cores.link : cores.textoTerciario} />
                      <Text style={styles.metricaValor}>{chance}%</Text>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        ) : (
          <Text style={styles.textoPequeno}>
            {previsao && !previsao.dados ? "Não foi possível carregar o clima desta cidade." : "Carregando dados do clima..."}
          </Text>
        )}

        {/* OCORRÊNCIAS */}
        <View style={styles.ocorrenciasTopo}>
          <Text style={[styles.secao, { marginTop: 0 }]}>Ocorrências registradas</Text>
          {!carregandoOcorrencias && (
            <Text style={styles.textoPequeno}>
              {totalAtivas} ativas · {resolvidas} resolvidas
            </Text>
          )}
        </View>
        {daCidade.length === 0 ? (
          <Text style={styles.textoPequeno}>Nenhuma ocorrência publicada nesta cidade.</Text>
        ) : (
          daCidade.slice(0, 3).map((oc) => {
            const estilo = cores.status[oc.status as StatusOcorrencia] ?? cores.status.Aguardando;
            return (
              <View key={oc.id} style={styles.ocorrencia}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ocorrenciaTipo}>{oc.tipo}</Text>
                  <Text style={styles.textoPequeno} numberOfLines={1}>
                    {[oc.bairro, tempoRelativo(oc.criado_em)].filter(Boolean).join(" · ")}
                  </Text>
                </View>
                <View style={[styles.selo, { backgroundColor: estilo.bg, borderColor: estilo.borda }]}>
                  <Text style={[styles.seloTexto, { color: estilo.texto }]}>{oc.status}</Text>
                </View>
              </View>
            );
          })
        )}
        <TouchableOpacity onPress={aoVerFeed} style={styles.botaoFeed}>
          <Text style={styles.botaoFeedTexto}>Ver ocorrências no Feed</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const criarEstilos = (c: Paleta) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.fundo },

    gaveta: { position: "absolute", left: ESPACO.md, right: ESPACO.md, bottom: ESPACO.md, gap: ESPACO.sm },
    cardVale: { borderRadius: RAIO.lg, overflow: "hidden", backgroundColor: c.superficie, ...SOMBRA_FLUTUANTE },
    valeTopo: { backgroundColor: c.marca, paddingHorizontal: ESPACO.lg, paddingTop: ESPACO.md, paddingBottom: ESPACO.md },
    valeRotulo: { fontSize: 11, fontWeight: "600", letterSpacing: 0.6, color: c.sobreMarcaSuave },
    valeNumeros: { flexDirection: "row", marginTop: ESPACO.sm },
    valeItem: { flex: 1, paddingHorizontal: ESPACO.sm },
    valeItemDivisor: { borderLeftWidth: 1, borderLeftColor: "rgba(255,255,255,0.15)" },
    valeNumero: { fontSize: 22, fontWeight: "700", color: c.sobreMarca },
    valeItemRotulo: { fontSize: 11, color: c.sobreMarcaSuave },
    legenda: { paddingHorizontal: ESPACO.lg, paddingVertical: ESPACO.sm + 2 },
    legendaTitulo: { fontSize: 11, color: c.textoSecundario, marginBottom: 6 },
    legendaItens: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: ESPACO.sm },
    legendaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendaCor: { width: 10, height: 10, borderRadius: 2 },
    legendaTexto: { fontSize: 12, color: c.texto },
    cardMunicipios: {
      borderRadius: RAIO.lg,
      backgroundColor: c.superficie,
      padding: ESPACO.md,
      ...SOMBRA_FLUTUANTE,
    },

    cardCidade: {
      position: "absolute",
      left: ESPACO.md,
      right: ESPACO.md,
      bottom: ESPACO.md,
      maxHeight: "72%",
      borderRadius: RAIO.lg,
      backgroundColor: c.superficie,
      paddingHorizontal: ESPACO.lg,
      paddingTop: ESPACO.md,
      ...SOMBRA_FLUTUANTE,
    },
    cidadeTopo: { flexDirection: "row", alignItems: "flex-start", gap: ESPACO.sm, marginBottom: ESPACO.sm },
    cidadeRotulo: { fontSize: 11, fontWeight: "600", letterSpacing: 0.4, color: c.textoTerciario, textTransform: "uppercase" },
    cidadeNome: { ...TIPO.titulo, fontSize: 20, fontWeight: "700", color: c.texto },
    botaoFechar: { padding: 6, borderRadius: RAIO.pilula, backgroundColor: c.superficieAlt },
    linhaPequena: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
    textoPequeno: { fontSize: 12, color: c.textoSecundario },

    situacao: { borderWidth: 1, borderRadius: RAIO.md, padding: ESPACO.md },
    situacaoTitulo: { fontSize: 14, fontWeight: "700" },
    situacaoTexto: { fontSize: 12, color: c.texto, marginTop: 4, lineHeight: 17 },

    secao: { fontSize: 12, fontWeight: "600", color: c.textoSecundario, marginTop: ESPACO.lg, marginBottom: ESPACO.sm },
    climaLinha: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: ESPACO.sm },
    temperatura: { fontSize: 36, fontWeight: "300", color: c.texto },
    metricas: {
      flexDirection: "row",
      marginTop: ESPACO.md,
      borderWidth: 1,
      borderColor: c.borda,
      borderRadius: RAIO.md,
    },
    metrica: { flex: 1, alignItems: "center", paddingVertical: ESPACO.sm, gap: 2 },
    metricaValor: { fontSize: 12, fontWeight: "600", color: c.texto },
    metricaRotulo: { fontSize: 10, color: c.textoSecundario },
    horas: { flexDirection: "row", justifyContent: "space-between", marginTop: ESPACO.md },
    hora: { alignItems: "center", gap: 3, flex: 1 },

    ocorrenciasTopo: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginTop: ESPACO.lg,
      marginBottom: ESPACO.sm,
    },
    ocorrencia: {
      flexDirection: "row",
      alignItems: "center",
      gap: ESPACO.sm,
      paddingVertical: ESPACO.sm,
      borderTopWidth: 1,
      borderTopColor: c.borda,
    },
    ocorrenciaTipo: { fontSize: 14, fontWeight: "600", color: c.texto },
    selo: { borderWidth: 1, borderRadius: RAIO.pilula, paddingHorizontal: ESPACO.sm, paddingVertical: 2 },
    seloTexto: { fontSize: 11, fontWeight: "600" },
    botaoFeed: {
      marginTop: ESPACO.md,
      alignItems: "center",
      paddingVertical: ESPACO.sm + 2,
      borderRadius: RAIO.md,
      borderWidth: 1,
      borderColor: c.bordaForte,
    },
    botaoFeedTexto: { fontSize: 14, fontWeight: "600", color: c.link },
  });
