import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

/**
 * For lists whose records open on a page of their own: ?open=12 (a search palette hit) goes to /…/12, and ?new=1
 * ("New GRN") to /…/new. Lists with a drawer use useOpenFromUrl instead.
 */
export function useOpenEditorFromUrl(base: string) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  useEffect(() => {
    const open = params.get('open')
    if (open) navigate(`${base}/${open}`, { replace: true })
    else if (params.get('new') === '1') navigate(`${base}/new`, { replace: true })
  }, [params, base, navigate])
}
