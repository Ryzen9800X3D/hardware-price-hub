export const metadata = {
  title: 'RigScope｜硬體比價平台 — 原價屋 × 欣亞數位',
  description: 'CPU、GPU、SSD、RAM、POWER 五類硬體推薦，依預算比較價格、效能與規格。',
  openGraph: {
    title: 'RigScope｜硬體比價平台',
    description: '原價屋 × 欣亞數位跨通路比價，五大硬體選購指南。',
    locale: 'zh_TW',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  )
}