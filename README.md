# <img src="web/public/Pluvite-png-removebg.png.png" width="35" height="65" style="margin-right:3px;"/>luvite

Pluvite é uma plataforma de monitoramento de riscos climáticos, comunicação de alertas e participação cidadã durante eventos ligados a desastres naturais no **Vale do Paraíba e Litoral Norte** (39 municípios).

O cidadão acompanha o clima, recebe alertas em tempo real e reporta problemas na cidade. A prefeitura e a Defesa Civil acompanham as ocorrências e emitem alertas oficiais.

**Acesse o site:** [pluvite.vercel.app](https://pluvite.vercel.app)
**Aplicativo:** Android (APK)

## Objetivo

Facilitar a comunicação entre população e prefeitura durante situações de risco, com informações climáticas, alertas preventivos e um canal para registrar ocorrências.

## Objetivos de Desenvolvimento Sustentável (ODS)

* **ODS 9 – Indústria, Inovação e Infraestrutura:** tecnologia para monitorar e comunicar problemas na infraestrutura urbana.
* **ODS 11 – Cidades e Comunidades Sustentáveis:** aproxima população e prefeitura e torna as cidades mais seguras durante desastres.
* **ODS 13 – Ação Contra a Mudança Global do Clima:** alertas preventivos e monitoramento de enchentes, deslizamentos e outros riscos.

## Funcionalidades

### Tela Inicial (Web e Mobile)

**Para que serve:** apresentar o Pluvite e levar a pessoa ao cadastro ou ao login.

* **Site:** página de apresentação com os recursos da plataforma.
* **Aplicativo:** carrossel de fotos em tela cheia (Defesa Civil, resgate e clima) com os botões de entrar e de cadastro.
* Nos dois, o botão de WhatsApp de emergência funciona mesmo sem login.

**Como foi feito:** Next.js e Tailwind CSS no site, React Native no aplicativo. Fotos do Pexels (licença livre).

### Login e Cadastro (Web e Mobile)

**Para que serve:** dar a cada pessoa a sua conta, com o que ela pode fazer conforme o perfil.

* Entrar com e-mail e senha, **Google** ou **Facebook**.
* A mesma conta funciona no site e no aplicativo.
* Três perfis: **cidadão**, **servidor** da prefeitura e **administrador**.
* Idade mínima de 18 anos para publicar e comentar.
* Os campos são conferidos enquanto a pessoa digita (telefone, CEP, data).

**Como foi feito:** Supabase Auth para login e contas.

### Clima (Web e Mobile)

**Para que serve:** mostrar como está o tempo agora e nos próximos dias na cidade da pessoa.

* Temperatura, umidade, vento e previsão dos próximos dias com mínima e máxima.
* Clima das cidades próximas.

**Como foi feito:** WeatherAPI no site e Open-Meteo no aplicativo.

### Mapa Interativo (Web e Mobile)

**Para que serve:** ver de um jeito rápido quais cidades estão em risco.

* Cada cidade aparece colorida pelo nível de risco: **Baixo**, **Médio**, **Alto** ou **Crítico**.
* O risco considera as ocorrências ativas e a chuva prevista.
* Busca de cidades, ocorrências do Feed no mapa e visão por satélite.

**Como foi feito:** Leaflet e React Leaflet com mapas do OpenStreetMap.

### Alertas (Web e Mobile)

**Para que serve:** avisar a população na hora quando há risco na cidade.

* Só a prefeitura e a Defesa Civil emitem alertas oficiais, pelo painel do servidor, escolhendo tipo (chuva forte, enchente, vendaval…), prioridade, região e orientações.
* O sistema também monitora o clima dos 39 municípios e pode gerar alertas automáticos.
* O alerta chega por três caminhos ao mesmo tempo:
  * **Site:** aviso que aparece na tela de quem está com o site aberto naquela cidade.
  * **Aplicativo:** janela de emergência com o app aberto, ou notificação no celular com o app fechado.
  * **WhatsApp:** mensagem para quem se inscreveu (veja abaixo).
* Ocorrências do Feed não viram alerta: alerta é só o que vem da prefeitura ou do monitoramento.

**Como foi feito:** backend em Python com FastAPI, WebSocket para o aviso em tempo real, Firebase Cloud Messaging para as notificações no celular e OpenWeather para o monitoramento automático.

### <img src="web/public/whatsapp-icone.svg" width="26" height="26" align="top"/> Alertas via WhatsApp

**Para que serve:** alcançar quem não tem o app instalado ou não costuma abrir o site.

1. A pessoa toca no botão do WhatsApp no site ou no app e envia a palavra **pluvite**.
2. O assistente pede o município e responde com um resumo da cidade: situação, clima, chuva prevista e ocorrências ativas.
3. A partir daí ela recebe os alertas da cidade escolhida.
4. Comandos: o **nome de uma cidade** mostra o resumo dela, **CIDADE** troca o município acompanhado e **SAIR** cancela os alertas.

**Como foi feito:** chatbot em Node.js com whatsapp-web.js, ligado ao backend de alertas.

### Rotas Seguras (Web e Mobile)

**Para que serve:** ajudar a pessoa a chegar ao destino desviando de alagamentos, quedas de árvore e vias interditadas.

* Origem e destino pelo endereço, pela localização atual (GPS) ou tocando no mapa.
* Rota principal e alternativas, com distância e tempo estimado.
* Modo de navegação que recalcula o caminho se a pessoa sair do trajeto.
* Desvia das ocorrências publicadas no Feed e avisa se não houver como evitar alguma.
* Considera o trânsito ao vivo.

**Como foi feito:** as ruas de cada cidade foram transformadas em grafos a partir do OpenStreetMap (OSMnx), com a altitude do terreno (SRTM, da NASA). O caminho é calculado com o algoritmo **A\*** em um backend Node.js com Express. O tempo de viagem leva em conta curvas, subidas, semáforos, rotatórias e horário de pico, e o trânsito vem da TomTom.

### Feed Comunitário (Web e Mobile)

**Para que serve:** deixar a população relatar problemas e acompanhar o que acontece na cidade.

* Relatos de alagamentos, buracos, deslizamentos, problemas de infraestrutura e outros incidentes.
* Publicação com foto e localização atual (no app, a foto pode ser tirada na hora).
* Curtidas e comentários que aparecem na hora, sem recarregar a página.
* Filtros por tipo, cidade e busca, e ranking dos bairros com mais ocorrências.
* Cada ocorrência tem um status: **Aguardando**, **Visualizado**, **Em Andamento** ou **Concluído**.
* As ocorrências ativas alimentam o Mapa e as Rotas Seguras.

**Como foi feito:** Supabase (banco de dados, armazenamento das fotos e atualização em tempo real).

### Perfil e Configurações (Web e Mobile)

**Para que serve:** guardar as informações da pessoa e as preferências dela.

* Dados pessoais, endereço preenchido pelo CEP, informações médicas e de acessibilidade e contato de emergência.
* Barra de progresso do perfil.
* Município dos alertas e tipos de notificação.
* Minhas publicações.
* Tema claro, escuro ou do sistema, troca de senha e saída da conta.

**Como foi feito:** ViaCEP para o endereço e Supabase para os dados.

### Contatos de Emergência (Web e Mobile)

**Para que serve:** ter à mão os telefones de que se precisa numa emergência.

* Defesa Civil, Bombeiros, SAMU, Polícia e outros serviços, com ligação em um toque no app.
* Contato pessoal de emergência cadastrado no perfil.

### Painel do Servidor Público (Web)

**Para que serve:** dar à prefeitura uma visão da sua cidade e um jeito de avisar a população.

* Alertas ativos, ocorrências registradas e indicadores de risco do município.
* Emissão de alertas oficiais (site, app e WhatsApp), com opção de simular antes de enviar.
* Histórico dos alertas emitidos.

**Como foi feito:** Next.js com gráficos em Recharts.

### Painel Administrativo (Web)

**Para que serve:** permitir à equipe do Pluvite cuidar da plataforma.

* Acompanhamento e mudança de status das ocorrências.
* Moderação das publicações do Feed.
* Cadastro das prefeituras e das contas de servidores.
* Acompanhamento do chatbot do WhatsApp.

## Como as partes se conectam

O site e o aplicativo usam o mesmo banco de dados e os mesmos serviços. Uma ocorrência publicada no app aparece no site na hora, e um alerta emitido no painel do site chega como notificação no celular.

| Parte | Feita com | Onde está |
|---|---|---|
| Site | Next.js | Vercel |
| Aplicativo | React Native | APK para Android |
| Banco de dados e login | Supabase | Nuvem |
| Serviço de rotas | Node.js e Express | Render |
| Serviço de alertas | Python e FastAPI | Render |
| Chatbot do WhatsApp | Node.js e whatsapp-web.js | Servidor da equipe |

## Tecnologias Utilizadas

<p>
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg" alt="Next.js" title="Next.js" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" alt="React" title="React" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg" alt="TypeScript" title="TypeScript" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg" alt="Tailwind CSS" title="Tailwind CSS" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/reactnative/reactnative-original.svg" alt="React Native" title="React Native" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/androidstudio/androidstudio-original.svg" alt="Android Studio" title="Android Studio" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg" alt="Python" title="Python" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" alt="Node.js" title="Node.js" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/leaflet" alt="Leaflet" title="Leaflet" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/supabase/supabase-original.svg" alt="Supabase" title="Supabase" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/vercel/8B949E" alt="Vercel" title="Vercel" width="40" height="40"/>&nbsp;&nbsp;&nbsp;
  <img src="https://cdn.simpleicons.org/render/8B949E" alt="Render" title="Render" width="40" height="40"/>
</p>

### Site

* **Next.js:** estrutura do site e das páginas
* **React:** componentes reutilizáveis
* **TypeScript:** código com menos erros
* **Tailwind CSS:** visual moderno e responsivo
* **Framer Motion:** animações
* **Recharts:** gráficos dos painéis
* **Leaflet** e **React Leaflet:** mapas interativos
* **Lucide React:** ícones

### Aplicativo

* **React Native:** criação do aplicativo
* **Android Studio** e **Gradle:** execução, testes e geração do APK
* **React Navigation:** navegação entre telas e abas
* **React Native SVG:** degradês e gráficos
* **React Native WebView:** mapas dentro do app
* **Geolocation** e **Image Picker:** GPS, câmera e galeria
* **React Native Firebase:** notificações com o app fechado
* **Lucide React Native:** ícones

### Banco de Dados e Serviços

* **Supabase:** login, banco de dados PostgreSQL, armazenamento de fotos e atualização em tempo real
* **Node.js** e **Express:** cálculo das rotas
* **Python** e **FastAPI:** envio dos alertas
* **whatsapp-web.js:** chatbot do WhatsApp
* **OSMnx:** mapa das ruas das cidades a partir do OpenStreetMap

### Hospedagem

* **Vercel:** site
* **Render:** serviços de rotas e de alertas
* **Firebase Cloud Messaging:** notificações no Android

### APIs

* **WeatherAPI** e **Open-Meteo:** clima e previsão do tempo
* **OpenWeather:** monitoramento automático dos 39 municípios
* **OpenStreetMap:** mapas e ruas
* **SRTM (NASA):** altitude do terreno
* **TomTom Traffic:** trânsito ao vivo
* **ViaCEP:** endereço pelo CEP

## Público-Alvo

* Cidadãos
* Defesa Civil
* Prefeituras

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

O projeto aplica:

* Desenvolvimento Web e Mobile
* Banco de Dados
* Geolocalização
* APIs
* Sistemas de Monitoramento
* Interface Responsiva
