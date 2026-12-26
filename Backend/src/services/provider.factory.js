import gurbaninowService from "./gurbaninow.service.js";
import logger from "../utils/logger.js";

/**
 * Returns the primary regular Gurbani data provider (GurbaniNow).
 * iGranth and Gurbani Soul remain dedicated to Hukamnama / SundarGutka collections.
 */
export const getGurbaniProvider = () => {
  return gurbaninowService;
};

export const getActiveProviderName = () => {
  return "gurbaninow";
};

logger.info("Initialized regular Gurbani provider: gurbaninow");

export default getGurbaniProvider;
