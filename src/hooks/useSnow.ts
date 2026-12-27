import { useEffect, useState } from 'react'

const STORAGE_KEY = 'simple-home-dashboard:snow'

/** Whether snow falls over the dashboard. Off until someone asks for it, remembered per device. */
export function useSnow() {
  const [snow, setSnow] = useState(() => localStorage.getItem(STORAGE_KEY) === 'on')

  useEffect(() => {
    if (snow) localStorage.setItem(STORAGE_KEY, 'on')
    else localStorage.removeItem(STORAGE_KEY)
  }, [snow])

  return { snow, setSnow }
}
