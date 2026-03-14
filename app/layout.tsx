import type { Metadata } from "next";
import "./globals.css";
import { bebasNeue, dmMono } from "@/lib/fonts";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata: Metadata = {
  title: "9-Ball Run-Out Planner",
  description: "Visually plan run-out patterns on a realistic pool table canvas",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${bebasNeue.variable} ${dmMono.variable}`}>
      <body className="bg-pool-bg text-pool-text font-mono antialiased">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
