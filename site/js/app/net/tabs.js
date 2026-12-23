const BEAT = 4000;
const GONE = 130000;

export function joinTabs() {
  const line = new BroadcastChannel('ottawa-3000');
  const me = crypto.randomUUID();
  const peers = new Map();
  const topics = new Map();
  let mine = {};
  let listen = () => {};

  const send = (what) => line.postMessage({ from: me, ...what });
  const tell = () => listen([...peers].map(([peer, { presence }]) => ({ peer, presence })));
  const here = () => send({ presence: mine });
  line.onmessage = ({ data }) => {
    if (typeof data?.from !== 'string') return;
    if (data.bye) peers.delete(data.from);
    else if (data.topic) topics.get(data.topic)?.({ peer: data.from, data: data.data });
    else if (data.presence && typeof data.presence === 'object') {
      if (!peers.has(data.from)) here();
      peers.set(data.from, { presence: data.presence, at: Date.now() });
    }
    tell();
  };
  const beat = setInterval(() => {
    here();
    for (const [peer, { at }] of peers) if (Date.now() - at > GONE) peers.delete(peer);
    tell();
  }, BEAT);
  const leave = () => {
    clearInterval(beat);
    send({ bye: true });
    line.close();
  };
  addEventListener('pagehide', leave, { once: true });

  return {
    presence(patch) {
      mine = { ...mine, ...patch };
      here();
    },
    onPeers(fn) {
      listen = fn;
    },
    emit: (topic, data) => send({ topic, data }),
    on: (topic, fn) => topics.set(topic, fn),
    leave() {
      removeEventListener('pagehide', leave);
      leave();
    },
  };
}
