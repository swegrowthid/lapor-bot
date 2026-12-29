import { common } from "./common";
import { auth } from "./auth";
import { leaderboard } from "./leaderboard";
import { dashboard } from "./dashboard";
import { personal } from "./personal";
import { commands } from "./commands";
import type { TranslationShape } from "../types";

export const en = {
  common,
  auth,
  leaderboard,
  dashboard,
  personal,
  commands,
};

/** Every language file must match this shape. */
export type Translation = typeof en;
export type { TranslationShape };
