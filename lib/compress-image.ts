// Shrinks images in the browser before they are uploaded, so posters and logos load fast
// in the app, emails and link previews. Any failure falls back to the original file.

const RESIZABLE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const JPEG_QUALITY = 0.82

export type ImageKind = 'event' | 'logo'

function scaleFor(kind: ImageKind, width: number, height: number) {
  // Logos are shown small and cropped to a circle, so the short side matters.
  if (kind === 'logo') return Math.min(1, 512 / Math.min(width, height))
  return Math.min(1, 1350 / width, 2400 / height)
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true
  }
  return false
}

export async function compressImage(file: File, kind: ImageKind): Promise<File> {
  // GIFs may be animated, so they are left alone.
  if (!RESIZABLE_TYPES.includes(file.type) || typeof createImageBitmap !== 'function') return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = scaleFor(kind, bitmap.width, bitmap.height)
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const keepAlpha = file.type !== 'image/jpeg' && hasTransparency(ctx, width, height)
    const type = keepAlpha ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, JPEG_QUALITY))
    if (!blob || blob.size >= file.size) return file

    const base = file.name.replace(/\.[^.]+$/, '') || 'image'
    return new File([blob], `${base}.${keepAlpha ? 'png' : 'jpg'}`, { type, lastModified: Date.now() })
  } catch {
    return file
  }
}
