import { createFileRoute } from '@tanstack/react-router'
import { HydrationUnit } from '../base/hydration/unit'
import App from '../lapel/app'

export const Route = createFileRoute('/app')({
  component: () => <HydrationUnit><App /></HydrationUnit>,
})
