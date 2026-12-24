export const FESTIVE_FLYBY_CHANCE = 0.05;

export function shouldShowFestiveFlyby(roll) {
  return roll >= 0 && roll < FESTIVE_FLYBY_CHANCE;
}
