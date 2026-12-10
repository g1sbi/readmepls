import HomeSpotlight from "$lib/components/home/HomeSpotlight.svelte";
import ContinueReading from "$lib/components/home/ContinueReading.svelte";
import { loadContinueReading, loadPick } from "./load.js";
import type { AnyHomeModule, HomeModule } from "./modules.js";
import type { ArticleRecord } from "../article/record.js";
import type { ContinueData } from "./load.js";

const pick: HomeModule<ArticleRecord> = {
  id: "pick",
  slot: "feature",
  load: (pb) => loadPick(pb),
  component: HomeSpotlight,
};

const continueReading: HomeModule<ContinueData> = {
  id: "continue",
  slot: "side",
  load: (pb) => loadContinueReading(pb),
  component: ContinueReading,
};

/** Home's modules, in render order within each slot. #15's goal tile joins
 *  the `side` slot, above Continue reading. */
export const HOME_MODULES: AnyHomeModule[] = [pick, continueReading];
