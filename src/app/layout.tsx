import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { WorkspaceProvider } from "@/components/workspace-context";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "EniFiles — Convert & Compress All Files",
    template: "%s | EniFiles",
  },
  description:
    "Konversi gambar (PNG, JPEG, WebP, AVIF, HEIC, SVG), dokumen (DOCX, XLSX, PPTX, PDF), data (CSV, JSON, YAML, XML), dan kompres semua file dengan privasi terjaga.",
};

const themeInitScript = `
(function() {
  try {
    var root = document.documentElement;
    var isLight = localStorage.getItem("theme") === "light";
    if (isLight) {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    } else {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    }
  } catch (e) {
    document.documentElement.classList.add("dark");
    document.documentElement.style.colorScheme = "dark";
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <html lang="id" className={`${inter.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased">
        <ThemeProvider>
          <WorkspaceProvider>
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </WorkspaceProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
