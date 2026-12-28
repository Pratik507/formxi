import {useEffect, useState} from 'react'

// Only the Python server declares this route. Pages works without a backend.
const endpoint = document.querySelector('meta[name="formxi-api"]')?.content
const keys = ['d1', 'trial', 'v13']

export function useForecast(game) {
  const [remote, setRemote] = useState(null)
  useEffect(() => {
    if (!endpoint) return
    const controller = new AbortController()
    const request = async () => {
      try {
        const res = await fetch(endpoint + '/predict?fixture_id=' + encodeURIComponent(game.id),
          {signal: controller.signal})
        if (!res.ok) throw new Error('Forecast unavailable')
        const data = await res.json()
        // A mismatched release must never change an existing pick or its grade.
        if (data.id !== game.id || data.home !== game.home || data.away !== game.away ||
            data.league !== game.league || !keys.every(key =>
              JSON.stringify(data[key]) === JSON.stringify(game[key]))) {
          throw new Error('Different forecast register')
        }
        if (!controller.signal.aborted) setRemote({id: game.id,
          game: {...game, d1:data.d1, trial:data.trial, v13:data.v13},
          source: 'Verified against the API register'})
      } catch {
        if (!controller.signal.aborted) setRemote({id:game.id, game,
          source: 'Using the bundled forecast. API verification unavailable.'})
      }
    }
    request()
    return () => controller.abort()
  }, [game])
  return remote?.id === game.id ? remote : {game}
}
