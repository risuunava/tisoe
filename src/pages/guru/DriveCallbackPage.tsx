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
    <div className="web3-dashboard flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <Card className="w-full max-w-sm rounded-2xl border-0 shadow-primary dark:bg-muted">
        <CardContent className="space-y-4 p-5 text-center">
          <h1 className="font-semibold">Koneksi Google Drive</h1>
          <p
            className={`text-sm ${
              status === 'error' ? 'text-destructive' : 'text-muted-foreground'
            }`}
          >
            {message}
          </p>
          {status !== 'loading' && (
            <Button onClick={() => navigate('/guru', { replace: true })}>
              Kembali ke Beranda Guru
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
