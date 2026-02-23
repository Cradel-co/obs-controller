'use client'

import { useState } from 'react'
import type { Slide } from '@/types'

interface Props {
  onShow: (content: string, index: number) => void
  onHide: () => void
  isActive: boolean
}

export default function SlidePanel({ onShow, onHide, isActive }: Props) {
  const [slides, setSlides] = useState<Slide[]>([])
  const [newContent, setNewContent] = useState('')
  const [activeSlideId, setActiveSlideId] = useState<string | null>(null)

  const addSlide = () => {
    if (!newContent.trim()) return
    const slide: Slide = { id: Date.now().toString(), content: newContent.trim() }
    setSlides((prev) => [...prev, slide])
    setNewContent('')
  }

  const removeSlide = (id: string) => {
    setSlides((prev) => prev.filter((s) => s.id !== id))
    if (activeSlideId === id) {
      setActiveSlideId(null)
      onHide()
    }
  }

  const sendSlide = (slide: Slide, index: number) => {
    setActiveSlideId(slide.id)
    onShow(slide.content, index)
  }

  const handleHide = () => {
    setActiveSlideId(null)
    onHide()
  }

  const moveSlide = (index: number, dir: -1 | 1) => {
    const newSlides = [...slides]
    const target = index + dir
    if (target < 0 || target >= newSlides.length) return
    ;[newSlides[index], newSlides[target]] = [newSlides[target], newSlides[index]]
    setSlides(newSlides)
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Add new slide */}
      <div
        className="rounded-2xl p-5 space-y-4"
        style={{
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
          Nuevo slide
        </h3>
        <textarea
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Escribe el contenido del slide..."
          rows={4}
          className="input-field resize-none text-lg leading-relaxed"
        />
        <button
          onClick={addSlide}
          disabled={!newContent.trim()}
          className="btn-primary"
        >
          + Agregar slide
        </button>
      </div>

      {/* Slides list */}
      {slides.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-400 uppercase tracking-wider">
              Slides ({slides.length})
            </p>
            {isActive && (
              <button onClick={handleHide} className="btn-danger text-sm px-4 py-2">
                Quitar de pantalla
              </button>
            )}
          </div>

          {slides.map((slide, index) => {
            const isLive = activeSlideId === slide.id

            return (
              <div
                key={slide.id}
                className="rounded-2xl p-4 transition-all duration-300"
                style={{
                  background: isLive
                    ? 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(168,85,247,0.12))'
                    : 'rgba(255,255,255,0.04)',
                  border: isLive
                    ? '1px solid rgba(99,102,241,0.5)'
                    : '1px solid rgba(255,255,255,0.08)',
                  boxShadow: isLive ? '0 0 30px rgba(99,102,241,0.15)' : 'none',
                }}
              >
                <div className="flex gap-3">
                  {/* Number */}
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <span className="text-slate-600 text-xs font-mono w-6 text-center mt-1">
                      {index + 1}
                    </span>
                    <button
                      onClick={() => moveSlide(index, -1)}
                      disabled={index === 0}
                      className="text-slate-600 hover:text-slate-400 disabled:opacity-20 text-xs transition-colors"
                      title="Subir"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => moveSlide(index, 1)}
                      disabled={index === slides.length - 1}
                      className="text-slate-600 hover:text-slate-400 disabled:opacity-20 text-xs transition-colors"
                      title="Bajar"
                    >
                      ▼
                    </button>
                  </div>

                  {/* Content */}
                  <p className="flex-1 text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {slide.content}
                  </p>

                  {/* Actions */}
                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      onClick={() => sendSlide(slide, index)}
                      className="px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200"
                      style={
                        isLive
                          ? {
                              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                              color: 'white',
                              boxShadow: '0 4px 15px rgba(99,102,241,0.4)',
                            }
                          : {
                              background: 'rgba(99,102,241,0.2)',
                              color: '#818cf8',
                              border: '1px solid rgba(99,102,241,0.3)',
                            }
                      }
                    >
                      {isLive ? '● En vivo' : 'Enviar'}
                    </button>
                    <button
                      onClick={() => removeSlide(slide.id)}
                      className="px-3 py-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-900/20 text-sm transition-all duration-200"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="text-center py-16">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{
              background: 'rgba(99,102,241,0.1)',
              border: '1px solid rgba(99,102,241,0.2)',
            }}
          >
            <span className="text-2xl text-indigo-400">▤</span>
          </div>
          <p className="text-slate-500 font-medium">No hay slides todavía</p>
          <p className="text-slate-600 text-sm mt-1">Agrega uno arriba para comenzar</p>
        </div>
      )}
    </div>
  )
}
