#!/usr/bin/env node
// Coordinates are fractions of the upright image. The anchor is the cuff's center.
'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { createRequire } = require('node:module')

function loadSharp() {
  const bundled = path.join(os.homedir(), '.cache', 'codex-runtimes',
    'codex-primary-runtime', 'dependencies', 'node', 'package.json')
  for (const loader of [require, createRequire(bundled)]) {
    try { return loader('sharp') } catch {}
  }
  throw Error('Missing sharp. Install sharp in the skill folder or use a Codex runtime with sharp.')
}

function parse(spec) {
  const fields = spec.split(',')
  const [x, y, width, degrees = 0, flip = 0] = fields.map(Number)
  if (fields.length < 3 || fields.length > 5 || fields.some(v => !v.trim() || !Number.isFinite(+v)) ||
      x < 0 || x > 1 || y < 0 || y > 1 || width <= 0 || width > 2 ||
      Math.abs(degrees) > 360 || ![0, 1].includes(flip)) {
    throw Error('Expected x,y,width[,degrees[,flip]] with normalized coordinates. Got ' + spec)
  }
  return { x, y, width, degrees, flip }
}

async function compose(input, output, ...specs) {
  if (!input || !output || !specs.length || !/\.png$/i.test(output)) {
    throw Error('Usage: node compose.cjs input.jpg new.png x,y,width,degrees,flip [more hats...]')
  }
  const hats = specs.map(parse)
  const sharp = loadSharp()
  const source = sharp(input, { limitInputPixels: 50000000 })
  const meta = await source.metadata()
  if (!['png', 'jpeg', 'webp', 'avif', 'heif'].includes(meta.format) || (meta.pages || 1) !== 1) {
    throw Error('Use a single still JPEG, PNG, WebP or supported AVIF image.')
  }
  const { width: W, height: H } = meta.autoOrient || (meta.orientation >= 5
    ? { width: meta.height, height: meta.width } : meta)
  const overlays = []
  for (const { x, y, width, degrees, flip } of hats) {
    // Cuff center (666,697), width 1210, on the bundled 1586 x 992 texture.
    const scale = width * W / 1210
    const rad = degrees * Math.PI / 180
    const dx = (flip ? -127 : 127) * scale
    const dy = -201 * scale
    const cx = x * W + dx * Math.cos(rad) - dy * Math.sin(rad)
    const cy = y * H + dx * Math.sin(rad) + dy * Math.cos(rad)
    // Bound temporary raster size for very wide panoramas.
    if (1586 * scale > 9000) throw Error('Hat too large. Use a narrower brim.')
    const resized = await sharp(path.join(__dirname, '..', 'assets', 'hat.png'))
      .resize({ width: Math.max(2, Math.round(1586 * scale)) })
      .flop(Boolean(flip)).png().toBuffer()
    const { data, info } = await sharp(resized)
      .rotate(degrees, { background: '#00000000' }).png().toBuffer({ resolveWithObject: true })
    const l = Math.round(cx - info.width / 2), t = Math.round(cy - info.height / 2)
    const left = Math.max(0, l), top = Math.max(0, t)
    const w = Math.min(W, l + info.width) - left, h = Math.min(H, t + info.height) - top
    if (w <= 0 || h <= 0) throw Error('Hat falls outside image.')
    const layer = await sharp(data).extract({ left: left - l, top: top - t, width: w, height: h })
      .png().toBuffer()
    overlays.push({ input: layer, left, top })
  }
  const result = await source.autoOrient().composite(overlays).png().toBuffer()
  await fs.mkdir(path.dirname(output), { recursive: true })
  await fs.writeFile(output, result, { flag: 'wx' })
  console.log(JSON.stringify({ output, width: W, height: H, hats: hats.length }))
}

if (require.main === module) compose(...process.argv.slice(2)).catch(err => {
  console.error(err.message)
  process.exitCode = 1
})
module.exports = { compose, parse }
