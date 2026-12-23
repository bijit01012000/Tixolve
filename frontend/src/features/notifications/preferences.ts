// Per-browser preference. Not sensitive, so localStorage is fine (tokens never go there).
const KEY = 'tixolve.popups'

export const popupsEnabled    = () => localStorage.getItem(KEY) !== 'off'
export const setPopupsEnabled = (on: boolean) => localStorage.setItem(KEY, on ? 'on' : 'off')
