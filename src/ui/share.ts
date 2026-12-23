export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export async function shareScore(score: number): Promise<ShareResult> {
  const text = `I scored ${score.toLocaleString("en-US")} in Snow Contest. Beat me!`;
  const url = location.origin + location.pathname;
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({ title: "Snow Contest", text, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "copied";
  } catch {
    return "failed";
  }
}
