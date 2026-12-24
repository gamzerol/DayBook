// No credentials are broadcast; other tabs discard their previous account's query cache by reloading.
export function notifySessionChange() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("daybook-auth");
  channel.postMessage("changed");
  channel.close();
}
export function subscribeSessionChange(callback: () => void) {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const channel = new BroadcastChannel("daybook-auth");
  channel.onmessage = () => callback();
  return () => channel.close();
}
