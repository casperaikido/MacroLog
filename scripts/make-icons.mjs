/**
 * Generates MacroLog's app icons.
 *
 * The icon is three arcs, the same progress rings the Today screen is built
 * from, in the same three macro colours. It is drawn here rather than kept as
 * a binary so it can be changed by editing numbers, and written with Node's
 * own zlib so the project needs no image library to build.
 *
 *   node scripts/make-icons.mjs
 */

import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, '..', 'public')

const BG = [0x0b, 0x0b, 0x0c]
const RINGS = [
  { color: [0x3f, 0x8f, 0xe6], sweep: 0.78 }, // protein
  { color: [0xd0, 0x8c, 0x1f], sweep: 0.58 }, // carbs
  { color: [0xe8, 0x52, 0x85], sweep: 0.36 }, // fat
]

/* ---------- PNG encoding ---------- */

const crcTable = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

/** Encodes an RGBA pixel buffer as a PNG. */
function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // colour type: RGBA
  header[10] = 0
  header[11] = 0
  header[12] = 0

  // Each scanline is prefixed with its filter type; 0 means "none", which
  // compresses well enough for flat colour like this.
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/* ---------- Drawing ---------- */

/** Signed distance to a rounded square, negative inside. */
function roundedSquareDistance(x, y, half, radius) {
  const dx = Math.abs(x) - (half - radius)
  const dy = Math.abs(y) - (half - radius)
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  return outside + Math.min(Math.max(dx, dy), 0) - radius
}

function mix(a, b, amount) {
  return [
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ]
}

/**
 * Draws the icon.
 * `fullBleed` fills the whole canvas, for the maskable icon, and keeps the
 * rings inside the safe zone a launcher may crop to.
 */
function draw(size, { fullBleed = false } = {}) {
  const samples = 3 // supersampling, for edges that do not look cut out
  const rgba = Buffer.alloc(size * size * 4)
  const centre = size / 2
  const content = fullBleed ? size * 0.62 : size * 0.78

  const bands = RINGS.map((ring, index) => {
    const outer = (content / 2) * (1 - index * 0.235)
    return { ...ring, outer, inner: outer - content * 0.085 }
  })

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = px + (sx + 0.5) / samples - centre
          const y = py + (sy + 0.5) / samples - centre

          // Background: a rounded square, or the whole canvas when maskable.
          let colour = BG
          let alpha = 1
          if (!fullBleed) {
            const d = roundedSquareDistance(x, y, size / 2, size * 0.22)
            alpha = d <= 0 ? 1 : 0
          }

          const distance = Math.hypot(x, y)
          // Angle from twelve o'clock, clockwise, in turns.
          const turn = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1

          for (const band of bands) {
            if (distance <= band.outer && distance >= band.inner && turn <= band.sweep) {
              colour = band.color
              break
            }
          }

          if (alpha > 0) {
            r += colour[0]
            g += colour[1]
            b += colour[2]
            a += 255
          }
        }
      }

      const total = samples * samples
      const i = (py * size + px) * 4
      const coverage = a / total / 255
      // Premultiplied averaging would darken the edge; this keeps the colour
      // and puts the softness in the alpha channel only.
      const [cr, cg, cb] = coverage > 0 ? mix([0, 0, 0], [r / a * 255, g / a * 255, b / a * 255], 1) : [0, 0, 0]
      rgba[i] = Math.round(cr)
      rgba[i + 1] = Math.round(cg)
      rgba[i + 2] = Math.round(cb)
      rgba[i + 3] = Math.round(coverage * 255)
    }
  }

  return encodePng(size, size, rgba)
}

/* ---------- Output ---------- */

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="#0b0b0c"/>
  <g fill="none" stroke-linecap="butt" transform="rotate(-90 50 50)">
    <circle cx="50" cy="50" r="34" stroke="#3f8fe6" stroke-width="7"
      stroke-dasharray="${(0.78 * 2 * Math.PI * 34).toFixed(2)} 999"/>
    <circle cx="50" cy="50" r="24" stroke="#d08c1f" stroke-width="7"
      stroke-dasharray="${(0.58 * 2 * Math.PI * 24).toFixed(2)} 999"/>
    <circle cx="50" cy="50" r="14" stroke="#e85285" stroke-width="7"
      stroke-dasharray="${(0.36 * 2 * Math.PI * 14).toFixed(2)} 999"/>
  </g>
</svg>
`

mkdirSync(outDir, { recursive: true })

const files = [
  ['icon-192.png', draw(192)],
  ['icon-512.png', draw(512)],
  ['icon-512-maskable.png', draw(512, { fullBleed: true })],
  // iOS applies its own rounding to the home-screen icon, so this one is
  // drawn square to the edges.
  ['apple-touch-icon.png', draw(180, { fullBleed: true })],
  ['favicon.svg', Buffer.from(svg, 'utf8')],
]

for (const [name, data] of files) {
  writeFileSync(join(outDir, name), data)
  console.log(`${name}  ${(data.length / 1024).toFixed(1)} kB`)
}
