import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClientProfileProvider } from "./components/client-profile-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SocialSync | Social Media, Finally in Sync",
  description:
    "Create content, plan posts, and manage all your social channels from one workspace.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ClientProfileProvider>{children}</ClientProfileProvider>
      </body>
    </html>
  );
}
