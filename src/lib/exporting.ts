import type { AvatarCharacter } from '@bible-strong/avatar-core'

// Pictures and files out of the Studio: SVG and PNG straight into the clipboard, so they paste
// into Slack, Figma or a doc, and the character as an `.avatar.json` file that the
// @bible-strong renderers (web, React, React Native) read.

/** A PNG of an SVG document, drawn at `size` pixels. */
export const svgToPng = (svg: string, size = 512): Promise<Blob> =>
  new Promise((resolve, reject) => {
    const image = new Image()
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      if (!context) return reject(new Error('Canvas indisponible'))
      context.drawImage(image, 0, 0, size, size)
      URL.revokeObjectURL(url)
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG impossible'))), 'image/png')
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('SVG illisible'))
    }
    image.src = url
  })

/**
 * Copies a PNG. The blob is handed over as a promise: Safari only allows the clipboard while the
 * click is being handled, and drawing the PNG takes longer than that.
 */
export const copyPng = async (svg: string, size = 512) => {
  if (typeof ClipboardItem === 'undefined') throw new Error('Copie d’image non prise en charge')
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': svgToPng(svg, size) })])
}

/** Copies the SVG: as an image where the browser takes one, and always as text. */
export const copySvg = async (svg: string) => {
  const text = new Blob([svg], { type: 'text/plain' })
  try {
    if (typeof ClipboardItem !== 'undefined' && ClipboardItem.supports?.('image/svg+xml')) {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/svg+xml': new Blob([svg], { type: 'image/svg+xml' }), 'text/plain': text }),
      ])
      return
    }
  } catch {
    // Falls back to text below.
  }
  await navigator.clipboard.writeText(svg)
}

export const download = (name: string, content: Blob | string, type = 'application/json') => {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const fileNameOf = (character: Readonly<AvatarCharacter>) =>
  (character.name || 'avatar')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'avatar'

export const downloadCharacter = (character: Readonly<AvatarCharacter>) =>
  download(`${fileNameOf(character)}.avatar.json`, JSON.stringify(character, null, 2) + '\n')
