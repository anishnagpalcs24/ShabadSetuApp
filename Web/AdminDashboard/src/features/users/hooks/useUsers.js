import { useCallback, useEffect, useState } from "react";
import usersService from "../services/usersService.js";

export function useUsers() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await usersService.list({ search, status });
      setUsers(res?.users || []);
    } catch (err) {
      setError(err.message || "Failed to load user directory.");
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    load();
  }, [load]);

  return {
    search,
    setSearch,
    status,
    setStatus,
    users,
    loading,
    error,
    reload: load,
  };
}

export default useUsers;
