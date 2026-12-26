import gurbaninowService from "./gurbaninow.service.js";

export class SearchService {
  // Gurbani Search: GurbaniNow primary only (does not fall back to iGranth)
  async search(query, options = {}) {
    return gurbaninowService.search(query, options);
  }
}

export default new SearchService();
