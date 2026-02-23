'use client'

import { useEffect, useState } from 'react'

interface Props {
  content: string
}

export default function SlideView({ content }: Props) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 50)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className="relative max-w-5xl mx-auto px-16 py-12 text-center"
        style={{
          background: 'rgba(8, 8, 20, 0.82)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '24px',
          boxShadow:
            '0 25px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.15) inset',
        }}
      >
        {/* Glow top */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-1 rounded-full blur-md"
          style={{ background: 'linear-gradient(90deg, #6366f1, #a855f7)' }}
        />

        <p
          className="text-white font-bold whitespace-pre-wrap leading-snug"
          style={{ fontSize: '3.5rem', letterSpacing: '-0.02em' }}
        >
          {content}
        </p>
      </div>
    </div>
  )
}
