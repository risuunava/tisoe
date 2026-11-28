import { useEffect } from 'react'

export function ThemeToggle() {
  useEffect(() => {
    // Pastikan tema bersih selalu light sesuai style baru
    document.documentElement.classList.remove('dark')
    localStorage.removeItem('tisoe_theme')
  }, [])

  return null
}
