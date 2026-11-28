import imageCompression from 'browser-image-compression'

/**
 * Mengompres foto tugas di browser murid agar hemat kuota & <= 1 MB.
 */
export async function compressSubmissionFile(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) {
    return file
  }
  if (file.size <= 350 * 1024) {
    return file
  }
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.9,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
  })
  return new File([compressed], file.name, { type: compressed.type })
}

export function getGoogleDriveAuthUrl(): string | null {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId || clientId.includes('your-google-client-id')) return null

  const redirectUri = `${window.location.origin}/drive-callback`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/drive.file',
    access_type: 'offline',
    prompt: 'consent',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}
