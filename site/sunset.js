// One hour in half a minute. The city keeps its normal clock,
// sun, weather and street simulations. Only the playback controls are new.
export function watchSunset({ st, mv, set, azimuth, date, hm, light, poke, icon, save, done }) {
  const { now, day, min, rate, az, tilt, look, mode } = st;
  const underground = mv.xOn, start = set - 36;
  const player = document.createElement('dialog');
  player.id = 'evening';
  player.setAttribute('aria-label', 'Sunset time lapse');
  player.innerHTML = `
    <div class="reel">
      <output aria-live="polite"></output>
      <div class="reelTitle"><strong></strong><span></span></div>
      <div class="reelTrack"><input type="range" min="0" max="60" step=".1" aria-label="Time in New York"></div>
      <div class="reelButtons">
        <button class="play" aria-label="Pause" title="Pause" autofocus><svg viewBox="0 0 18 18" aria-hidden="true"><path/></svg></button>
        <button class="face" aria-pressed="false">Face the sun</button>
        <button class="still" aria-label="Save this frame" title="Save this frame"><svg class="icon"></svg></button>
        <button class="done" title="Return to the previous time and view">Done</button>
      </div>
    </div>`;
  const $ = q => player.querySelector(q);
  const play = $('.play'), face = $('.face'), scrub = $('input'), time = $('strong');
  icon($('.still svg'), 'camera');
  $('.still').onclick = save;
  $('span').textContent = date + '  ·  Sunset ' + hm(set);
  document.body.append(player);
  let elapsed = 0, playing = false, facing = false, shown = -1;
  function run(on) {
    playing = on;
    st.rate = on ? 120 : 0;
    const label = on ? 'Pause' : elapsed >= 60 ? 'Replay' : 'Play';
    play.setAttribute('aria-label', label);
    play.title = label;
    $('.play path').setAttribute('d', on ? 'M4 2h3v14H4z M11 2h3v14h-3z' : 'M4 2l12 7-12 7z');
  }
  function seek(m, force = false) {
    elapsed = Math.min(60, m);
    if (elapsed >= 60) run(false);
    st.min = start + elapsed;
    if (force || Math.abs(st.min - st.lm) >= .25 || !playing) { light(); poke(); }
    if (force || Math.floor(st.min) !== shown) {
      shown = Math.floor(st.min);
      time.textContent = hm(shown);
      scrub.setAttribute('aria-valuetext', time.textContent);
    }
    if (playing || force || elapsed >= 60) scrub.value = elapsed;
  }
  play.onclick = () => {
    if (elapsed >= 60) seek(0, true);
    run(!playing);
  };
  scrub.oninput = () => { run(false); seek(+scrub.value); };
  face.onclick = () => {
    facing = !facing;
    face.setAttribute('aria-pressed', facing);
    face.textContent = facing ? 'Original view' : 'Face the sun';
    st.az = facing ? azimuth : az;
    if (st.walk) st.look = facing ? 2 : look;
    else st.tilt = facing ? Math.min(tilt, 8) : tilt;
    poke();
  };
  // The range keeps native arrow-key and touch controls.
  player.onkeydown = e => {
    if (e.code === 'Space' && !e.target.matches('button')) { e.preventDefault(); play.click(); }
  };
  function close() {
    if (!player.isConnected) return;
    player.close();
    player.remove();
    Object.assign(st, { now, day, min, rate, az, tilt, look, mode });
    mv.xOn = underground;
    done();
  }
  player.oncancel = e => { e.preventDefault(); close(); };
  $('.done').onclick = close;
  st.now = false;
  st.mode = 0;
  mv.xOn = false;
  player.showModal();
  run(true);
  seek(0, true);
  return { close, step(dt) {
    if (playing && !document.hidden) seek(elapsed + 2 * Math.min(dt, .25));
  }};
}
