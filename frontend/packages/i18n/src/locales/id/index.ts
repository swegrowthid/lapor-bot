import { common } from "./common";
import { auth } from "./auth";
import { leaderboard } from "./leaderboard";
import { dashboard } from "./dashboard";
import { personal } from "./personal";
import { commands } from "./commands";
import type { Translation, TranslationShape } from "../en";

export const id: TranslationShape<Translation> = {
  common,
  auth,
  leaderboard,
  dashboard,
  personal,
  commands,
};
