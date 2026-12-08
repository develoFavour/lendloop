import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ToastProvider } from "@/components/toast";
import "./globals.css";

const lausanne = Inter({
  variable: "--font-lausanne",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: {
    default: "LendLoop · Borrow what you need",
    template: "%s · LendLoop",
  },
  description:
    "A neighborhood tool-lending board. Borrow what you need. Lend what you don't.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <ClerkProvider
      appearance={{
        variables: {
          colorPrimary: "#e4f222",
          borderRadius: "6px",
        },
        elements: {
          card: "shadow-none border border-[#e5e7eb] rounded-[16px] bg-white",
          formButtonPrimary:
            "bg-[#e4f222] text-[#0c0a08] hover:bg-[#d7e51a] shadow-none rounded-[6px] font-normal",
          formFieldInput:
            "rounded-[10px] border border-[#e5e7eb] shadow-none focus:border-[#0c0a08]",
          footerActionLink: "text-[#0c0a08] underline underline-offset-4",
        },
      }}
    >
      <html lang="en" className={`${lausanne.variable} h-full antialiased`}>
        <body className="flex min-h-full flex-col bg-bone text-ink">
          <ConvexClientProvider>
            <ToastProvider>
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </ToastProvider>
          </ConvexClientProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
