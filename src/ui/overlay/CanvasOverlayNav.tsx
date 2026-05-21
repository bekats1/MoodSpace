import { SpaceSelector } from './SpaceSelector'
import { SettingsMenu } from './SettingsMenu'

type Props = {
  canvasWidth: number
  canvasHeight: number
}

export function CanvasOverlayNav({ canvasWidth, canvasHeight }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <div className="absolute left-4 top-4 pointer-events-auto">
        <SpaceSelector />
      </div>
      <div className="absolute right-4 top-4 pointer-events-auto">
        <SettingsMenu canvasWidth={canvasWidth} canvasHeight={canvasHeight} />
      </div>
    </div>
  )
}
