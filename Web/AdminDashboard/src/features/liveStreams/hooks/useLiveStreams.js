import { useCallback, useEffect, useState } from "react";
import liveStreamsService from "../services/liveStreamsService.js";

export function useLiveStreams() {
  const [streams, setStreams] = useState([]);
  const [liveKirtanAudio, setLiveKirtanAudio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await liveStreamsService.list();
      setStreams(data?.streams || []);
      setLiveKirtanAudio(data?.liveKirtanAudio || null);
    } catch (err) {
      setError(err.message || "Failed to load live streams.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    streams,
    liveKirtanAudio,
    loading,
    error,
    reload: load,
  };
}

export default useLiveStreams;
