import { Navigate, useSearchParams } from 'react-router-dom'

function LegacySetupRedirect({ to }) {
  const [searchParams] = useSearchParams()
  const query = searchParams.toString()
  return <Navigate to={query ? `${to}?${query}` : to} replace />
}

export default LegacySetupRedirect
