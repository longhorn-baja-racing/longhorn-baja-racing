// Run with: npm run test:hub
import { test } from "node:test"
import assert from "node:assert/strict"
import { MAX_SEASON_DAYS, activeSeason, seasons, windowDays } from "./seasons.ts"

test("every seasonal window lasts a month at most, in leap and common years", () => {
  for (const season of seasons) {
    for (const year of [2026, 2027, 2028]) {
      const days = windowDays(season, year)
      assert.ok(days >= 1 && days <= MAX_SEASON_DAYS, season.id + " runs " + days + " days")
    }
  }
})

test("fall leaves in October and Christmas lights the week before Christmas", () => {
  assert.equal(activeSeason(new Date(2026, 8, 30)), null)
  assert.equal(activeSeason(new Date(2026, 9, 1))?.season.id, "autumn")
  assert.equal(activeSeason(new Date(2026, 9, 31))?.season.id, "autumn")
  assert.equal(activeSeason(new Date(2026, 10, 1)), null)
  assert.equal(activeSeason(new Date(2026, 10, 30)), null)
  assert.equal(activeSeason(new Date(2026, 11, 1)), null)
  assert.equal(activeSeason(new Date(2026, 11, 17)), null)
  assert.equal(activeSeason(new Date(2026, 11, 18))?.season.id, "christmas")
  assert.equal(activeSeason(new Date(2026, 11, 25))?.season.id, "christmas")
  assert.equal(activeSeason(new Date(2026, 11, 26)), null)
  assert.equal(activeSeason(new Date(2027, 0, 1)), null)
  const christmas = activeSeason(new Date(2026, 11, 20))!
  assert.equal(christmas.ends?.getMonth(), 11)
  assert.equal(christmas.ends?.getDate(), 25)
})

test("every other day is plain", () => {
  for (let month = 0; month < 12; month++) {
    for (const day of [1, 15, 28]) {
      const decorated = activeSeason(new Date(2027, month, day)) !== null
      assert.equal(decorated, month === 9 || (month === 11 && day >= 18 && day <= 25), (month + 1) + "/" + day)
    }
  }
})
