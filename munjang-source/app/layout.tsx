import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "문장 — 나만의 소설 작업실",
  description: "작품과 원고, 인물과 세계관을 정리하는 나만의 집필 공간"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body>{children}</body></html>;
}
