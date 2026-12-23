import { readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { joinHost } from '../site/js/app/net/host.js';

it('passes on everyone but this tab, and hands over only a label and what they set', () => {
  const heard = [];
  let peers;
  let event;
  const port = joinHost({
    presence: async () => {},
    emit: async () => {
      throw new Error('not_permitted');
    },
    onPeers(fn) {
      peers = fn;
      return () => heard.push('stopped');
    },
    on(_, fn) {
      event = fn;
      return () => {};
    },
  });
  port.onPeers((all) => heard.push(all));
  port.on('bell', (e) => heard.push(e));
  const other = { peer: 'b', by: 'account', isMe: true, sameTab: false, presence: { at: [] } };
  peers({ peers: [{ peer: 'a', sameTab: true, presence: {} }, other] });
  event({ peer: 'a', sameTab: true, data: 1 });
  event({ peer: 'b', by: 'account', sameTab: false, data: 2 });
  port.emit('bell', null);
  port.leave();
  expect(heard).toEqual([[{ peer: 'b', presence: { at: [] } }], { peer: 'b', data: 2 }, 'stopped']);
});

it('keeps models in files the host serves to visitors, which a .glb is not', () => {
  const names = readdirSync(new URL('../site/models', import.meta.url));
  expect(names).toContain('tram.bin');
  expect(names.filter((name) => name.endsWith('.glb'))).toEqual([]);
});
