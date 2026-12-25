import apiRequest from "../../../shared/services/apiClient.js";

export const liveStreamsService = {
  list: (status = "") => {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiRequest(`/admin/live-streams${suffix}`);
  },

  create: (payload) =>
    apiRequest("/admin/live-streams", {
      method: "POST",
      body: payload,
    }),

  update: (id, payload) =>
    apiRequest(`/admin/live-streams/${id}`, {
      method: "PATCH",
      body: payload,
    }),

  end: (id) =>
    apiRequest(`/admin/live-streams/${id}/end`, {
      method: "POST",
    }),

  syncYouTube: () =>
    apiRequest("/admin/live-streams/sync", {
      method: "POST",
    }),

  remove: (id) =>
    apiRequest(`/admin/live-streams/${id}`, {
      method: "DELETE",
    }),

  uploadThumbnail: ({ fileName, mimeType, dataBase64 }) =>
    apiRequest("/admin/live-streams/thumbnail", {
      method: "POST",
      body: { fileName, mimeType, dataBase64 },
    }),
};

export default liveStreamsService;
