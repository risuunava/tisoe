import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, FlipHorizontal, RefreshCw, X, Check, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface SelfieCameraProps {
  onCapture: (file: File, previewUrl: string) => void
  onCancel: () => void
  isSubmitting?: boolean
}

export function SelfieCamera({ onCapture, onCancel, isSubmitting = false }: SelfieCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null)
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null)
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Fungsi untuk menghentikan seluruh track kamera secara instan
  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // Abaikan jika sudah berhenti
        }
      })
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  // Fungsi untuk memulai kamera
  const startCamera = useCallback(async () => {
    setIsLoading(true)
    setCameraError(null)

    // Matikan stream lama sebelum memulai stream baru
    stopCameraStream()

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Browser Anda tidak mendukung akses kamera langsung. Harap gunakan browser modern (Chrome/Firefox/Safari/Edge).'
        )
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      })

      streamRef.current = mediaStream

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream
      }
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : 'Tidak dapat mengakses kamera. Pastikan izin kamera telah diaktifkan di browser.'
      setCameraError(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }, [facingMode, stopCameraStream])

  // Mulai kamera saat komponen dimuat atau facingMode berganti
  useEffect(() => {
    startCamera()

    // Cleanup: Pastikan kamera benar-benar mati saat unmount
    return () => {
      stopCameraStream()
    }
  }, [startCamera, stopCameraStream])

  // Bersihkan object URL saat unmount
  useEffect(() => {
    return () => {
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl)
      }
    }
  }, [capturedUrl])

  // Ambil gambar dari video stream (Shutter) - otomatis crop persegi 1:1 (kotak)
  function handleCapture() {
    if (!videoRef.current) return

    const video = videoRef.current
    const vw = video.videoWidth || 640
    const vh = video.videoHeight || 480

    // Ambil bagian tengah video berbentuk persegi 1:1 (kotak)
    const squareSize = Math.min(vw, vh)
    const startX = (vw - squareSize) / 2
    const startY = (vh - squareSize) / 2

    const canvas = document.createElement('canvas')
    const outputSize = Math.min(squareSize, 720)
    canvas.width = outputSize
    canvas.height = outputSize

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Jika kamera depan, mirror agar hasil foto natural seperti cermin
    if (facingMode === 'user') {
      ctx.translate(outputSize, 0)
      ctx.scale(-1, 1)
    }

    ctx.drawImage(
      video,
      startX,
      startY,
      squareSize,
      squareSize,
      0,
      0,
      outputSize,
      outputSize
    )

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        setCapturedBlob(blob)
        const url = URL.createObjectURL(blob)
        setCapturedUrl(url)
        // Matikan hardware kamera setelah foto berhasil dijepret agar hemat baterai & privasi terjaga
        stopCameraStream()
      },
      'image/jpeg',
      0.92
    )
  }

  // Foto ulang: nyalakan kamera kembali
  function handleRetake() {
    if (capturedUrl) {
      URL.revokeObjectURL(capturedUrl)
    }
    setCapturedBlob(null)
    setCapturedUrl(null)
    startCamera()
  }

  // Konfirmasi kirim foto
  function handleConfirm() {
    if (!capturedBlob || !capturedUrl || isSubmitting) return

    // Pastikan kamera mati total
    stopCameraStream()

    const file = new File([capturedBlob], `selfie_${Date.now()}.jpg`, {
      type: 'image/jpeg',
    })
    onCapture(file, capturedUrl)
  }

  // Tutup modal dan matikan kamera
  function handleClose() {
    if (isSubmitting) return
    stopCameraStream()
    onCancel()
  }

  function toggleCamera() {
    setFacingMode((prev) => (prev === 'user' ? 'environment' : 'user'))
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-4">
      <div className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 text-white shadow-2xl sm:max-h-[90dvh] sm:max-w-md">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-4 py-3 border-b border-neutral-800">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-emerald-400" />
            <h3 className="text-xs font-semibold">Selfie Absensi Langsung</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-neutral-400 hover:text-white transition-colors p-1 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Viewport Kamera / Preview */}
        <div className="relative flex h-[min(52dvh,26rem)] w-full shrink-0 items-center justify-center overflow-hidden bg-black sm:h-auto sm:aspect-4/3">
          {capturedUrl ? (
            // Preview Foto yang sudah diambil
            <div className="relative h-full w-full">
              <img
                src={capturedUrl}
                alt="Preview Selfie"
                className="h-full w-full object-cover"
              />
              {isSubmitting && (
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2 text-white z-20">
                  <RefreshCw className="h-6 w-6 animate-spin text-emerald-400" />
                  <p className="text-xs font-semibold">Mengunggah absensi ke Drive guru...</p>
                </div>
              )}
            </div>
          ) : cameraError ? (
            // Pesan Error: WAJIB gunakan kamera langsung (Tidak ada opsi upload file)
            <div className="p-6 text-center space-y-3">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-red-950/60 border border-red-800/60 text-red-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-red-400">Kamera Wajib Digunakan</p>
                <p className="mt-1 text-[11px] text-neutral-300 leading-relaxed">
                  Untuk menghindari kecurangan dan titip absen, absensi wajib menggunakan foto kamera langsung. Unggah file gambar dari galeri dinonaktifkan.
                </p>
              </div>
              <p className="text-[10px] text-neutral-400 italic">
                Detail error: {cameraError}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={startCamera}
                  className="h-8 rounded-[3px] text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <RefreshCw className="h-3 w-3 mr-1.5" />
                  Coba Aktifkan Kamera Lagi
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClose}
                  className="h-8 rounded-[3px] text-xs border-neutral-700 bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                >
                  Batal
                </Button>
              </div>
            </div>
          ) : (
            // Live Video Feed
            <>
              {isLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-10 text-xs text-neutral-300">
                  <RefreshCw className="h-5 w-5 animate-spin mr-2" />
                  Menyiapkan kamera...
                </div>
              )}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
              />

              {/* Guide Overlay Oval */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-52 w-40 rounded-full border-2 border-emerald-400/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>

              <div className="absolute top-2 left-0 right-0 text-center pointer-events-none">
                <span className="rounded-full bg-black/70 px-3 py-1 text-[10px] text-emerald-300 font-medium border border-emerald-500/30">
                  Posisikan wajah Anda di dalam lingkaran
                </span>
              </div>
            </>
          )}
        </div>

        {/* Controls / Action Bar */}
        <div className="flex shrink-0 items-center justify-between border-t border-neutral-800 bg-neutral-950 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4">
          {capturedUrl ? (
            // Opsi setelah ambil foto
            <div className="flex w-full items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRetake}
                disabled={isSubmitting}
                className="h-9 flex-1 rounded-[3px] text-xs border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                Foto Ulang
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleConfirm}
                disabled={isSubmitting}
                className="h-9 flex-1 rounded-[3px] text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    Mengirim...
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5 mr-1.5" />
                    Gunakan Foto Ini
                  </>
                )}
              </Button>
            </div>
          ) : !cameraError ? (
            // Tombol Shutter Ambil Foto & Flip Camera (Tanpa opsi upload file)
            <div className="flex w-full items-center justify-between px-4">
              <div className="w-10" />

              {/* Shutter Button */}
              <button
                type="button"
                onClick={handleCapture}
                disabled={isLoading}
                className="group relative flex size-14 items-center justify-center rounded-full border-4 border-white bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition-all shadow-lg cursor-pointer disabled:opacity-50"
                aria-label="Ambil foto selfie"
              >
                <span className="size-10 rounded-full bg-white group-hover:scale-95 transition-transform" />
              </button>

              {/* Toggle Front/Back Camera */}
              <button
                type="button"
                onClick={toggleCamera}
                disabled={isLoading}
                className="flex size-10 items-center justify-center rounded-full bg-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-700 transition-colors cursor-pointer"
                title="Ganti Kamera Depan/Belakang"
              >
                <FlipHorizontal className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="w-full text-right">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                className="h-8 rounded-[3px] text-xs border-neutral-700 text-neutral-300"
              >
                Tutup
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
