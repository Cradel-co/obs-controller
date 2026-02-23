'use client'

import { useEffect, useState } from 'react'

interface Props {
  title: string
  subtitle?: string
}

export default function LowerThird({ title, subtitle }: Props) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 50)
    return () => clearTimeout(t)
  }, [])

  return (
    <div
      className={`absolute bottom-0 left-0 right-0 transition-transform duration-700 ease-out ${
        visible ? 'translate-y-0' : 'translate-y-full'
      }`}
    >
      <div className="m-10 inline-flex flex-col">
        {/* Accent bar */}
        <div
          className="h-1 w-full rounded-t-sm"
          style={{
            background: 'linear-gradient(90deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)',
          }}
        />

        {/* Content */}
        <div
          style={{
            background: 'rgba(8, 8, 20, 0.88)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
          className="px-7 py-4"
        >
          <p
            className="text-white font-bold leading-tight"
            style={{ fontSize: '2.6rem', letterSpacing: '-0.01em' }}
          >
            {title}
          </p>
          {subtitle && (
            <p
              className="font-medium mt-1"
              style={{
                fontSize: '1.6rem',
                background: 'linear-gradient(90deg, #818cf8, #c084fc)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
