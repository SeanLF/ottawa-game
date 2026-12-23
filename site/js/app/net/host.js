export function joinHost(room) {
  const stops = [];
  const drop = () => {};
  return {
    presence(patch) {
      room.presence(patch).catch(drop);
    },
    onPeers(fn) {
      stops.push(
        room.onPeers(({ peers }) =>
          fn(peers.filter((p) => !p.sameTab).map(({ peer, presence }) => ({ peer, presence }))),
        ),
      );
    },
    emit(topic, data) {
      room.emit(topic, data).catch(drop);
    },
    on(topic, fn) {
      stops.push(room.on(topic, ({ peer, sameTab, data }) => sameTab || fn({ peer, data })));
    },
    leave() {
      for (const stop of stops) stop();
      room.presence({ id: null, at: null }).catch(drop);
    },
  };
}
