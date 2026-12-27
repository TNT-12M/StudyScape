import { phpAction } from '@/api/php'

const get = (action, payload = {}) => phpAction(action, payload, { method: 'GET' })
const post = (action, payload = {}) => phpAction(action, payload)

export const gameApi = {
  islandBootstrap: () => get('game_island_bootstrap'),
  islandLeaderboard: payload => get('game_island_leaderboard', payload),
  islandSaveProgress: payload => post('game_island_save_progress', payload),
  islandCheckin: () => post('game_island_checkin'),
  pkQuestions: payload => get('game_pk_questions', payload),
  pkAnswer: payload => post('game_pk_answer', payload),
  pkFinish: payload => post('game_pk_finish', payload),
  pkChallengeCreate: payload => post('game_pk_challenge_create', { payload }),
  pkChallengeGet: token => get('game_pk_challenge_get', { token }),
}
