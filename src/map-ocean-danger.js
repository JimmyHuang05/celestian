export function dangerousPassage(routeId, [artX, artY]) {
  // The harbor junction at coastal Ende and the three nearby approaches.
  const wrappedX = ((artX % 21600 + 21600) % 21600) * 2048 / 21600
  // Eastern port approach on the Rodaria route.
  if (routeId === '755d2844-a2bb-4709-94d1-96d80ea822d0') return wrappedX >= 1280
  // North Cape route through the Kashin Sea and along the northern coast.
  if (routeId === 'ca88858b-1203-48c7-a9b5-d2d217e015e2') return wrappedX >= 500 && wrappedX <= 915
  if (wrappedX >= 1690 && wrappedX <= 1855 &&
      artY * 1024 / 10800 >= 215 && artY * 1024 / 10800 <= 354) return false
  // The three approaches around Ash Island share the same coastal danger area.
  if (['spice-6', 'spice-7', '5d21e349-ba82-45b6-90f2-6ebbc0f0f31d'].includes(routeId)) {
    const x = artX * 2048 / 21600, y = artY * 1024 / 10800
    return x >= 75 && x <= 170 && y >= 358 && y <= 445
  }
  // Western approach and west shore of Twincape Bay.
  if (routeId === '5b9c51d2-11d1-450e-9659-9a487a99e3dc') {
    return artX * 2048 / 21600 < 480 && artY * 1024 / 10800 < 400
  }
  if (routeId === 'colonial-0') return true
  // The Moormouth-side coastal run stays clear up to the map seam.
  if (routeId === 'victoria-1') return artX < 0
  // Approximate eastern approach to the Outer Coral Sea on the 2048-wide map.
  if (routeId === 'colonial-1') {
    // Safe passage through Droshenie Strait and around its eastern bend.
    if (wrappedX >= 1420 && artY * 1024 / 10800 >= 590) return false
    return wrappedX > 820
  }
  // The northern route continues across the eastern map edge to Moormouth.
  if (routeId === 'victoria-2') return artX < 21600
  return false
}
