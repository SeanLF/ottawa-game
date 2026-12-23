import { joinHost } from './host.js';
import { joinTabs } from './tabs.js';

export async function join() {
  const room = await window.claude?.use('room').catch(() => null);
  if (room) return joinHost(room);
  return 'BroadcastChannel' in window ? joinTabs() : null;
}
