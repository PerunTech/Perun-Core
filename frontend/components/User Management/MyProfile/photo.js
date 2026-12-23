export const MAX_PHOTO_KB = 200
export const PHOTO_TYPES = 'image/png,image/jpeg,image/gif'

const SIGNATURES = [
    [0xff, 0xd8, 0xff],
    [0x89, 0x50, 0x4e, 0x47],
    [0x47, 0x49, 0x46, 0x38],
]

// The first bytes decide, not the file's name. Every JPEG starts ff d8 ff; the fourth byte varies by camera and program.
export const isPhoto = (bytes) => SIGNATURES.some(signature => signature.every((byte, i) => bytes[i] === byte))
