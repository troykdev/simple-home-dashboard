import { useState } from 'react'
import { Icon } from '../../design/Icon'
import { formatTime } from '../../format/time'
import { useClock } from '../../hooks/useClock'
import { useTheme, type ThemePreference } from '../../hooks/useTheme'
import { Sheet } from '../common/Sheet'
import { ConnectionStatusBadge } from './ConnectionStatusBadge'
import { NewYearCountdown } from './NewYearCountdown'

const THEME_ICONS = { auto: 'auto', light: 'sun', dark: 'moon' } as const
const THEME_NAMES = { auto: 'Auto', light: 'Light', dark: 'Dark' } as const
const THEME_ORDER: ThemePreference[] = ['auto', 'light', 'dark']

export function TopBar({ title, snow, onSnowChange }: {
  title: string
  snow: boolean
  onSnowChange: (snow: boolean) => void
}) {
  const now = useClock()
  const { preference, setPreference, autoFollows } = useTheme()
  const [displayOpen, setDisplayOpen] = useState(false)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  return (
    <header className="topbar">
      <h1 className="topbar__title">{title}</h1>
      <div className="topbar__meta">
        {/* The clock and the theme icon are one target: a 40px icon on its own was too small to
            hit on the frame's panel, and it sat right beside the connection badge's hold. */}
        <button
          type="button"
          className="topbar__display"
          aria-label={`Display settings. Theme: ${THEME_NAMES[preference]}`}
          onClick={() => setDisplayOpen(true)}
        >
          <span className="topbar__times">
            <NewYearCountdown />
            <time className="topbar__clock" dateTime={now.toISOString()}>
              {formatTime(now)}
            </time>
          </span>
          <Icon name={THEME_ICONS[preference]} size={20} />
        </button>
        <ConnectionStatusBadge />
      </div>

      {displayOpen && (
        <Sheet title="Display" onClose={() => setDisplayOpen(false)}>
          {/* A direct choice rather than the old tap-to-cycle: a tap the panel registers twice
              lands on the same theme instead of skipping past it. The sheet stays open, so a
              stray second tap can't fall through to a tile underneath. */}
          <div className="detail-field">
            <span className="detail-field__label">Theme</span>
            <div className="choice-grid" role="radiogroup" aria-label="Theme">
              {THEME_ORDER.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={preference === option}
                  className="choice-button"
                  data-selected={preference === option || undefined}
                  onClick={() => setPreference(option)}
                >
                  <Icon name={THEME_ICONS[option]} size={26} />
                  <span className="choice-button__label">{THEME_NAMES[option]}</span>
                  {option === 'auto' && (
                    <span className="choice-button__caption">{autoFollows === 'sun' ? 'Dark after sunset' : 'Follows device'}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
          <div className="detail-field">
            <span className="detail-field__label">Snow</span>
            <div className="choice-grid choice-grid--pair" role="radiogroup" aria-label="Snow">
              {[false, true].map((option) => (
                <button
                  key={String(option)}
                  type="button"
                  role="radio"
                  aria-checked={snow === option}
                  className="choice-button"
                  data-selected={snow === option || undefined}
                  onClick={() => onSnowChange(option)}
                >
                  <Icon name={option ? 'snowflake' : 'close'} size={26} />
                  <span className="choice-button__label">{option ? 'On' : 'Off'}</span>
                  {option && reducedMotion && (
                    <span className="choice-button__caption">Hidden while this device reduces motion</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </Sheet>
      )}
    </header>
  )
}
