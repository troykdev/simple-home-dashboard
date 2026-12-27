import type { ComponentType } from 'react'
import { getDomain } from '../../ha/types'
import { BinarySensorCard } from '../cards/BinarySensorCard'
import { CameraCard } from '../cards/CameraCard'
import { ClimateCard } from '../cards/ClimateCard'
import { CoverCard } from '../cards/CoverCard'
import { LightCard } from '../cards/LightCard'
import { MediaPlayerCard } from '../cards/MediaPlayerCard'
import { SceneCard } from '../cards/SceneCard'
import { SensorCard } from '../cards/SensorCard'
import { SwitchCard } from '../cards/SwitchCard'
import { UnavailableCard } from '../cards/UnavailableCard'
import { VacuumCard } from '../cards/VacuumCard'

const CARD_BY_DOMAIN: Record<string, ComponentType<{ entityId: string }>> = {
  light: LightCard,
  switch: SwitchCard,
  climate: ClimateCard,
  sensor: SensorCard,
  binary_sensor: BinarySensorCard,
  cover: CoverCard,
  media_player: MediaPlayerCard,
  scene: SceneCard,
  vacuum: VacuumCard,
  camera: CameraCard,
}

export function EntityCard({ entityId }: { entityId: string }) {
  const Card = CARD_BY_DOMAIN[getDomain(entityId)] ?? UnavailableCard
  return <Card entityId={entityId} />
}
