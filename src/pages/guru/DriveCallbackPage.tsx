import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function DriveCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [message, setMessage] = useState('Menghubungkan akun Google Drive...')

  useEffect(() => {
    const code = params.get('code')
    const errorParam = params.get('error')

    if (errorParam || !code) {
      setStatus('error')
      setMessage(
        errorParam ? `OAuth dibatalkan: ${errorParam}` : 'Kode OAuth tidak ditemukan.'
      )
      return
    }

    supabase.functions
      .invoke('drive-oauth-callback', {
        body: {
          code,
          redirectUri: `${window.location.origin}/drive-callback`,
        },
      })
      .then(({ error }) => {
        if (error) {
          setStatus('error')
          setMessage(error.message)
          return
        }
        setStatus('success')
        setMessage('Google Drive berhasil terhubung!')
        setTimeout(() => navigate('/guru', { replace: true }), 1200)
      })
  }, [params, navigate])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F4F6] px-4 text-slate-900 font-sans antialiased">
      <Card className="w-full max-w-sm rounded-md border border-gray-200 bg-white shadow-sm">
        <CardContent className="space-y-4 p-5 text-center">
          <h1 className="text-sm font-bold text-black">Koneksi Google Drive</h1>
          <p
            className={`text-xs ${
              status === 'error' ? 'text-red-600' : 'text-gray-500'
            }`}
          >
            {message}
          </p>
          {status !== 'loading' && (
            <Button
              className="h-8 rounded-[3px] bg-black text-xs font-semibold text-white hover:bg-gray-800"
              onClick={() => navigate('/guru', { replace: true })}
            >
              Kembali ke Beranda Guru
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
