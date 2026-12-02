// CONFIGURAÇÃO DO APP
//
// Alertas: o mesmo serviço publicado no Render que o site usa (NEXT_PUBLIC_API_ALERTAS na Vercel),
// então o app recebe os alertas sem nada rodando no computador. Para testar o backend local, troque
// por "http://localhost:8000" e rode `adb reverse tcp:8000 tcp:8000`.
//
// Rotas: o backend Express publicado no Render (serviço "pluvite-backend" do render.yaml, com os
// grafos das 38 cidades). Para testar o backend local, troque por "http://localhost:3001", rode
// `adb reverse tcp:3001 tcp:3001` e deixe o site rodando (cd web; npm run dev).

/** Backend Python de alertas (web/app/python/backend) — alertas, WebSocket e push FCM */
export const API_ALERTAS = "https://pluvite-alertas-api-nu8w.onrender.com";

/** Backend Express (web/app/backend) — rotas seguras, ocorrências no mapa e trânsito */
export const API_ROTAS = "https://pluvite-backend.onrender.com";

/**
 * Número do WhatsApp que envia os alertas (chatbot web/app/python/chatbot), só dígitos com DDI.
 * Mesmo valor de NEXT_PUBLIC_WHATSAPP_ALERTAS no site: (12) 98264-2066.
 */
export const WHATSAPP_ALERTAS = "5512982642066";

/** Site público (links de Política de Privacidade e Termos de Uso nas Configurações) */
export const SITE_PLUVITE = "https://pluvite.vercel.app";

/**
 * Endereço para onde o Supabase devolve o login social (Google/Facebook).
 * Precisa estar em Supabase → Authentication → URL Configuration → Redirect URLs
 * e no intent-filter do AndroidManifest.xml (scheme "pluvite", host "auth").
 */
export const REDIRECT_LOGIN_SOCIAL = "pluvite://auth";

/**
 * Chave da WeatherAPI (previsão das 39 cidades na aba Mapa). Mesma chave pública que o site usa
 * (NEXT_PUBLIC_WEATHER_API_KEY), para as cores do mapa saírem iguais nas duas plataformas.
 */
export const WEATHER_API_KEY = "b73dd481d238464caf6232135262005";
