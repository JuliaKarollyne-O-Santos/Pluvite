# <img src="web/public/Pluvite-png-removebg.png.png" width="35" height="65" style="margin-right:3px;"/>luvite

Pluvite é uma plataforma desenvolvida para monitoramento de riscos climáticos, comunicação de alertas e participação cidadã durante eventos relacionados a desastres naturais.
O sistema permite que cidadãos acompanhem condições meteorológicas, recebam alertas em tempo real e reportem problemas de infraestrutura urbana, enquanto órgãos públicos podem monitorar ocorrências e gerenciar ações de resposta.

## Objetivo

Facilitar a comunicação entre população e prefeitura durante situações de risco, oferecendo informações climáticas, alertas preventivos e um canal para registro de ocorrências.

## Objetivos de Desenvolvimento Sustentável (ODS)

O Pluvite está alinhado aos seguintes Objetivos de Desenvolvimento Sustentável da ONU:

* **ODS 9 – Indústria, Inovação e Infraestrutura:** uso de tecnologia para monitorar e comunicar problemas na infraestrutura urbana.
* **ODS 11 – Cidades e Comunidades Sustentáveis:** fortalece a comunicação entre população e prefeitura, tornando as cidades mais seguras durante desastres.
* **ODS 13 – Ação Contra a Mudança Global do Clima:** alertas preventivos e monitoramento de riscos climáticos, como enchentes e deslizamentos.

## Como Rodar o Projeto

### Executando a Plataforma Web

1. Abra o terminal na pasta raiz do repositório e navegue até a pasta `web`:

```bash
cd web
```

2. Instale as dependências necessárias:

```bash
npm install
```

3. Crie um arquivo `.env.local` na raiz da pasta `web` com as variáveis do site:

```env
NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase_aqui
NEXT_PUBLIC_WEATHER_API_KEY=sua_chave_da_weatherapi
NEXT_PUBLIC_WHATSAPP_ALERTAS=5512999999999
# Opcionais: sem elas o site usa os backends locais (localhost:3001 e localhost:8000)
NEXT_PUBLIC_API_URL=https://pluvite-backend.onrender.com
NEXT_PUBLIC_API_ALERTAS=https://pluvite-alertas-api-nu8w.onrender.com
```

   Opcional: para o trânsito ao vivo nas rotas, crie `web/app/backend/.env` com `TOMTOM_API_KEY=sua_chave_tomtom`
   (passo a passo, teste em campo e calibração em [`GUIA-TESTE-CAMPO-ROTAS.md`](GUIA-TESTE-CAMPO-ROTAS.md)).

   O backend de alertas em Python precisa de um ambiente virtual em `web/app/python/.venv` e do arquivo
   `web/app/python/.env` (Supabase, OpenWeather, WhatsApp e Firebase). Veja
   [web/app/python/README.md](web/app/python/README.md).

4. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

O comando sobe três serviços ao mesmo tempo (com o Concurrently):

| Serviço | Porta | O que faz |
|---|---|---|
| Site (Next.js) | 3000 | Páginas do site |
| Backend de rotas (Express) | 3001 | Cálculo das rotas seguras, ocorrências no mapa e trânsito |
| Backend de alertas (FastAPI) | 8000 | Alertas, WebSocket do pop-up, WhatsApp e notificações do app |

Para subir só o site e o backend de rotas, use `npm run dev:site`.

Acesse `http://localhost:3000` no seu navegador para visualizar.

### Executando o Aplicativo Mobile

**Pré-requisitos:** ter o [Android Studio](https://developer.android.com/studio) instalado, com o Android SDK configurado, e um emulador Android criado (ou um celular Android conectado por USB, com a depuração USB ativada).

O aplicativo é React Native 0.81 com projeto Android nativo (**não usa Expo**). Precisa do Node.js 20+
e do **JDK 17 ou 21** (o JBR que vem com o Android Studio serve).

1. Abra o terminal na pasta raiz do repositório e navegue até a pasta do aplicativo:

```bash
cd mobile/pluvite
```

2. Instale as dependências necessárias:

```bash
npm install
```

3. Abra o emulador pelo Android Studio (**Device Manager** → ▶) ou conecte o celular.

4. Inicie o servidor do React Native (Metro):

```bash
npm start
```

5. Em outro terminal, também na pasta `mobile/pluvite`, instale e abra o aplicativo no emulador ou celular:

```bash
npm run android
```

Também é possível abrir a pasta `mobile/pluvite/android` no Android Studio e clicar em **Run ▶**.

Nesse modo de desenvolvimento, o app precisa do Metro rodando no computador. Os dados não precisam:
o app usa o Supabase e os backends publicados no Render (configurados em
`mobile/pluvite/src/lib/configuracao.ts`).

**Gerar o APK (app que funciona sozinho, sem computador)**

```bash
cd mobile/pluvite/android
./gradlew assembleRelease
```

O arquivo fica em `mobile/pluvite/android/app/build/outputs/apk/release/app-release.apk`. Basta enviar
para o celular (WhatsApp, Drive ou cabo) e instalar. Com `android/app/google-services.json` (Firebase)
presente na compilação, o APK já recebe notificações com o app fechado.

Configuração completa, login social e Firebase: [mobile/pluvite/README.md](mobile/pluvite/README.md).

## Funcionalidades

### Tela Inicial (Web e Mobile)

* **Site:** apresenta o Pluvite, os recursos e os botões de cadastro e login.
* **Aplicativo:** fotos em tela cheia (Defesa Civil, resgate e clima) trocando sozinhas em carrossel,
  botão **Entrar** no topo e link de cadastro embaixo.
* Nos dois, o botão do WhatsApp de emergência funciona sem login e sem confirmação de idade.

### Autenticação (Web e Mobile)

* Cadastro de usuários
* Login seguro
* Controle de acesso por perfil
* Login com e-mail e senha ou com **Google** e **Facebook** (Supabase Auth). No app, o login social abre
  o navegador e volta para o aplicativo pelo endereço `pluvite://auth`.
* A mesma conta vale para o site e o aplicativo. No app, a sessão fica salva no celular.
* **Idade mínima de 18 anos** para publicar ocorrências e comentar. A data de nascimento é pedida no
  cadastro, e a regra também está no banco de dados (trigger e políticas RLS), então não dá para
  contorná-la pelo navegador.
* Campos validados durante a digitação (telefone completo, CEP com 8 dígitos, data válida).
* Perfis de acesso: **cidadão**, **servidor** da prefeitura (só o próprio município) e **admin** (equipe).

### Mapa Interativo (Web)

* Visualização dos municípios monitorados
* Seleção de cidades através de busca
* Exibição de alertas por região
* Monitoramento geográfico em tempo real
* Cada cidade colorida pelo nível de risco (**Baixo**, **Médio**, **Alto** e **Crítico**), calculado
  com as ocorrências ativas e a chuva prevista, com as mesmas cores do card de situação.
* Ocorrências do Feed no mapa e opção de visualização por satélite.

### Clima (Web e Mobile)

* Consulta de condições meteorológicas
* Temperatura atual
* Umidade
* Velocidade do vento
* Previsão do tempo
* Previsão dos próximos dias com mínima e máxima, e cidades próximas.
* Fonte dos dados: **WeatherAPI** no site e **Open-Meteo** no aplicativo.

### Alertas (Web e Mobile)

* Alertas climáticos em tempo real
* Notificações para regiões monitoradas
* Classificação de riscos

**Como funcionam**

* Só a prefeitura e a Defesa Civil emitem alertas, pelo painel `/Servidor` (ou `/Servidor/Emitir`):
  tipo (chuva forte, enchente, vendaval…), prioridade (Zona Segura, Atenção Crítica, Estado de Alerta
  e Alerta Máximo), região afetada e instruções. Antes do envio há uma confirmação. O botão
  **Testar popup (simulação)** mostra o alerta só no próprio navegador, sem notificar ninguém.
* O monitoramento automático da OpenWeather também pode gerar alertas (`MONITOR_ATIVO=true` no backend).
* O backend de alertas grava o alerta no Supabase e dispara três canais ao mesmo tempo:
  * **Pop-up no site:** chega na hora pelo WebSocket para quem está com o site aberto naquela cidade. Ao
    entrar no site, a pessoa recebe o último alerta da cidade, se ele tiver menos de 6 horas.
    **Estou Ciente** fecha o aviso e ele não volta a aparecer.
  * **Aplicativo:** com o app aberto, aparece a janela de emergência (WebSocket). Com o app fechado ou o
    celular bloqueado, chega uma notificação pelo **Firebase Cloud Messaging**, e tocar nela abre o
    alerta. Só recebe quem escolheu aquele município em Perfil → Notificações. O botão vermelho do
    WhatsApp no topo do app ganha um ponto amarelo quando a cidade está em alerta.
  * **WhatsApp:** veja a seção abaixo.
* **Ocorrência não é alerta:** ocorrências publicadas no Feed aparecem no Feed, no Mapa e nas Rotas,
  mas não geram pop-up nem notificação.

### Rotas Seguras (Web e Mobile)

* Origem e destino por rua digitada, localização atual (GPS) ou ponto escolhido no mapa.
* Rota principal e alternativas, com distância e tempo estimado, e modo de navegação que recalcula o
  caminho se a pessoa sair do trajeto.
* **Desvia das ocorrências do Feed** (alagamentos, árvores caídas, vias interditadas…):
  * Com o ponto exato do GPS, a ocorrência bloqueia as vias em volta do ponto (ex.: alagamento, 80 m de raio).
  * Só com o nome da rua, a rua inteira fica muito mais cara na busca (fator e custo fixo por trecho),
    e a rota só passa por ela se não houver desvio razoável.
  * Se a rota ainda passar por uma ocorrência, o site e o app mostram um aviso.
* Trânsito ao vivo da **TomTom** (incidentes e vias fechadas), quando a chave está configurada.
* Como funciona por dentro (backend Express, `web/app/backend`):
  * Para cada uma das 39 cidades há um grafo da malha viária gerado do **OpenStreetMap** com OSMnx, com a
    elevação do **SRTM** (NASA). Os grafos ficam comprimidos em `web/app/backend/grafos/*.json.gz`.
  * O caminho é encontrado com o algoritmo **A\*** (A-estrela).
  * O tempo de viagem não é distância ÷ velocidade: soma velocidade de operação, curvas, subidas e
    descidas, semáforos, PARE, rotatórias, lombadas, conversões, partida/chegada e horário de pico, com
    valores de manuais de engenharia de tráfego (detalhes em `web/app/backend/rotas/modeloTempo.js`).

### Perfil e Configurações (Web e Mobile)

* Dados pessoais, endereço preenchido pelo CEP (**ViaCEP**), informações médicas e de acessibilidade e
  contato de emergência.
* Barra de progresso mostrando quanto falta para completar o perfil (mesmos itens no site e no app).
* Município dos alertas e tipos de notificação.
* Minhas publicações (o cidadão pode apagar as próprias ocorrências).
* **Tema claro, escuro ou do sistema** (o padrão é o claro), troca de senha, política de privacidade,
  termos de uso e sair da conta.

### Contatos de Emergência (Web e Mobile)

* Defesa Civil, Bombeiros, SAMU, Polícia e outros serviços, com ligação em um toque no app.
* Contato pessoal de emergência cadastrado no perfil.

### <img src="web/public/whatsapp-icone.svg" width="26" height="26" align="top"/> Alertas via WhatsApp

Além do pop-up no site e do push no aplicativo, o Pluvite envia os alertas de risco pelo WhatsApp,
sem que o cidadão precise instalar nada ou ter o telefone cadastrado.

**Como o cidadão se inscreve**

1. Clica no botão do WhatsApp: verde na tela inicial (com o balão "Para receber notificações via
   WhatsApp, toque aqui") ou vermelho na barra de navegação depois do login. Uma janela explica o
   passo a passo.
2. Em **Abrir WhatsApp**, a conversa com o número do Pluvite abre com a palavra **pluvite** já escrita.
   Basta enviar.
3. O assistente responde e pede o município. A pessoa responde com o nome da cidade (um dos 39 do
   Vale do Paraíba e Litoral Norte).
4. Na hora, recebe um resumo da cidade com as mesmas informações do Mapa e da página de Clima:
   situação (tranquila, atenção ou crítica), clima agora, chuva prevista e ocorrências ativas do Feed.
5. A partir daí, recebe os alertas daquela cidade. Comandos na conversa:
   * **Nome de uma cidade** (ex.: Ubatuba): mostra o resumo dela, sem trocar a cidade dos alertas
   * **CIDADE**: troca o município acompanhado
   * **SAIR**: para de receber os alertas
   * **"Qual foi o último alerta?"**: mostra o último alerta real do monitoramento climático

**Como o alerta chega**

* O alerta nasce de um servidor público, que dispara pelo painel `/Servidor`, ou do monitoramento
  automático do OpenWeather, que consulta os 39 municípios periodicamente.
* O backend de alertas (FastAPI, `web/app/python`) grava o alerta no Supabase e o distribui ao mesmo
  tempo para o site, para o aplicativo e para o WhatsApp.
* No WhatsApp, quem envia é um chatbot (`whatsapp-web.js`) conectado ao número do Pluvite por QR Code.
  Ele manda o alerta só aos inscritos da cidade afetada, uma mensagem por vez, para reduzir o risco de
  bloqueio do número.
* A mensagem traz prioridade, tipo, município, endereço/região, status, descrição e orientações de
  segurança.
* Em produção, a API roda no Render e o chatbot no computador conectado ao WhatsApp. O chatbot consulta
  a API de tempos em tempos e envia os alertas novos (modo `qr-poll`).
* No site, o botão do WhatsApp mostra um aviso nas instruções quando a cidade do usuário está em
  alerta.

Configuração e testes: [web/app/python/README.md](web/app/python/README.md) e
[GUIA-TESTES-ALERTAS.md](GUIA-TESTES-ALERTAS.md).

### Feed Comunitário e Participação (Web e Mobile)

* Visualização de publicações de ocorrências feitas pela população.
* No **Aplicativo Mobile**, os usuários podem enviar novas ocorrências direto do celular com:
  * Registro de localização atual.
  * **Upload de fotos tiradas na hora** para comprovar o incidente.
* No **site**, a ocorrência também pode levar foto e a localização atual (botão **Usar minha
  localização atual**). Com o ponto exato, as rotas desviam só do trecho afetado.
* Curtidas e comentários, atualizados em tempo real (Supabase Realtime), sem recarregar a página.
* Filtros por tipo, cidade e busca, e ranking dos bairros com mais ocorrências.
* Status de cada ocorrência: **Aguardando**, **Visualizado**, **Em Andamento** e **Concluído**.
* As ocorrências ativas alimentam o Mapa de risco e o cálculo das Rotas Seguras.

Relatos de:

* Alagamentos
* Buracos em vias públicas
* Deslizamentos
* Problemas de infraestrutura
* Outros incidentes urbanos

### Painel Administrativo (Web)

* Visualização das ocorrências reportadas
* Gestão de alertas
* Acompanhamento de indicadores
* Alteração de status das ocorrências:
  * Aguardando
  * Visualizado
  * Em Andamento
  * Concluído
* Remoção automática das ocorrências resolvidas do feed público
* Moderação das publicações do Feed
* Cadastro das prefeituras e das contas de servidores
* Painel de prioridades e acompanhamento do chatbot do WhatsApp

### Dashboard do Servidor Público (Web)

* Quantidade de alertas ativos
* Estatísticas por Município
* Quantidade de ocorrências registradas
* Indicadores de risco
* Monitoramento em tempo real
* Emissão de alertas oficiais para o próprio município (pop-up, app e WhatsApp), com simulação
* Histórico dos alertas emitidos

## Arquitetura

```
             Site (Next.js, Vercel)          Aplicativo (React Native, APK)
                       │                                │
       ┌───────────────┼────────────────────────────────┤
       ▼               ▼                                ▼
   Supabase     Backend de rotas            Backend de alertas (FastAPI, Render)
 (Auth, banco,  (Express, Render)            │  WebSocket → pop-up no site e no app
  Storage,       grafos OSM + A*             │  Firebase  → notificação no celular
  Realtime)      ocorrências + TomTom        │  API       → chatbot do WhatsApp
                                             ▼
                                   Chatbot (whatsapp-web.js), no computador
                                   conectado ao número do Pluvite
```

| Parte | Pasta | Hospedagem |
|---|---|---|
| Site | `web/app` | Vercel |
| Backend de rotas | `web/app/backend` | Render (`pluvite-backend`) |
| Backend de alertas | `web/app/python/backend` | Render (`pluvite-alertas-api`) |
| Chatbot do WhatsApp | `web/app/python/chatbot` | Computador da equipe (inicia sozinho com o Windows) |
| Aplicativo Android | `mobile/pluvite` | APK instalado no celular |
| Banco e migrações | `supabase/migrations` | Supabase |

O site e o aplicativo usam o mesmo banco e os mesmos backends: uma ocorrência publicada no app aparece
no site na hora, e um alerta emitido no painel do site chega como notificação no celular.

## Tecnologias Utilizadas

<p>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg" alt="Next.js" title="Next.js" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" alt="React" title="React" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg" alt="TypeScript" title="TypeScript" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg" alt="Tailwind CSS" title="Tailwind CSS" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/reactnative/reactnative-original.svg" alt="React Native" title="React Native" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/androidstudio/androidstudio-original.svg" alt="Android Studio" title="Android Studio" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/leaflet" alt="Leaflet" title="Leaflet" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/lucide" alt="Lucide" title="Lucide" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/supabase/supabase-original.svg" alt="Supabase" title="Supabase" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/vercel/8B949E" alt="Vercel" title="Vercel" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/render/8B949E" alt="Render" title="Render" width="40" height="40"/>
</p>

### Front-end (Web)

* **Next.js:** projeto organizado e melhor desempenho
* **React:** criação de componentes reutilizáveis
* **TypeScript:** desenvolvimento do site evitando erros
* **Tailwind CSS:** interface moderna e responsiva
* **Framer Motion:** animações da interface
* **Recharts:** gráficos dos painéis

### Mobile (Aplicativo)

* **React Native:** criação do aplicativo
* **Android Studio:** emulação e execução do aplicativo Android
* **Lucide React Native:** ícones do aplicativo
* **Gradle:** compilação do projeto Android e geração do APK
* **React Navigation:** navegação entre telas e abas
* **React Native SVG:** degradês e gráficos
* **React Native WebView:** mapa das rotas (Leaflet dentro do app)
* **AsyncStorage:** sessão e tema salvos no celular
* **Geolocation** e **Image Picker:** GPS, câmera e galeria
* **React Native Firebase (Messaging):** notificações com o app fechado

### Banco de Dados e Backend

* **Supabase:** autenticação, banco de dados relacional e armazenamento de fotos
* **PostgreSQL** (no Supabase), com **RLS** (segurança no nível da linha) protegendo os dados pessoais
* **Supabase Realtime:** Feed atualizado em tempo real
* **Node.js** e **Express:** backend de rotas
* **Python** e **FastAPI:** backend de alertas, com **WebSocket** para o pop-up em tempo real
* **whatsapp-web.js:** chatbot que envia os alertas pelo WhatsApp
* **OSMnx:** geração dos grafos das ruas a partir do OpenStreetMap

### Hospedagem

* **Vercel:** hospedagem do site
* **Render:** hospedagem dos backends web e de alertas
* **Firebase Cloud Messaging:** entrega das notificações no Android

### APIs

* **WeatherAPI:** dados meteorológicos em tempo real
* **Open-Meteo:** previsão do tempo no aplicativo
* **OpenWeather:** monitoramento automático dos 39 municípios para os alertas
* **OpenStreetMap:** mapas e malha viária das cidades
* **SRTM (NASA):** elevação do terreno usada no tempo das rotas
* **TomTom Traffic:** trânsito e incidentes ao vivo
* **ViaCEP:** endereço automático pelo CEP

### Bibliotecas

* **Leaflet** e **React Leaflet:** criação e design do mapa interativo
* **Lucide React:** ícones do site
* **Concurrently:** execução de mais de um processo ao mesmo tempo durante o desenvolvimento

### Imagens

* Fotos da tela inicial do aplicativo: **Pexels** (licença livre). Créditos em
  `mobile/pluvite/src/assets/inicio/CREDITOS.md`.

## Público-Alvo

* Cidadãos
* Defesa Civil
* Prefeituras

## Principais Módulos

### Plataforma Web

* Login e Cadastro
* Clima
* Perfil do Usuário
* Mapa Interativo
* Feed Comunitário
* Alertas
* Dashboard Administrativo
* Rotas e Navegação
* Emergências e Contatos Úteis

### Aplicativo Mobile

* Tela Inicial (carrossel e WhatsApp de emergência)
* Login e Cadastro
* Clima
* Perfil do Usuário
* Feed Comunitário (com envio de fotos e localização)
* Alertas
* Rotas e Navegação
* Emergências e Contatos Úteis

## Equipe

| Integrante | Função | GitHub |
|---|---|---|
| **Julia Santos** | Scrum Master e Desenvolvedora Front-end | [@JuliaKarollyne-O-Santos](https://github.com/JuliaKarollyne-O-Santos) |
| **Ana Clara Pereira** | Product Owner e Desenvolvedora Back-end | [@AnaClara-S-Pereira](https://github.com/AnaClara-S-Pereira) |
| **Cauã Sant'anna** | Developer | [@cauamendrot292](https://github.com/cauamendrot292) |
| **Quezia Luiz** | Developer | [@QueziaQueren](https://github.com/QueziaQueren) |
| **Gabrielly Santos** | Developer | [@GabyzGit](https://github.com/GabyzGit) |

- **Orientador: Prof. Me. Gildárcio Souza Gonçalves**

## Projeto Acadêmico

Projeto acadêmico desenvolvido por alunos do **1º AMS** da **Fatec Taubaté (Faculdade de Tecnologia de Taubaté)**, na disciplina de Projeto Integrador I, para fins de estudo e avaliação.

O projeto foi desenvolvido para aplicação de:

* Desenvolvimento Web e Mobile
* Banco de Dados
* Geolocalização
* APIs
* Sistemas de Monitoramento
* Interface Responsiva
