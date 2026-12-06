// How long to wait before the next try of a failed delivery. Each failure doubles the wait.
const BASE_DELAY_MS = 1000;

export function retryDelay(attempts: number): number {
  return BASE_DELAY_MS * 2 ** attempts;
}
