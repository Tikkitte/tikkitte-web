'use client'

import ReactDOM from 'react-dom'

// The latin files next/font used to preload (see app/fonts.css).
const FILES = [
  'roboto-latin.ce62453a.woff2',
  'poppins-600-latin.e2334d71.woff2',
  'poppins-700-latin.47fe1b7c.woff2',
  'poppins-800-latin.829ba422.woff2',
  'anton-400-latin.9e9f04e3.woff2',
  'space-grotesk-latin.0c89a48f.woff2',
]

export default function FontPreloads() {
  for (const file of FILES) {
    ReactDOM.preload(`/fonts/${file}`, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' })
  }
  return null
}
