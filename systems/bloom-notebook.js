// The counts are fictional observations for this field exercise.
export function createBloomNotebook(hud, landmarks, progress) {
  const quad = landmarks.find(place => place.name === 'The Quad');
  const square = landmarks.find(place => place.name === 'Red Square');
  const notebook = document.createElement('details');
  notebook.hidden = true;
  notebook.innerHTML = `
    <summary>Quad cherry-blossom field note</summary>
    <p data-note aria-live="polite"></p>
    <button type="button" data-record>Record branch sample</button>
    <button type="button" data-early>Before peak</button>
    <button type="button" data-peak>Peak bloom</button>
    <p>Peak bloom begins when 70% of blossoms have emerged.
      <a href="https://sefs.uw.edu/2024/03/sefs-researchers-predict-peak-cherry-tree-bloom-time/" target="_blank" rel="noopener">UW School of Environmental and Forest Sciences</a>
    </p>`;
  hud.append(notebook);
  const note = notebook.querySelector('[data-note]');
  const record = notebook.querySelector('[data-record]');
  const early = notebook.querySelector('[data-early]');
  const peak = notebook.querySelector('[data-peak]');
  let view;
  let lastPosition;

  function update(position) {
    lastPosition = position;
    const near = place => Math.hypot(position.x - place.x, position.z - place.z) <= 24;
    const phase = progress.state.bloomNote;
    const canRecord = phase === 'new' && near(quad);
    const canFile = phase === 'sampled' && near(square);
    const next = canRecord ? 'record' : canFile ? 'file' : phase;
    if (next === view) return;
    view = next;
    notebook.hidden = phase === 'new' && !canRecord;
    record.hidden = !canRecord;
    early.hidden = peak.hidden = !canFile;
    const messages = {
      record: 'Look along a Yoshino cherry branch in The Quad. In this fictional sample, 14 blossoms have emerged and 6 buds are still closed.',
      sampled: 'Field note: 14 of 20 blossoms emerged. Walk south to Red Square, in front of Suzzallo Library, to file your call.',
      file: 'At Red Square, review your fictional Quad sample: 14 of 20 blossoms emerged. Which call fits?',
      filed: 'Field note filed: 14 of 20 is 70%. The sample reached peak bloom. Reward: 50 XP.'
    };
    note.textContent = messages[next] || '';
  }

  record.onclick = () => {
    if (view === 'record') progress.recordBloomSample();
    update(lastPosition);
  };
  early.onclick = () => {
    if (view === 'file') note.textContent = 'Count the 6 closed buds too. Divide 14 emerged blossoms by all 20, then try your call again.';
  };
  peak.onclick = () => {
    if (view === 'file') progress.fileBloomNote();
    update(lastPosition);
  };
  return update;
}
