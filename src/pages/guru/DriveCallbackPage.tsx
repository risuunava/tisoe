import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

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
      setMessage(errorParam ? `OAuth dibatalkan: ${errorParam}` : 'Kode OAuth tidak ditemukan.')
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-sm space-y-4 text-center">
        <h1 className="font-semibold text-slate-900">Koneksi Google Drive</h1>
        <p
          className={`text-sm ${
            status === 'error' ? 'text-red-600' : 'text-slate-600'
          }`}
        >
          {message}
        </p>
        {status !== 'loading' && (
          <Button onClick={() => navigate('/guru', { replace: true })}>
            Kembali ke Beranda Guru
          </Button>
        )}
      </Card>
    </div>
  )
}
