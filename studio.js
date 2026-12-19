'use strict'
const $ = id => document.getElementById(id)
const canvas = document.querySelector('canvas')

const dialog = document.querySelector('dialog')
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const hat = new Image()
hat.src = 'skills/santa-hat/assets/hat.png'
const asset = hat.decode()
const classifier = fetch('vendor/facefinder').then(async response => {
  if (!response.ok) return null
  const data = await response.arrayBuffer()
  if (data.byteLength !== 239632) return null
  return pico.unpack_cascade(new Int8Array(data))
}).catch(() => null)
let photo, initial, hats = [], selected = 0, serial = 0, drag, fileName, previewUrl
const current = () => hats[selected]
const setStatus = message => { $('status').textContent = message }

function detect(image, model) {
  if (!model) return []
  const small = document.createElement('canvas')
  const k = 480 / Math.max(image.width, image.height)
  const W = small.width = Math.max(1, Math.round(image.width * k))
  const H = small.height = Math.max(1, Math.round(image.height * k))
  const c = small.getContext('2d')
  c.drawImage(image, 0, 0, W, H)
  const rgba = c.getImageData(0, 0, W, H).data
  const pixels = new Uint8Array(W * H)
  for (let i=0; i<pixels.length; i++) {
    pixels[i] = (rgba[4*i] * 2 + 7 * rgba[4*i+1] + rgba[4*i+2]) / 10
  }
  const hits = pico.run_cascade({ pixels, nrows:H, ncols:W, ldim:W }, model,
    { shiftfactor:.06, minsize:32, maxsize:Math.min(W,H), scalefactor:1.10 })
  return pico.cluster_detections(hits, .25).filter(d => d[3] > 12).slice(0, 12)
    .map(([y, x, side]) => {
      const sign = x > W * .71 ? -1 : 1
      const width = Math.min(.65, side * .65 / W)
      return { x:clamp((x + sign * side * .29)/W,.08,.92),
        y:clamp((y - side * .53)/H, Math.min(.12, width*W/H*.34), .95),
        width, angle:22 * sign, flip:sign < 0 }
    })
}

function render(target) {
  const g = target.getContext('2d')
  const W = target.width, H = target.height
  g.clearRect(0,0,W,H)
  g.imageSmoothingQuality = 'high'
  g.drawImage(photo,0,0,W,H)
  for (const h of hats) {
    const s = W * h.width / 1210
    g.save()
    g.translate(W*h.x,H*h.y)
    g.rotate(h.angle * Math.PI/180)
    g.scale(h.flip ? -s : s,s)
    g.drawImage(hat,-666,-697)
    g.restore()
  }
}
function sync() {
  if (!current()) return
  const h = current()
  $('size').value = h.width * 100
  $('angle').value = h.angle
  $('scale').value = Math.round(h.width*100) + '%'
  $('turn').value = h.angle + '°'
  $('multiple').hidden = hats.length < 2
  if ($('which').length !== hats.length) {
    $('which').replaceChildren(...hats.map((_,i) => new Option('帽子 ' + (i+1), i)))
  }
  $('which').value = selected
  $('add').disabled = hats.length >= 24
  render(canvas)
}
function reset() {
  if (!initial) return
  selected = 0
  hats = initial.map(h => ({...h}))
  sync()
}

async function load(file) {
  const token = ++serial
  let url
  try {
    if (file && !['image/jpeg','image/png','image/webp'].includes(file.type)) {
      throw Error('请选择 JPG、PNG 或 WebP 图片')
    }
    const img = new Image()
    img.src = file ? (url = URL.createObjectURL(file)) : 'kitten.webp'
    setStatus('正在试戴…')
    await Promise.all([img.decode(),asset])
    const model = file ? await classifier : null
    if (token !== serial) return
    const W = img.naturalWidth, H = img.naturalHeight
    if (W*H > 16777216 || Math.max(W,H) > 8192) {
      throw Error('图片过大，请选择 1600 万像素以内、长边不超过 8192 的图片')
    }
    const faces = file ? detect(img,model) : []
    if (!file) initial = [{x:.565,y:.31,width:.469,angle:15,flip:false}]
    else if (faces.length) initial = faces
    else {
      const w = Math.min(.227,.34*H/W)
      initial = [{x:.823,y:.345*w*W/H,width:w,angle:35,flip:false}]
    }
    photo = img
    drag = null
    fileName = file ? file.name.replace(/\.[^.]*$/, '') : 'winter-cat'
    const factor = Math.min(1,1440/Math.max(W,H))
    canvas.width = Math.max(1,Math.round(W*factor))
    canvas.height = Math.max(1,Math.round(H*factor))
    $('badge').hidden = !!file
    $('pick').querySelector('span').textContent = file ? '更换照片' : '选择照片'
    $('format').textContent = 'PNG · ' + W + ' × ' + H
    reset()
    $('save').disabled = false
    setStatus(!file ? '也可以直接拖入或粘贴图片' : faces.length ?
      '已自动试戴 ' + faces.length + ' 顶，拖动可微调' : '已用右上角斜戴样式，可拖到头顶')
  } catch (err) {
    if (token === serial) setStatus(err.message.startsWith('请') || err.message.startsWith('图片过大') ?
      err.message : '图片加载失败，请换图或刷新后重试')
  } finally { if (url) URL.revokeObjectURL(url) }
}

$('pick').onclick = () => $('input').click()
$('input').onchange = e => {
  const file = e.target.files[0]
  if (file) load(file)
  e.target.value = ''
}
document.ondragover = e => { e.preventDefault(); document.body.classList.add('dragging') }
document.ondragleave = () => document.body.classList.remove('dragging')
document.ondrop = e => {
  e.preventDefault()
  document.body.classList.remove('dragging')
  if (e.dataTransfer.files.length) load(e.dataTransfer.files[0])
}
document.onpaste = e => { if (e.clipboardData.files.length) load(e.clipboardData.files[0]) }
$('size').oninput = e => { if (current()) { current().width = e.target.value/100; sync() } }
$('angle').oninput = e => { if (current()) { current().angle = +e.target.value; sync() } }
$('mirror').onclick = () => { if (current()) { current().flip = !current().flip; sync() } }
$('reset').onclick = reset
$('which').onchange = e => { selected = +e.target.value; sync() }
$('add').onclick = () => {
  if (!current() || hats.length >= 24) return
  hats.push({...current(), x:current().x > .5 ? .27 : .73, y:.27})
  selected = hats.length-1
  sync()
}
$('remove').onclick = () => {
  if (hats.length <= 1) return
  hats.splice(selected,1)
  selected = Math.min(selected,hats.length-1)
  sync()
}

function point(e) {
  const rect = canvas.getBoundingClientRect()
  return [(e.clientX-rect.left)/rect.width, (e.clientY-rect.top)/rect.height]
}
canvas.onpointerdown = e => {
  if (!current() || !e.isPrimary) return
  const [x,y] = point(e)
  const dist = h => Math.hypot(x-h.x,(y-h.y)*canvas.height/canvas.width) / h.width
  const near = hats.reduce((i,h,j) => dist(h)<dist(hats[i]) ? j : i,selected)
  if (dist(hats[near]) < .85) selected = near
  const h = current()
  if (dist(h) > .85) { h.x = x; h.y = y }
  drag = {dx:x-h.x,dy:y-h.y,id:e.pointerId}
  canvas.setPointerCapture(e.pointerId)
  sync()
}
canvas.onpointermove = e => {
  if (drag?.id !== e.pointerId) return
  const [x,y] = point(e)
  current().x = clamp(x-drag.dx,0,1)
  current().y = clamp(y-drag.dy,0,1)
  render(canvas)
}
canvas.onlostpointercapture = () => { drag = null }
canvas.onkeydown = e => {
  const move = { ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1] }[e.key]
  if (!move || !current()) return
  e.preventDefault()
  current().x = clamp(current().x + move[0]*.005,0,1)
  current().y = clamp(current().y + move[1]*.005,0,1)
  render(canvas)
}
$('share').onclick = async () => {
  const url = location.origin + location.pathname
  try {
    if (navigator.share) await navigator.share({title:document.title,url})
    else { await navigator.clipboard.writeText(url); setStatus('工具链接已复制，不含照片') }
  } catch (e) { if (e.name !== 'AbortError') window.prompt('复制工具链接',url) }
}
$('save').onclick = async () => {
  $('save').disabled = true
  const target = document.createElement('canvas')
  const name = fileName + '-santa.png'
  try {
    target.width = photo.naturalWidth
    target.height = photo.naturalHeight
    render(target)
    const blob = await new Promise(resolve => target.toBlob(resolve,'image/png'))
    if (!blob) throw Error()
    const url = URL.createObjectURL(blob)
    if (matchMedia('(pointer: coarse)').matches || /MicroMessenger/i.test(navigator.userAgent)) {
      previewUrl = url
      dialog.querySelector('img').src = url
      dialog.showModal()
    } else {
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    }
  } catch { setStatus('导出失败，请换用较小的图片重试') }
  finally { target.width = 0; $('save').disabled = false }
}
$('close').onclick = () => dialog.close()
dialog.onclose = () => { URL.revokeObjectURL(previewUrl); dialog.querySelector('img').removeAttribute('src') }
load()
