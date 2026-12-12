import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Instrument_Serif } from "next/font/google";
import { Toaster } from "@/components/ui/toaster";
import { AppShell } from "@/features/shell/app-shell";
import { getShellData } from "@/features/shell/data";
import { ThemeProvider } from "@/features/shell/theme-provider";
import { PALETTE_INIT_SCRIPT } from "@/features/shell/theme-palettes";
import { TimerProvider } from "@/features/timer/timer-provider";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Pomo — Focus, measured.",
    template: "%s · Pomo",
  },
  description:
    "A local-first Pomodoro workspace with task-linked estimates, session history, and honest stats.",
  applicationName: "Pomo",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F4F0" },
    { media: "(prefers-color-scheme: dark)", color: "#111110" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const shell = await getShellData();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${instrumentSans.variable} ${instrumentSerif.variable} ${
        shell.settings.reduceMotion ? "reduce-motion" : ""
      }`}
    >
      <body className="bg-ground text-ink min-h-dvh antialiased">
        <script dangerouslySetInnerHTML={{ __html: PALETTE_INIT_SCRIPT }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <TimerProvider initial={shell.timer}>
            <AppShell data={shell}>{children}</AppShell>
          </TimerProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
