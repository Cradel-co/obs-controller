import type { BanderaContent, PDFContent, VideoContent, CameraContent, SourceTransform } from '@/types'

export type BuiltinSourceType = 'lower-third' | 'pdf' | 'video' | 'camera'
export type SourceType = BuiltinSourceType | 'custom'

export interface SceneSource {
  id: string
  type: SourceType
  name: string
  visible: boolean
  // Datos de tipos integrados
  bandera?: BanderaContent
  pdf?: PDFContent
  video?: VideoContent
  camera?: CameraContent
  // Datos de tipos personalizados
  customTypeId?: string                // ID de CustomSourceType en IndexedDB
  customValues?: Record<string, string>
  transform?: SourceTransform          // undefined = full canvas (0,0,1920,1080)
}

export interface Scene {
  id: string
  name: string
  sources: SceneSource[]
}
