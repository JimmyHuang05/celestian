import { useState } from 'react'
import { openCharacterProfile } from '../profile-navigation.js'
import MapIcon from './MapIcon.jsx'
import { FlagFrame } from './MapInsignia.jsx'

const countryOverviewFields = [
  ['capital', '首都'],
  ['temporarySeat', '临时政府'],
  ['government', '政治体制'],
  ['monarch', '国家领袖'],
  ['rulingParty', '执政党派'],
  ['population', '人口数量'],
  ['territory', '国土面积'],
]

export function CityCountryFlag({ src, country }) {
  const [failedSrc, setFailedSrc] = useState(null)
  return <FlagFrame compact>
    {src && src !== failedSrc
      ? <img key={src} src={src} alt={`${country}国旗`} decoding="async" onError={() => setFailedSrc(src)} />
      : <span className="map-city-country-flag__placeholder" role="img" aria-label="国旗暂无"><MapIcon name="flag" /></span>}
  </FlagFrame>
}

export function DetailCharacters({ characters, heading = '相关人物' }) {
  if (!characters?.length) return null
  return <section className="map-country-characters" aria-label={heading}>
    <div className="map-description-heading">{heading}</div>
    <ul className="map-country-characters__list">
      {characters.map(character => <li key={character.id} className="map-country-character">
        <span className="map-country-character__avatar-wrap">
          <img className="map-country-character__avatar" src={character.avatar} alt={character.name} loading="lazy" decoding="async" />
        </span>
        <div className="map-country-character__info">
          <span className="map-country-character__name">{character.name}</span>
          <span className="map-country-character__title">{character.title}</span>
        </div>
        <button
          type="button"
          className="map-country-character__action"
          onClick={() => openCharacterProfile(`/character-profile.html?id=${encodeURIComponent(character.id)}`)}
          aria-label={`查看${character.name}的角色档案`}
        >
          档案
          <MapIcon name="chevron" />
        </button>
      </li>)}
    </ul>
  </section>
}

export function HistoryTimeline({ events }) {
  return <ol className="map-history-timeline">{events.map(event => <li key={event.date + ' ' + event.title}>
    <div className="map-history-timeline__heading">
      <span className="map-history-timeline__date">{event.date}</span>
      {event.title && <h3 className="map-history-timeline__title">{event.title}</h3>}
    </div>
    <p>{event.text}</p>
  </li>)}</ol>
}

export function OverviewFields({ overview }) {
  return (
    <dl>
      {countryOverviewFields.filter(([key]) =>
        (key !== 'temporarySeat' || overview?.temporarySeat) &&
        (key !== 'rulingParty' || !overview?.hideRulingParty)
      ).map(([key, label]) => {
        const isCouncilSeat = key === 'capital' && overview?.councilSeat
        return <div key={key}>
          <dt>{isCouncilSeat ? '议事地点' : (key === 'capital' ? overview?.seatLabel : key === 'monarch' ? overview?.leaderLabel : null) ?? label}</dt>
          <dd>{(isCouncilSeat ? overview.councilSeat : overview?.[key]) || <span>待定</span>}</dd>
        </div>
      })}
    </dl>
  )
}
