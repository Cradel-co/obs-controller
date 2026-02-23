'use client'

interface Props {
  direction: 'vertical' | 'horizontal'
  currentSize: number
  min?: number
  max?: number
  onResize: (newSize: number) => void
}

/**
 * Divisor arrastrable entre paneles (estilo OBS Studio).
 * direction='vertical'  → divide columnas (arrastra horizontal)
 * direction='horizontal' → divide filas (arrastra vertical)
 */
export default function PanelResizer({
  direction,
  currentSize,
  min = 60,
  max = 2000,
  onResize,
}: Props) {
  const isVertical = direction === 'vertical'

  function handleMouseDown(e: React.MouseEvent) {
    e.preventDefault()
    const startPos = isVertical ? e.clientX : e.clientY
    const startSize = currentSize

    const onMove = (ev: MouseEvent) => {
      const delta = (isVertical ? ev.clientX : ev.clientY) - startPos
      onResize(Math.max(min, Math.min(max, startSize + delta)))
    }

    const onUp = () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }

    document.body.style.cursor = isVertical ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      style={{
        flexShrink: 0,
        width: isVertical ? 4 : '100%',
        height: isVertical ? '100%' : 4,
        cursor: isVertical ? 'col-resize' : 'row-resize',
        background: 'rgba(255,255,255,0.04)',
        transition: 'background 0.12s',
        zIndex: 20,
        position: 'relative',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = 'rgba(99,102,241,0.55)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.04)'
      }}
    />
  )
}
