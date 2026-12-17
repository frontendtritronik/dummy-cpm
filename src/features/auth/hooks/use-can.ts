import { hasFeatureAccess, type FeatureKey } from '@/app/feature-access'
import { useAuthSession } from '../session/auth-session'

export function useCan(featureKey: FeatureKey): boolean {
  const featureGrants = useAuthSession((state) => state.featureGrants)
  return hasFeatureAccess(featureKey, featureGrants)
}
