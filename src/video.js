export const MAX_SECONDS = 120
const MAX_DIM = 960
const BITRATE = 1000000

const pickMime = () =>
  [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ].find((t) => window.MediaRecorder?.isTypeSupported?.(t))

export const videoSupported = () =>
  !!pickMime() && !!HTMLCanvasElement.prototype.captureStream

const load = (file) =>
  new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.preload = 'auto'
    v.playsInline = true
    v.src = URL.createObjectURL(file)
    v.onloadedmetadata = () => resolve(v)
    v.onerror = () => reject(new Error('Cannot read video'))
  })

export const videoDuration = async (file) => {
  const v = await load(file)
  const d = v.duration
  URL.revokeObjectURL(v.src)
  return d
}

export const videoThumb = async (file) => {
  const v = await load(file)
  v.muted = true
  await new Promise((r) => {
    v.onseeked = r
    v.currentTime = Math.min(0.5, v.duration / 2)
  })
  const scale = Math.min(1, 400 / Math.max(v.videoWidth, v.videoHeight))
  const c = document.createElement('canvas')
  c.width = Math.round(v.videoWidth * scale)
  c.height = Math.round(v.videoHeight * scale)
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height)
  URL.revokeObjectURL(v.src)
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.7))
}

export const compressVideo = async (file, onProgress) => {
  const mime = pickMime()
  const v = await load(file)
  const scale = Math.min(1, MAX_DIM / Math.max(v.videoWidth, v.videoHeight))
  const w = Math.round((v.videoWidth * scale) / 2) * 2
  const h = Math.round((v.videoHeight * scale) / 2) * 2
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const stream = canvas.captureStream(30)

  let audioCtx
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)()
    await audioCtx.resume()
    const src = audioCtx.createMediaElementSource(v)
    const dest = audioCtx.createMediaStreamDestination()
    src.connect(dest)
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
  } catch {}

  const rec = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: BITRATE,
    audioBitsPerSecond: 64000,
  })
  const chunks = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)

  return new Promise((resolve, reject) => {
    let raf
    const draw = () => {
      ctx.drawImage(v, 0, 0, w, h)
      onProgress?.(v.currentTime / v.duration)
      raf = requestAnimationFrame(draw)
    }
    v.onended = () => {
      cancelAnimationFrame(raf)
      rec.stop()
    }
    rec.onstop = () => {
      audioCtx?.close()
      URL.revokeObjectURL(v.src)
      resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }) })
    }
    rec.onerror = () => reject(new Error('Compression failed'))
    rec.start(1000)
    v.play().then(draw).catch(reject)
  })
}