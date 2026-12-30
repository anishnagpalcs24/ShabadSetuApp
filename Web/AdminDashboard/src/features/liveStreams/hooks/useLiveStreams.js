import { useCallback, useEffect, useState } from "react";
import liveStreamsService from "../services/liveStreamsService.js";

export function useLiveStreams() {
  const [streams, setStreams] = useState([]);
  const [liveKirtanAudio, setLiveKirtanAudio] = useState(null);
  const [streamingInfra, setStreamingInfra] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setError("");
    try {
      const data = await liveStreamsService.list();
      setStreams(data?.streams || []);
      setLiveKirtanAudio(data?.liveKirtanAudio || null);
      setStreamingInfra(data?.streamingInfra || null);
    } catch (err) {
      if (!silent) {
        setError(err.message || "Failed to load live streams.");
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return {
    streams,
    liveKirtanAudio,
    streamingInfra,
    loading,
    error,
    reload: load,
  };
}

export default useLiveStreams;
