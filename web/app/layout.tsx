/* NÃO TIRAR NADA DAQUI. COLOCAR COISAS QUE PRECISAM SER FIXAS NO SITE.*/
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NavbarWrapper from "./components/NavbarWrapper";
import AlertaPopup from "./components/AlertaPopup";
import "./globals.css";
import Navbar from "./components/navbar";
import { SCRIPT_TEMA } from "./lib/tema";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pluvite",
  description: "Plataforma de gestão de riscos e monitoramento",
  icons: {
    icon: "/Logo.png",
  },
};

// Celular: a página usa a tela toda (o "notch" do iPhone é tratado com env(safe-area-inset-*) no
// globals.css) e, no Android, o teclado encolhe a tela em vez de cobrir as gavetas do Mapa e de Rotas
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: o SCRIPT_TEMA pode pôr a classe "escuro" antes do React hidratar
    <html lang="pt-br" suppressHydrationWarning>
      <head>
        {/* Tema escuro antes da primeira pintura (Perfil → Configurações → Aparência) */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="overflow-x-hidden ">
        <div className="mb-[var(--altura-navbar)] z-[9999]">
          <NavbarWrapper />
        </div>
        <main>{children}</main>
        {/* Pop-up de emergencia em tempo real (WebSocket) - vale para todas as paginas */}
        <AlertaPopup />
      </body>
    </html>
  );
}
