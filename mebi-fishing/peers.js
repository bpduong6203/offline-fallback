import { signals } from './catalog.js';

// Only the lower seat key offers. No third-party ICE service or host dependency.
export function createPeers(uid) {
  const links = new Map();
  let session, seat, serial = 0;
  const connected = link => link?.channel?.readyState === 'open' && link.pc.connectionState === 'connected';
  function drop(key) {
    const link = links.get(key);
    links.delete(key);
    link?.pc.close();
  }
  function reset() {
    for (const key of links.keys()) drop(key);
    session = seat = null;
  }
  function bind(link, channel) {
    if (channel.label !== 'fishing-v1' || link.channel) return channel.close();
    link.channel = channel;
    channel.onmessage = ({ data }) => {
      if (typeof data !== 'string' || data.length > 128) return;
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (!Number.isSafeInteger(msg?.seq) || msg.seq <= link.seq) return;
      link.seq = msg.seq;
      const now = performance.now();
      if (typeof msg.held === 'boolean') link.pull = { held: msg.held, at: now };
      if (Number.isInteger(msg.signal) && signals[msg.signal] && now - (link.emoji?.at ?? -Infinity) >= 1950)
        link.emoji = { value: msg.signal, at: now };
    };
  }
  async function negotiate(link, incoming) {
    const { pc } = link;
    try {
      if (incoming) {
        await pc.setRemoteDescription({ type: link.offer ? 'answer' : 'offer', sdp: incoming.sdp });
        if (link.offer) return;
      } else bind(link, pc.createDataChannel('fishing-v1'));
      const publish = () => {
        if (pc.iceGatheringState !== 'complete' || !pc.localDescription) return;
        pc.onicegatheringstatechange = null;
        const { sdp } = pc.localDescription;
        if (sdp.length <= 3000 && JSON.stringify(sdp).length <= 3500)
          link.packet = { to: link.key, dest: link.session, round: link.round, sdp };
      };
      pc.onicegatheringstatechange = publish;
      await pc.setLocalDescription();
      publish();
    } catch { pc.close(); }
  }
  function sync(room, net) {
    if (!room || room.watch || room.me !== seat) return reset();
    for (const key of links.keys())
      if (!room.people.some(x => x.key === key && !x.away)) drop(key);
    if (!net) return;
    for (const [key, link] of links)
      if (!net.peers.some(x => x.key === key && x.session === link.session)) drop(key);
    for (const peer of net.peers) {
      const { key } = peer;
      const incoming = net.mail.find(x => x.from === key && x.session === peer.session);
      const offer = seat < key;
      const old = links.get(key);
      if (old && offer && incoming?.round === old.round && old.pc.signalingState === 'have-local-offer')
        negotiate(old, incoming);
      if (offer ? old && (connected(old) || performance.now() < old.retry)
                : !incoming || old?.round === incoming.round) continue;
      drop(key);
      try {
        const pc = new RTCPeerConnection({ iceServers: [] });
        const link = { ...peer, pc, offer, round: offer ? uid() : incoming.round,
          seq: 0, retry: performance.now() + 20000 };
        links.set(key, link);
        pc.ondatachannel = e => bind(link, e.channel);
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed') pc.close();
        };
        negotiate(link, offer ? null : incoming);
      } catch { /* Continue with HTTP. */ }
    }
  }
  return {
    reset, sync,
    packet(key) {
      if (!globalThis.RTCPeerConnection) return;
      if (key !== seat) { reset(); seat = key; session = uid(); }
      const link = [...links.values()].find(x => x.packet);
      const net = { v: 1, session, ...link?.packet };
      if (link) delete link.packet;
      return net;
    },
    count() {
      return [...links.values()].filter(connected).length;
    },
    send(fields) {
      const data = JSON.stringify({ seq: ++serial, ...fields });
      for (const { channel } of links.values())
        if (channel?.readyState === 'open' && channel.bufferedAmount < 4096)
          try { channel.send(data); } catch { /* Closing. */ }
    },
    // Return a drawing-only copy. Never change a snapshot or an input.
    display(player, clock) {
      const link = links.get(player.key);
      if (!connected(link)) return player;
      const now = performance.now();
      const { pull, emoji } = link;
      if (pull && player.phase === 'REELING' && now - pull.at < 500)
        player = { ...player, held: pull.held };
      if (emoji && now - emoji.at < 2300 && !(clock - player.signal?.at < 2300))
        player = { ...player, signal: { value: emoji.value, at: clock - (now - emoji.at) } };
      return player;
    },
  };
}
