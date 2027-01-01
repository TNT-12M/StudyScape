import { phpAction } from '@/api/php'

const get = (action, payload = {}) => phpAction(action, payload, { method: 'GET' })
const post = (action, payload = {}) => phpAction(action, payload)

export const gameApi = {
  islandBootstrap: () => get('game_island_bootstrap'),
  islandSaveProgress: payload => post('game_island_save_progress', payload),
  islandCheckin: () => post('game_island_checkin'),
  islandDailyBootstrap: () => get('game_island_daily_bootstrap'),
  islandDailySubmit: payload => post('game_island_daily_submit', payload),
  islandDailyLeaderboard: () => get('game_island_daily_leaderboard'),
  islandLeaderboard: payload => get('game_island_leaderboard', payload),
  islandQuestions: payload => get('game_island_questions', payload),
  islandAnswer: payload => post('game_island_answer', payload),
  islandPower: payload => post('game_island_power', payload),
  islandWrongList: () => get('game_island_wrong_list'),
  islandWrongAdd: payload => post('game_island_wrong_add', payload),
  islandWrongRemove: payload => post('game_island_wrong_remove', payload),
  islandWrongClear: () => post('game_island_wrong_clear'),
  islandBuildUpgrade: payload => post('game_island_build_upgrade', payload),
  islandHarvest: payload => post('game_island_harvest', payload),
  islandGift: () => post('game_island_gift'),
  pkResultSubmit: payload => post('game_pk_result_submit', payload),
  pkStats: payload => get('game_pk_stats', payload),
  pkQuestions: payload => get('game_pk_questions', payload),
  pkAnswer: payload => post('game_pk_answer', payload),
  pkPower: payload => post('game_pk_power', payload),
  pkFinish: payload => post('game_pk_finish', payload),
  pkChallengeCreate: payload => post('game_pk_challenge_create', { payload }),
  pkChallengeGet: token => get('game_pk_challenge_get', { token }),
  pkChallengeSubmit: payload => post('game_pk_challenge_submit', payload),
}
