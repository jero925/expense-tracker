
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../../../design/system.css";
import "./styles.css";

export const metadata: Metadata = {
  title: "Resumen personal · Gestor de gastos",
  description: "Resumen personal de saldos y gastos.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const theme = localStorage.getItem("expense-tracker-theme");
            if (theme === "light" || theme === "dark") {
              document.documentElement.dataset.theme = theme;
            }
          } catch {}
        ` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
