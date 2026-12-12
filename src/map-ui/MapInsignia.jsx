import { DEFAULT_FACTION_LABEL } from '../map-country-factions.js'

export function CountryFactionCrest({ faction }) {
  const label = faction?.name || DEFAULT_FACTION_LABEL
  return <div
    className={`map-country-faction${faction ? '' : ' map-country-faction--neutral'}${faction?.emblem ? ' map-country-faction--emblem' : ''}`}
    style={faction?.color ? { '--faction-accent': faction.color } : undefined}
    aria-label={`阵营归属：${label}`}
  >
    <div className="map-country-faction__row">
      <span className="map-country-faction__rule" aria-hidden="true" />
      <div className="map-country-faction__crest">
        <span className="map-country-faction__orbit" aria-hidden="true" />
        {faction?.emblem ? (
          <img className="map-country-faction__img" src={faction.emblem} alt={faction.name} decoding="async" />
        ) : (
          <svg className="map-country-faction__svg" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <circle cx="18" cy="18" r="15" stroke="#c9ac7b" strokeOpacity="0.4" strokeWidth="1" />
            <circle cx="18" cy="18" r="8.5" stroke="#c9ac7b" strokeOpacity="0.55" strokeWidth="1" />
            <path d="M18 3V9M18 27V33M3 18H9M27 18H33" stroke="#c9ac7b" strokeOpacity="0.45" strokeWidth="1" strokeLinecap="round" />
            <path d="M18 8L20.4 15.6L28 18L20.4 20.4L18 28L15.6 20.4L8 18L15.6 15.6Z" stroke="#d1bb8d" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="18" cy="18" r="1.6" fill="#d1bb8d" />
          </svg>
        )}
      </div>
      <span className="map-country-faction__rule" aria-hidden="true" />
    </div>
    <span className="map-country-faction__label">{label}</span>
  </div>
}

function FrameCorners() {
  return <>
    <span className="map-flag-corner map-flag-corner--tl" aria-hidden="true" />
    <span className="map-flag-corner map-flag-corner--tr" aria-hidden="true" />
    <span className="map-flag-corner map-flag-corner--bl" aria-hidden="true" />
    <span className="map-flag-corner map-flag-corner--br" aria-hidden="true" />
  </>
}

export function FlagFrame({ children, compact = false }) {
  return <figure className={`map-detail-country-flag map-detail-country-flag--framed${compact ? ' map-city-country-flag' : ''}`}>
    <FrameCorners />
    <div className="map-detail-country-flag__frame">{children}</div>
  </figure>
}
