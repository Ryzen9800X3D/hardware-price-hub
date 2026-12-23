export const metadata = {
  title: 'RigScope｜硬體比價平台 — 原價屋 × 欣亞數位',
  description: '台灣硬體比價、效能評測與智慧裝機平台。顯示卡、CPU、記憶體、SSD 跨通路比價，即時價格走勢與 CP 值排行。',
  openGraph: {
    title: 'RigScope｜硬體比價平台',
    description: '原價屋 × 欣亞數位跨通路比價，價格走勢與裝機清單。',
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