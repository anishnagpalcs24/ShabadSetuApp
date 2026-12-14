import app from "../src/app.js";

export default function handler(req, res) {
  if (
    typeof req.url === "string" &&
    req.url.includes("__vercel_path=")
  ) {
    const parsed = new URL(req.url, "http://localhost");
    const restoredPath = parsed.searchParams.get("__vercel_path");
    if (restoredPath) {
      parsed.searchParams.delete("__vercel_path");
      const remainingQuery = parsed.searchParams.toString();
      const normalizedPath = restoredPath.startsWith("/")
        ? restoredPath
        : `/${restoredPath}`;
      req.url = remainingQuery
        ? `${normalizedPath}?${remainingQuery}`
        : normalizedPath;
    }
  }

  return app(req, res);
}
