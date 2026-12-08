// @ts-nocheck — sky99 NanoStream/WebRtcStream.jsx ki copy (logic same)
import React, { useEffect, useRef, useState } from 'react';

// Casino TV — WebRTC (WHEP) se ~1s latency (HLS me 5-8s peeche chalta tha,
// users complain karte the ki cards/result pehle aa jaate hain, video baad me).
// MediaMTX (sky99 server) har casino game ko WebRTC pe bhi deta hai:
//   POST https://sky99.co/webrtc/<game>/whep  (SDP offer -> answer)
// Media seedha server se UDP 8189 (ya TCP 8190) pe aata hai.
//
// Fail-safe: 6s me pehla frame na aaye / connection fail / video 8s atka rahe
// to dobara try; baar baar fail ho to onFail() -> parent HLS player pe chala
// jaata hai (koi user bina TV ke nahi rehta).
const WEBRTC_BASE = 'https://tv.sky99.co/webrtc';
const FIRST_FRAME_TIMEOUT_MS = 8000; // match TV ka on-demand Opus path start hone me ~2-4s
const FROZEN_MS = 8000;
const MAX_RETRIES = 2;
// Match TV: source jhatkon me aata hai — chhota receiver buffer (~1s) chhote
// jhatke chhupa deta hai. Phir bhi 60s me 3+ freeze ho to HLS pe chale jao.
const MATCH_JITTER_TARGET_MS = 1000;
const FREEZE_WINDOW_MS = 60000;
const FREEZE_LIMIT = 3;

export default function WebRtcStream({ game, className, poster, muted = true, onFail }) {
  const videoRef = useRef(null);
  const [needsUnmute, setNeedsUnmute] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    video.muted = muted;
    let pc = null;
    let destroyed = false;
    let failures = 0;
    let firstFrameTimer = null;
    let lastT = -1;
    let lastAdvanceAt = Date.now();
    const isMatch = String(game).startsWith('match-');
    let lastFreezeCount = 0;
    let freezeTimes = [];
    let lastFramesReceived = -1;
    let lastFrameProgressAt = Date.now();

    const tryPlay = () => video.play().catch(() => {
      if (!video.muted) { video.muted = true; setNeedsUnmute(true); video.play().catch(() => {}); }
    });

    const close = () => {
      clearTimeout(firstFrameTimer);
      if (pc) { try { pc.close(); } catch { /* ignore */ } pc = null; }
    };

    const fail = () => {
      if (destroyed) return;
      close();
      failures += 1;
      if (failures > MAX_RETRIES) { destroyed = true; onFail?.(); return; }
      setTimeout(() => { if (!destroyed) connect(); }, 1000);
    };

    const connect = async () => {
      close();
      lastAdvanceAt = Date.now();
      try {
        pc = new RTCPeerConnection();
        const myPc = pc;
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.ontrack = (e) => {
          if (isMatch) {
            try { e.receiver.jitterBufferTarget = MATCH_JITTER_TARGET_MS; } catch { /* unsupported */ }
            try { e.receiver.playoutDelayHint = MATCH_JITTER_TARGET_MS / 1000; } catch { /* unsupported */ }
          }
          if (video.srcObject !== e.streams[0]) { video.srcObject = e.streams[0]; tryPlay(); }
        };
        pc.onconnectionstatechange = () => {
          if (myPc !== pc) return;
          if (pc.connectionState === 'failed') fail();
          // server ne stream band ki (source recorder restart) — 3s me wapas na aaye to reconnect
          if (pc.connectionState === 'disconnected') {
            setTimeout(() => { if (myPc === pc && pc.connectionState === 'disconnected') fail(); }, 3000);
          }
        };
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        // ICE gathering complete hone ka wait (non-trickle WHEP), max 2s
        await new Promise((res) => {
          if (pc.iceGatheringState === 'complete') return res();
          const t = setTimeout(res, 2000);
          pc.onicegatheringstatechange = () => { if (pc && pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } };
        });
        if (destroyed || myPc !== pc) return;
        // Match TV: relay AAC audio bhejta hai (WebRTC me nahi chalta), isliye
        // match-TV server "-rtc" path pe on-demand Opus wala copy deta hai.
        const rtcPath = String(game).startsWith('match-') ? `${game}-rtc` : game;
        const resp = await fetch(`${WEBRTC_BASE}/${rtcPath}/whep`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: pc.localDescription.sdp,
        });
        if (!resp.ok) throw new Error(`whep ${resp.status}`);
        const answer = await resp.text();
        if (destroyed || myPc !== pc) return;
        await pc.setRemoteDescription({ type: 'answer', sdp: answer });
        firstFrameTimer = setTimeout(() => { if (video.currentTime <= 0.05) fail(); }, FIRST_FRAME_TIMEOUT_MS);
      } catch {
        fail();
      }
    };

    const onPlaying = () => { clearTimeout(firstFrameTimer); failures = 0; };
    video.addEventListener('playing', onPlaying);

    // Frozen check — visible tab me video 8s tak aage na badhe to reconnect
    const frozenInterval = setInterval(() => {
      if (destroyed) return;
      if (document.visibilityState !== 'visible') { lastAdvanceAt = Date.now(); return; }
      const t = video.currentTime;
      if (t !== lastT) { lastT = t; lastAdvanceAt = Date.now(); return; }
      if (t > 0 && Date.now() - lastAdvanceAt > FROZEN_MS) { lastAdvanceAt = Date.now(); fail(); }
    }, 2000);

    // Match TV: baar baar atak raha ho to smooth HLS pe shift (zyada buffer)
    // Source recorder restart pe server WebRTC session band kar deta hai —
    // 4s tak koi naya frame na aaye to turant reconnect (8s frozen-wait nahi).
    const freezeInterval = isMatch ? setInterval(async () => {
      if (destroyed || !pc || document.visibilityState !== 'visible') { lastFrameProgressAt = Date.now(); return; }
      try {
        const myPc = pc;
        const stats = await pc.getStats();
        stats.forEach((r) => {
          if (r.type !== 'inbound-rtp' || r.kind !== 'video') return;
          const fr = r.framesReceived || 0;
          if (fr !== lastFramesReceived) { lastFramesReceived = fr; lastFrameProgressAt = Date.now(); }
        });
        if (myPc === pc && video.currentTime > 0 && Date.now() - lastFrameProgressAt > 4000) {
          lastFrameProgressAt = Date.now(); lastFramesReceived = -1; fail(); return;
        }
        stats.forEach((r) => {
          if (r.type !== 'inbound-rtp' || r.kind !== 'video' || typeof r.freezeCount !== 'number') return;
          if (r.freezeCount < lastFreezeCount) lastFreezeCount = 0; // naya connection
          const now = Date.now();
          for (let i = lastFreezeCount; i < r.freezeCount; i++) freezeTimes.push(now);
          lastFreezeCount = r.freezeCount;
          freezeTimes = freezeTimes.filter((t) => now - t < FREEZE_WINDOW_MS);
        });
        if (freezeTimes.length >= FREEZE_LIMIT && !destroyed) { destroyed = true; close(); onFail?.(); }
      } catch { /* ignore */ }
    }, 1000) : null;

    const onVisibility = () => { if (document.visibilityState === 'visible') tryPlay(); };
    document.addEventListener('visibilitychange', onVisibility);

    connect();

    return () => {
      destroyed = true;
      clearInterval(frozenInterval);
      if (freezeInterval) clearInterval(freezeInterval);
      document.removeEventListener('visibilitychange', onVisibility);
      video.removeEventListener('playing', onPlaying);
      close();
      try { video.srcObject = null; } catch { /* ignore */ }
    };
  }, [game, muted]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <video ref={videoRef} className={className} poster={poster} autoPlay muted={muted} playsInline controls={false} />
      {needsUnmute && (
        <button
          onClick={() => { videoRef.current.muted = false; setNeedsUnmute(false); }}
          style={{
            position: 'absolute', bottom: 8, left: 8, zIndex: 2,
            background: 'rgba(0,0,0,.6)', color: '#fff', border: 'none',
            borderRadius: 4, padding: '4px 10px', fontSize: 13, cursor: 'pointer',
          }}
        >
          🔇 Tap for sound
        </button>
      )}
    </>
  );
}
