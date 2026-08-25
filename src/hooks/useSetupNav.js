import { useSearchParams } from 'react-router-dom'
import { getAdjacentSetupPath } from '../constants/setupSteps'

export function useSetupNav() {
  const [searchParams] = useSearchParams()
  const isUpdate = searchParams.get('update') === '1'

  const withUpdate = (path) => {
    if (!path) return path
    if (!isUpdate) return path
    return path.includes('?') ? `${path}&update=1` : `${path}?update=1`
  }

  const adjacentPath = (stepId, offset) =>
    getAdjacentSetupPath(stepId, offset, { update: isUpdate })

  return { isUpdate, withUpdate, adjacentPath }
}
