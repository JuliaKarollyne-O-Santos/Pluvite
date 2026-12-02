// MAPA DO VALE (aba Mapa): os 39 municípios coloridos pelo nível de risco, igual ao Mapa do site
// (web/app/components/MapaValeComponent.tsx). Leaflet dentro de uma WebView, como o mapa das Rotas.
// Os contornos (GeoJSON de ~4,6 MB) são baixados pela própria WebView do site publicado
// (SITE_PLUVITE/map.json), sem passar pela ponte do React Native.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

import { SITE_PLUVITE } from "../lib/configuracao";
import { COR_NIVEL_MAPA, type NivelMapa } from "../lib/riscoMapa";

export interface EstadoMapaVale {
  /** Nível de cada cidade (chave: nome normalizado). Sem entrada = ainda carregando (cinza). */
  niveis: Record<string, NivelMapa>;
  /** Cidade destacada (borda branca grossa) e centralizada */
  selecionada: string | null;
}

const montarHtml = () => `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #mapa { margin: 0; padding: 0; height: 100%; width: 100%; background: #0f172a; }
  .marcador { background: none !important; border: none !important; filter: drop-shadow(0 3px 5px rgba(0,0,0,.6)); }
  .aviso { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #fff; font: 14px sans-serif; z-index: 999; pointer-events: none; }
</style>
</head><body><div id="mapa"></div><div class="aviso" id="aviso">Carregando o mapa do Vale...</div>
<script>
  var CORES = ${JSON.stringify(COR_NIVEL_MAPA)};
  var COR_CARREGANDO = '#475569';
  var mapa = L.map('mapa', { zoomControl: false, attributionControl: true }).setView([-23.2, -45.2], 8);
  // Satélite, igual ao Mapa do site
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18, attribution: '© Esri'
  }).addTo(mapa);

  var estado = { niveis: {}, selecionada: null };
  var camadaGeo = null;
  var marcadores = L.layerGroup().addTo(mapa);
  var centros = {}; // nome normalizado → [lat, lng]
  var nomes = {};   // nome normalizado → nome do GeoJSON

  function normalizar(t) {
    return (t || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().trim();
  }
  function nomeDa(f) {
    var p = f.properties || {};
    return p.NM_MUN || p.name || p.NM_MUNICIPIO || '';
  }
  function corDa(nome) {
    var nivel = estado.niveis[normalizar(nome)];
    return nivel ? CORES[nivel] : COR_CARREGANDO;
  }
  function estilo(f) {
    var nome = nomeDa(f);
    var sel = estado.selecionada && normalizar(estado.selecionada) === normalizar(nome);
    return { color: 'white', weight: sel ? 4 : 1, fillOpacity: sel ? 0.55 : 0.3, fillColor: corDa(nome) };
  }
  function iconeDa(nome) {
    var nivel = estado.niveis[normalizar(nome)];
    var cor = nivel ? CORES[nivel] : COR_CARREGANDO;
    var exclamacao = nivel === 'alto' || nivel === 'critico'
      ? '<path d="M13 8V14M13 18H13.01" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/>' : '';
    return L.divIcon({
      className: 'marcador', iconSize: [30, 30], iconAnchor: [15, 15],
      html: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" fill="' + cor +
        '" stroke="' + (nivel ? '#000000' : '#ffffff') + '" stroke-width="2"/>' + exclamacao + '</svg>'
    });
  }
  function escolher(nome) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ tipo: 'cidade', nome: nome }));
  }
  function desenharMarcadores() {
    marcadores.clearLayers();
    Object.keys(centros).forEach(function (chave) {
      var nome = nomes[chave];
      L.marker(centros[chave], { icon: iconeDa(nome) }).on('click', function () { escolher(nome); }).addTo(marcadores);
    });
  }

  window.atualizarMapa = function (novo) {
    var mudouSelecao = normalizar(novo.selecionada) !== normalizar(estado.selecionada);
    estado = novo;
    if (!camadaGeo) return;
    camadaGeo.setStyle(estilo);
    desenharMarcadores();
    if (mudouSelecao && estado.selecionada) {
      var c = centros[normalizar(estado.selecionada)];
      if (c) mapa.flyTo(c, 10, { duration: 0.6 });
    }
  };

  fetch('${SITE_PLUVITE}/map.json')
    .then(function (r) { return r.json(); })
    .then(function (dados) {
      camadaGeo = L.geoJSON(dados, {
        style: estilo,
        onEachFeature: function (f, camada) {
          var nome = nomeDa(f) || 'Município';
          var chave = normalizar(nome);
          nomes[chave] = nome;
          centros[chave] = camada.getBounds().getCenter();
          camada.on('click', function () { escolher(nome); });
        }
      }).addTo(mapa);
      desenharMarcadores();
      document.getElementById('aviso').style.display = 'none';
      window.ReactNativeWebView.postMessage(JSON.stringify({ tipo: 'pronto' }));
    })
    .catch(function () {
      document.getElementById('aviso').textContent = 'Não foi possível carregar o mapa. Verifique a internet.';
    });
</script></body></html>`;

export default function MapaVale({
  estado,
  aoEscolherCidade,
}: {
  estado: EstadoMapaVale;
  aoEscolherCidade: (nome: string) => void;
}) {
  // P = object: com o padrão (undefined) os tipos da lib viram never no TS 5.9
  const webviewRef = useRef<WebView<object>>(null);
  const [pronto, setPronto] = useState(false);
  const html = useMemo(montarHtml, []);

  // Envia níveis e seleção ao mapa sempre que mudam (depois que os contornos carregaram)
  useEffect(() => {
    if (!pronto) return;
    webviewRef.current?.injectJavaScript(
      `window.atualizarMapa && window.atualizarMapa(${JSON.stringify(estado)}); true;`,
    );
  }, [estado, pronto]);

  const handleMensagem = (evento: WebViewMessageEvent) => {
    try {
      const mensagem = JSON.parse(evento.nativeEvent.data) as
        | { tipo: "pronto" }
        | { tipo: "cidade"; nome: string };
      if (mensagem.tipo === "pronto") setPronto(true);
      else if (mensagem.tipo === "cidade") aoEscolherCidade(mensagem.nome);
    } catch (erro) {
      console.warn("[mapa-vale] Mensagem inválida da WebView:", erro);
    }
  };

  return (
    <View style={styles.container}>
      <WebView<object>
        ref={webviewRef}
        originWhitelist={["*"]}
        source={{ html, baseUrl: `${SITE_PLUVITE}/` }}
        onMessage={handleMensagem}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0f172a" },
  webview: { flex: 1, backgroundColor: "#0f172a" },
});
