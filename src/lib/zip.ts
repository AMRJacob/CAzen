/**
 * A .zip of files kept as they are (no compression — PDFs are compressed already), so several
 * downloads can be one (12/3). No imports (checks/zip.test.ts).
 */
const table = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

export function zip(files: { name: string; bytes: Uint8Array }[], when = new Date()): Uint8Array {
  const enc = new TextEncoder()
  const time = ((when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1)) & 0xffff
  const date = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xffff
  const parts: Uint8Array[] = [], central: Uint8Array[] = []
  let offset = 0
  const used = new Set<string>()
  for (const f of files) {
    let name = f.name, n = 2
    while (used.has(name)) name = f.name.replace(/(\.[^.]*)?$/, (ext) => ` (${n++})${ext}`)
    used.add(name)
    const nb = enc.encode(name), crc = crc32(f.bytes), size = f.bytes.length
    const local = new Uint8Array(30 + nb.length); const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true)
    lv.setUint16(10, time, true); lv.setUint16(12, date, true); lv.setUint32(14, crc, true); lv.setUint32(18, size, true); lv.setUint32(22, size, true)
    lv.setUint16(26, nb.length, true); lv.setUint16(28, 0, true); local.set(nb, 30)
    const cen = new Uint8Array(46 + nb.length); const cv = new DataView(cen.buffer)
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true)
    cv.setUint16(12, time, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true); cv.setUint32(20, size, true); cv.setUint32(24, size, true)
    cv.setUint16(28, nb.length, true); cv.setUint32(42, offset, true); cen.set(nb, 46)
    parts.push(local, f.bytes); central.push(cen)
    offset += local.length + size
  }
  const cenSize = central.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array(22); const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true)
  ev.setUint32(12, cenSize, true); ev.setUint32(16, offset, true)
  const all = new Uint8Array(offset + cenSize + 22)
  let at = 0
  for (const p of [...parts, ...central, end]) { all.set(p, at); at += p.length }
  return all
}
