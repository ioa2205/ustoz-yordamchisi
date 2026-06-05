const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

export function pngBytes(sizeBytes = 1024): Buffer {
  if (sizeBytes < PNG_SIGNATURE.length) {
    throw new Error('PNG fixture must fit the signature')
  }
  return Buffer.concat([PNG_SIGNATURE, Buffer.alloc(sizeBytes - PNG_SIGNATURE.length)])
}
