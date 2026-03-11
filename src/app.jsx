import { createSignal, createMemo, createEffect, onMount, Show, For } from 'solid-js';
import { render, Portal } from 'solid-js/web';
import { createSnapGrid }           from './geometry/snapGrid.js';
import { createFramework }          from './domain/hankin/framework.js';
import { createContactAngle }       from './domain/hankin/contactAngle.js';
import { createDomainHankin }       from './domain/hankin/domainHankin.js';
import { createFrameworkCircle }    from './domain/circle/dividedCircle.js';
import { createChordFamily }        from './domain/circle/chordFamily.js';
import { canonicalRosetteRatio }    from './domain/circle/concentricCircles.js';
import { createStrandNetwork }      from './domain/shared/strandNetwork.js';
import { createInterlace }          from './domain/shared/interlace.js';
import { createSymmetryField }      from './domain/shared/symmetryField.js';
import { createStampEditor }        from './stamp/editor.js';
import { groupForFold }             from './wallpaperGroups/index.js';
import { attachStampView }          from './renderer/stampView.js';
import { attachPatternView }        from './renderer/patternView.js';
import { createReferenceImage }     from './renderer/referenceImage.js';
import { PRESETS, DEFAULT_PRESET }  from './presets/index.js';
import { RATIO_NAMES }             from './stamp/proportions.js';
import { mapToDomain }             from './domain/shared/motifToDomain.js';
import { RATIO_METADATA, getRatioDescription, MATHEMATICS_OF_BEAUTY_TEXT } from './stamp/ratioMetadata.js';

export default function App() {
  // ── Persistence ──────────────────────────────────────────────────
  const STORAGE_KEY = 'islageo-state';
  const savedState = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

  // ── Shared parameters ────────────────────────────────────────────
  const [n,             setN]             = createSignal(savedState.n || DEFAULT_PRESET.n);
  const [scale,         setScale]         = createSignal(savedState.scale || 150);
  const [method,        setMethod]        = createSignal(savedState.method || DEFAULT_PRESET.method);
  const [showInterlace, setShowInterlace] = createSignal(savedState.showInterlace ?? false);
  const [visibleRatios, setVisibleRatios] = createSignal(new Set(savedState.visibleRatios || []));
  const [selectedPreset, setPreset]       = createSignal(PRESETS.find(p => p.id === savedState.selectedPresetId) || null);
  const [toast, setToast]                 = createSignal(null);
  const [stampZoom, setStampZoom]         = createSignal(1);
  const [snappingEnabled, setSnappingEnabled] = createSignal(savedState.snappingEnabled ?? true);

  // ── Hankin parameters ────────────────────────────────────────────
  const [rawAngle,   setRawAngle]   = createSignal(savedState.rawAngle || DEFAULT_PRESET.params.rawAngle || 60);

  // ── Circle parameters ────────────────────────────────────────────
  const [step,       setStep]       = createSignal(savedState.step || DEFAULT_PRESET.params.step || 3);
  const [innerScale, setInnerScale] = createSignal(savedState.innerScale ?? DEFAULT_PRESET.params.innerScale ?? null);

  const framework = createFramework(n, scale);
  const group     = createMemo(() => groupForFold(n()));
  const refImageObj = createReferenceImage(group, scale, savedState);
  const [showDomain, setShowDomain] = createSignal(savedState.showDomain ?? true);
  const [imageBase64, setImageBase64] = createSignal(savedState.refImageBase64 || null);

  // ── Grouped Presets for UI ───────────────────────────────────────
  const groupedPresets = createMemo(() => {
    const groups = {};
    PRESETS.forEach(p => {
      if (!groups[p.n]) groups[p.n] = [];
      groups[p.n].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => Number(a) - Number(b));
  });

  // ── Stamp editor ─────────────────────────────────────────────────
  const stampEditor = createMemo(() => createStampEditor({
    wallpaperGroup: group(),
    n,
    scale,
    initialAuthoredSegments: savedState.authoredSegments || [],
    snappingEnabled
  }));

  // ── Persistence effect ───────────────────────────────────────────
  createEffect(() => {
    const state = {
      n: n(),
      scale: scale(),
      method: method(),
      showInterlace: showInterlace(),
      rawAngle: rawAngle(),
      step: step(),
      innerScale: innerScale(),
      authoredSegments: stampEditor().authoredSegments(),
      visibleRatios: Array.from(visibleRatios()),
      selectedPresetId: selectedPreset()?.id,
      showDomain: showDomain(),
      refImageBase64: imageBase64(),
      refImageAnchors: refImageObj.anchors(),
      refImageOffset: refImageObj.manualOffset(),
      refImageScale: refImageObj.manualScale(),
      refImageRotation: refImageObj.manualRotation(),
      refImageOpacity: refImageObj.opacity(),
      snappingEnabled: snappingEnabled()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        // If image is too big, try saving without it
        delete state.refImageBase64;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e2) {
          console.error("Failed to save state to localStorage even without image", e2);
        }
      } else {
        console.error("Failed to save state to localStorage", e);
      }
    }
  });

  // ── Snap grid ────────────────────────────────────────────────────
  const snap = createMemo(() => {
    framework.n(); framework.scale();
    return createSnapGrid(1e-4);
  });

  // ── Hankin path ──────────────────────────────────────────────────
  const contactAngle   = createContactAngle(rawAngle, framework);
  const hankinSegments = createDomainHankin(group, contactAngle, scale);

  // ── Circle path ──────────────────────────────────────────────────
  const outerCircle = createFrameworkCircle(framework, 1.0);
  const outerChords = createChordFamily(outerCircle, step);

  const innerRadius = createMemo(() =>
    innerScale() !== null
      ? framework.inscribedRadius() * innerScale()
      : canonicalRosetteRatio(framework.inscribedRadius(), n(), step())
  );
  const innerCircle = createFrameworkCircle(framework,
    createMemo(() => innerRadius() / framework.inscribedRadius())
  );
  const innerChords = createChordFamily(innerCircle, () => 1);

  // ── Feed generators into stamp as suggestions ─────────────────────
  createEffect(() => {
    const editor = stampEditor();
    const groupDef = group();
    const frame = framework;
    let rawSegments = [];

    switch (method()) {
      case 'hankin':  
        // Domain-native approach: no mapToDomain needed
        editor.setSuggestion(hankinSegments());         
        return;

      case 'circle':  
        rawSegments = outerChords.segments();   
        break;

      case 'rosette': 
        rawSegments = [
          ...outerChords.segments(), 
          ...innerChords.segments()
        ]; 
        break;
    }

    // Radial constructions (Circle/Rosette) still need the spatial adapter
    const domainReadySegments = mapToDomain(rawSegments, frame, groupDef);
    editor.setSuggestion(domainReadySegments);
  });

  // ── Downstream pipeline reads from stamp ──────────────────────────
  const snappedSegments = createMemo(() => {
    const s = snap();
    return stampEditor().activeSegments().map(seg => ({
      ...seg, start: s.add(seg.start), end: s.add(seg.end),
    }));
  });

  const network = createStrandNetwork(snappedSegments, snap);
  const woven   = createInterlace(network);
  const pattern = createSymmetryField(woven, network, framework,
                    () => ({ width: 800, height: 600 }));

  // ── Canvas refs ───────────────────────────────────────────────────
  let stampCanvas, patternCanvas;
  const [patternViewZoom, setPatternViewZoom] = createSignal(1);
  let resetPatternView = () => {};

  onMount(() => {
    attachStampView(stampCanvas, stampEditor, group, scale, visibleRatios, stampZoom);
    const pv = attachPatternView(patternCanvas, {
      symmetryField: pattern,
      interlace:     woven,
      showInterlace,
      contradictions: () => woven().contradictions,
      stampEditor:   stampEditor,
      group:         group,
      scale:         scale,
      refImageObj:   refImageObj,
      visibleRatios: visibleRatios,
      showDomain,
    });
    resetPatternView = pv.resetView;
    createEffect(() => setPatternViewZoom(pv.viewZoom()));

    // Restore image from Base64 if present
    const base64 = imageBase64();
    if (base64) {
      const img = new Image();
      img.onload = () => refImageObj.setImage(img);
      img.src = base64;
    }

    const handleKeyDown = (e) => {
      const isZ = e.key.toLowerCase() === 'z';
      const isY = e.key.toLowerCase() === 'y';
      const isMod = e.ctrlKey || e.metaKey;
      const isShift = e.shiftKey;

      if (isMod && isZ) {
        e.preventDefault();
        if (isShift) {
          stampEditor().redo();
        } else {
          stampEditor().undo();
        }
      } else if (isMod && isY) {
        e.preventDefault();
        stampEditor().redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const applyPreset = (preset) => {
    setPreset(preset);
    setN(preset.n);
    setMethod(preset.method);
    if (preset.params.rawAngle !== undefined) setRawAngle(preset.params.rawAngle);
    if (preset.params.step !== undefined) setStep(preset.params.step);
    if (preset.params.innerScale !== undefined) setInnerScale(preset.params.innerScale);

    // 2. Clear any existing claimed segments so the generator is fresh
    stampEditor().clearClaimed(); 

    // 3. Inject the micro edits
    stampEditor().loadMicroEdits(preset.microEdits);
  };

  const handleRefImageUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // If it's a completely different image name, we might want to reset,
        // but the user's request is "don't make me redo it", so let's keep them
        // the state is already restored from localStorage in savedState
        refImageObj.setImage(img);
        setImageBase64(event.target.result);
        refImageObj.setIsMovingImage(false);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const exportToConsole = () => {
    const params = {};
    if (method() === 'hankin') params.rawAngle = rawAngle();
    if (method() === 'circle' || method() === 'rosette') params.step = step();
    if (method() === 'rosette') params.innerScale = innerScale();

    const editor = stampEditor();
    const currentScale = scale();
    
    const microEdits = {
      hiddenSuggestedIndices: Array.from(editor.hiddenSuggestions()),
      authoredSegments: editor.authoredSegments().map(seg => ({
        start: { x: seg.start.x / currentScale, y: seg.start.y / currentScale },
        end:   { x: seg.end.x   / currentScale, y: seg.end.y   / currentScale }
      }))
    };

    const preset = {
      id: `exported-${Date.now()}`,
      name: 'Exported Preset',
      tradition: 'Custom',
      description: 'Hand-authored or modified from editor',
      n: n(),
      method: method(),
      params,
      microEdits
    };

    const json = JSON.stringify(preset, null, 2);
    console.log("EXPORTED PRESET JSON:");
    console.log(json);
    navigator.clipboard.writeText(json).then(() => {
      setToast('Copied to clipboard!');
      setTimeout(() => setToast(null), 2000);
    }).catch(err => {
      console.error('Could not copy text: ', err);
      setToast('Failed to copy');
    });
  };

  const [showBeautyTooltip, setShowBeautyTooltip] = createSignal(false);
  let beautyTooltipTriggerRef;

  const [showContactTooltip, setShowContactTooltip] = createSignal(false);
  let contactTooltipTriggerRef;

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#111', color: '#eee', 'font-family': 'sans-serif' }}>

      {/* Left panel: stamp + controls */}
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px',
                    padding: '16px', width: '360px', 'border-right': '1px solid #333', 'overflow-y': 'auto' }}>

        {/* Title */}
        <h1 style={{ margin: '0 0 10px 0', 'font-size': '18px', color: '#c8a04a' }}>Islamic Geometry Engine</h1>

        {/* Stamp canvas */}
        <div>
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', 'margin-bottom': '4px' }}>
            <div style={{ 'font-size': '11px', color: '#888' }}>Fundamental Domain — edit here</div>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={() => setSnappingEnabled(!snappingEnabled())}
                style={{
                  background: snappingEnabled() ? '#c8a04a' : '#2a2a2a',
                  color: snappingEnabled() ? '#111' : '#aaa',
                  border: '1px solid #444', padding: '2px 8px',
                  'font-size': '10px', 'border-radius': '4px', cursor: 'pointer'
                }}
              >
                Snap: {snappingEnabled() ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => setStampZoom(z => z === 1 ? 2 : 1)}
                style={{
                  background: stampZoom() === 2 ? '#c8a04a' : '#2a2a2a',
                  color: stampZoom() === 2 ? '#111' : '#aaa',
                  border: '1px solid #444', padding: '2px 8px',
                  'font-size': '10px', 'border-radius': '4px', cursor: 'pointer'
                }}
              >
                {stampZoom() === 1 ? '2×' : '1×'}
              </button>
            </div>
          </div>
          <canvas ref={stampCanvas} 
                  width={320 * (window.devicePixelRatio || 1)} 
                  height={320 * (window.devicePixelRatio || 1)}
                  style={{ width: '320px', height: '320px', background: '#0d0805', cursor: 'crosshair',
                           border: '1px solid #333', 'border-radius': '4px' }} />
        </div>

        {/* Legend */}
        <div style={{ 'font-size': '11px', color: '#888', display: 'flex', gap: '12px' }}>
          <span><span style={{ color: 'rgba(100,150,255,0.7)', 'margin-right': '4px' }}>■</span>Suggested</span>
          <span><span style={{ color: '#c8a04a', 'margin-right': '4px' }}>■</span>Authored</span>
        </div>

        {/* Ratio Labels Selectors */}
        <Show when={stampEditor().proportionalGrid().length > 0}>
          <div style={{ 'margin-top': '8px' }}>
            <div style={{ 'font-size': '11px', color: '#888', 'margin-bottom': '6px', 'display': 'flex', 'align-items': 'center', 'gap': '6px' }}>
              <span>Show Ratio Labels</span>
              <div 
                ref={beautyTooltipTriggerRef}
                onMouseEnter={() => setShowBeautyTooltip(true)}
                onMouseLeave={() => setShowBeautyTooltip(false)}
                style={{ cursor: 'help', color: '#c8a04a', 'font-size': '12px', 'font-weight': 'bold' }}
              >
                ⓘ
                <Show when={showBeautyTooltip()}>
                  <Portal>
                    <div class="info-tooltip" style={{
                      display: 'block',
                      position: 'fixed',
                      top: beautyTooltipTriggerRef ? `${beautyTooltipTriggerRef.getBoundingClientRect().bottom + 8}px` : '0',
                      left: beautyTooltipTriggerRef ? `${beautyTooltipTriggerRef.getBoundingClientRect().left}px` : '0',
                      'z-index': 99999
                    }}>
                      <div style={{ 'font-weight': 'bold', 'margin-bottom': '6px', color: '#c8a04a' }}>The Mathematics of Beauty</div>
                      <div style={{ 'line-height': '1.4', 'font-size': '11px', 'color': '#eee', 'white-space': 'pre-line' }}>
                        {MATHEMATICS_OF_BEAUTY_TEXT.trim().replace('### The Mathematics of Beauty\n', '')}
                      </div>
                    </div>
                  </Portal>
                </Show>
              </div>
            </div>
            <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
              <For each={RATIO_NAMES.filter(r => stampEditor().proportionalGrid().some(p => p.labels.includes(r)))}>
                {ratio => {
                  const isGoverning = RATIO_METADATA[ratio]?.descriptions?.[n().toString()];
                  return (
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
                      <label style={{ 
                        'font-size': '11px', 
                        display: 'flex', 
                        'align-items': 'center', 
                        gap: '6px', 
                        cursor: 'pointer',
                        color: visibleRatios().has(ratio) ? '#eee' : '#aaa'
                      }}>
                        <input type="checkbox" 
                          checked={visibleRatios().has(ratio)}
                          onChange={e => {
                            const next = new Set(visibleRatios());
                            if (e.target.checked) next.add(ratio);
                            else next.delete(ratio);
                            setVisibleRatios(next);
                          }} />
                        <span style={{ 'font-family': 'monospace', 'font-weight': 'bold' }}>{ratio}</span>
                        <Show when={isGoverning}>
                          <span style={{ color: '#c8a04a', 'font-size': '10px' }} title="Governing symmetry constant">★</span>
                        </Show>
                      </label>
                      <Show when={visibleRatios().has(ratio)}>
                        <div style={{ 
                          'font-size': '10px', 
                          color: '#888', 
                          'padding-left': '20px', 
                          'line-height': '1.4',
                          'font-style': 'italic',
                          background: 'rgba(200,160,74,0.05)',
                          padding: '4px 8px 4px 20px',
                          'border-radius': '0 4px 4px 0',
                          'border-left': '1px solid rgba(200,160,74,0.2)'
                        }}>
                          {getRatioDescription(ratio, n())}
                        </div>
                      </Show>
                    </div>
                  );
                }}
              </For>
            </div>
          </div>
        </Show>

        {/* Diagnostics */}
        <Show when={stampEditor().diagnostics().length > 0}>
          <div style={{ background: '#1a0a00', padding: '8px', 'border-radius': '4px',
                        'font-size': '11px', border: '1px solid #330' }}>
            <For each={stampEditor().diagnostics()}>
              {d => (
                <div style={{ color: d.type === 'T-junction' ? '#ff6b00' : '#d4a017',
                              'margin-bottom': '4px' }}>
                  {d.type === 'T-junction' ? '⚠' : 'ℹ'} {d.message}
                </div>
              )}
            </For>
          </div>
        </Show>

        <hr style={{ border: 'none', 'border-top': '1px solid #333', width: '100%', margin: '8px 0' }} />

        {/* Presets */}
        <div>
          <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', 'margin-bottom': '6px' }}>
            <div style={{ 'font-size': '11px', color: '#888' }}>Presets</div>
            <button onClick={exportToConsole}
              style={{
                background: '#2a2a2a', color: '#c8a04a', border: '1px solid #c8a04a',
                padding: '3px 8px', 'font-size': '10px', 'font-weight': 'bold',
                'border-radius': '4px', cursor: 'pointer', transition: 'all 0.2s'
              }}
              onMouseOver={(e) => { e.target.style.background = '#c8a04a'; e.target.style.color = '#111'; }}
              onMouseOut={(e) => { e.target.style.background = '#2a2a2a'; e.target.style.color = '#c8a04a'; }}
            >
              Export to Clipboard
            </button>
          </div>

          {/* Selected Preset Info */}
          <Show when={selectedPreset()}>
            <div style={{ 
              background: '#1a1a1a', 
              border: '1px solid #333', 
              padding: '10px', 
              'border-radius': '4px', 
              'margin-bottom': '12px',
              'font-size': '11px' 
            }}>
              <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', 'margin-bottom': '4px' }}>
                <span style={{ color: '#c8a04a', 'font-weight': 'bold', 'font-size': '12px' }}>{selectedPreset().name}</span>
                <span style={{ color: '#888', 'font-style': 'italic' }}>{selectedPreset().tradition}</span>
              </div>
              <div style={{ color: '#ccc', 'line-height': '1.4' }}>
                {selectedPreset().description}
              </div>
            </div>
          </Show>

          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
            <For each={groupedPresets()}>
              {([fold, items]) => (
                <div>
                  <div style={{ 'font-size': '10px', color: '#666', 'text-transform': 'uppercase', 'letter-spacing': '0.05em', 'margin-bottom': '4px', 'margin-top': '4px' }}>
                    {fold}-Fold Symmetry
                  </div>
                  <div style={{ display: 'grid', 'grid-template-columns': '1fr 1fr', gap: '6px' }}>
                    <For each={items}>
                      {p => (
                        <button onClick={() => applyPreset(p)}
                          style={{
                            background: selectedPreset()?.id === p.id ? '#333' : '#222', 
                            color: selectedPreset()?.id === p.id ? '#c8a04a' : '#eee', 
                            border: selectedPreset()?.id === p.id ? '1px solid #c8a04a' : '1px solid #444',
                            padding: '6px', 'font-size': '11px', 'border-radius': '4px', cursor: 'pointer',
                            transition: 'all 0.2s',
                            'text-align': 'left'
                          }}
                          onMouseOver={(e) => { if (selectedPreset()?.id !== p.id) e.target.style.background = '#333'; }}
                          onMouseOut={(e) => { if (selectedPreset()?.id !== p.id) e.target.style.background = '#222'; }}
                        >
                          {p.name}
                        </button>
                      )}
                    </For>
                  </div>
                </div>
              )}
            </For>
          </div>
        </div>

        {/* Method Selection */}
        <div style={{ 'margin-top': '8px' }}>
          <div style={{ 'font-size': '11px', color: '#888', 'margin-bottom': '4px' }}>Construction Method</div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <For each={['hankin', 'circle', 'rosette']}>
              {m => (
                <label style={{ 'font-size': '12px', display: 'flex', 'align-items': 'center', gap: '4px', cursor: 'pointer' }}>
                  <input type="radio" name="method" value={m}
                    checked={method() === m} onChange={() => { setMethod(m); setPreset(null); }} />
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </label>
              )}
            </For>
          </div>
        </div>

        {/* Sliders */}
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px', 'margin-top': '8px' }}>
          <label style={{ 'font-size': '12px' }}>
            Fold Count (n): <span style={{ color: '#c8a04a' }}>{n()}</span>
            <input type="range" min="3" max="12" step="1" value={n()}
              onInput={e => { setN(+e.target.value); setPreset(null); }} style={{ width: '100%', margin: '4px 0' }} />
          </label>

          {/* Hankin controls */}
          <Show when={method() === 'hankin'}>
            <div style={{ 'font-size': '12px', 'margin-bottom': '8px', display: 'flex', 'align-items': 'center', gap: '6px' }}>
              <span>Contact Angle: <span style={{ color: '#c8a04a' }}>{contactAngle.value().toFixed(1)}°</span></span>
              <div 
                ref={contactTooltipTriggerRef}
                onMouseEnter={() => setShowContactTooltip(true)}
                onMouseLeave={() => setShowContactTooltip(false)}
                style={{ cursor: 'help', color: '#c8a04a', 'font-size': '12px', 'font-weight': 'bold' }}
              >
                ⓘ
                <Show when={showContactTooltip()}>
                  <Portal>
                    <div class="info-tooltip" style={{
                      display: 'block',
                      position: 'fixed',
                      top: contactTooltipTriggerRef ? `${contactTooltipTriggerRef.getBoundingClientRect().bottom + 8}px` : '0',
                      left: contactTooltipTriggerRef ? `${contactTooltipTriggerRef.getBoundingClientRect().left}px` : '0',
                      'z-index': 99999
                    }}>
                      <div style={{ 'font-weight': 'bold', 'margin-bottom': '6px', color: '#c8a04a' }}>What is the Contact Angle?</div>
                      <div style={{ 'line-height': '1.4', 'font-size': '11px', 'color': '#eee', 'white-space': 'pre-line' }}>
                        Imagine drawing a line starting from the center of a star's pointed ray. The Contact Angle determines how sharply this line tilts away before it meets the next line to form the woven pattern.
                        
                        A smaller angle makes the star "fatter" or tighter. A larger angle makes the star rays longer and more slender.
                      </div>
                    </div>
                  </Portal>
                </Show>
              </div>
            </div>
            <div style={{ display: 'grid', 'grid-template-columns': 'repeat(2, 1fr)', gap: '6px' }}>
              <For each={contactAngle.validAngles()}>
                {item => (
                  <button 
                    onClick={() => { setRawAngle(item.angle); setPreset(null); }}
                    style={{
                      background: Math.abs(contactAngle.value() - item.angle) < 0.1 ? '#c8a04a' : '#222',
                      color: Math.abs(contactAngle.value() - item.angle) < 0.1 ? '#111' : '#eee',
                      border: '1px solid #444',
                      padding: '8px 4px',
                      'font-size': '11px',
                      'border-radius': '4px',
                      cursor: 'pointer',
                      'text-align': 'center'
                    }}
                  >
                    <div style={{ 'font-weight': 'bold' }}>{item.angle.toFixed(1)}°</div>
                    <div style={{ 'font-size': '9px', opacity: 0.7 }}>{item.label}</div>
                  </button>
                )}
              </For>
            </div>
            
          </Show>

          {/* Circle controls */}
          <Show when={method() === 'circle' || method() === 'rosette'}>
            <label style={{ 'font-size': '12px' }}>
              Star Step (k): <span style={{ color: '#c8a04a' }}>{step()}</span> — {'{' + n() + '/' + step() + '}'}
              <input type="range" min="1" max={Math.floor(n() / 2) - 1} step="1"
                value={step()} onInput={e => { setStep(+e.target.value); setPreset(null); }}
                style={{ width: '100%', margin: '4px 0' }} />
            </label>
          </Show>

          {/* Rosette controls */}
          <Show when={method() === 'rosette'}>
            <label style={{ 'font-size': '12px' }}>
              Inner Rosette Radius: <span style={{ color: '#c8a04a' }}>{innerScale()?.toFixed(2) ?? 'canonical'}</span>
              <input type="range" min="0.3" max="0.99" step="0.01"
                value={innerScale() ?? innerRadius() / framework.inscribedRadius()}
                onInput={e => { setInnerScale(+e.target.value); setPreset(null); }}
                style={{ width: '100%', margin: '4px 0' }} />
              <button onClick={() => { setInnerScale(null); setPreset(null); }}
                style={{
                  background: '#222', color: '#aaa', border: '1px solid #444',
                  padding: '4px 8px', 'font-size': '10px', 'border-radius': '4px',
                  cursor: 'pointer', 'margin-top': '4px'
                }}>
                Reset to Canonical
              </button>
            </label>
          </Show>

          <label style={{ 'font-size': '12px', display: 'flex', 'align-items': 'center', gap: '6px', cursor: 'pointer', 'margin-top': '4px' }}>
            <input type="checkbox" checked={showInterlace()}
              onChange={e => setShowInterlace(e.target.checked)} />
            Show Interlace Rendering
          </label>

          <Show when={!woven().isConsistent}>
            <div style={{ color: '#ff4444', 'font-size': '11px', background: '#200', padding: '6px', 'border-radius': '4px', border: '1px solid #411' }}>
              ⚠ Interlace contradiction at {woven().contradictions.length} crossing(s). 
              Geometry may be too complex for simple weaving.
            </div>
          </Show>
        </div>
      </div>

      {/* Right panel: pattern view */}
      <div style={{ flex: 1, display: 'flex', 'flex-direction': 'column', background: '#0a0a0a' }}>
        <div style={{ 'font-size': '11px', color: '#666', padding: '8px 20px', 'border-bottom': '1px solid #222', display: 'flex', 'justify-content': 'space-between', 'align-items': 'center', background: '#151515' }}>
          <div style={{ display: 'flex', 'align-items': 'center', gap: '12px' }}>
            <span style={{ 'font-weight': 'bold', color: '#888' }}>Tiled Pattern View</span>
            <span style={{ color: '#555', 'font-size': '10px' }}>{Math.round(patternViewZoom() * 100)}%</span>
            <button onClick={() => resetPatternView()}
              style={{ background: '#2a2a2a', color: '#888', border: '1px solid #444',
                       padding: '2px 6px', 'font-size': '10px', 'border-radius': '3px', cursor: 'pointer' }}>
              Reset View
            </button>
            
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px', border: '1px solid #333', padding: '2px 8px', 'border-radius': '4px', background: '#222' }}>
              <span style={{ color: '#aaa' }}>Ref Image:</span>
              <input type="file" accept="image/*" onChange={handleRefImageUpload} style={{ display: 'none' }} id="ref-image-upload" />
              <label for="ref-image-upload" style={{ background: '#333', color: '#eee', padding: '2px 8px', 'border-radius': '3px', cursor: 'pointer', 'font-size': '10px' }}>
                {refImageObj.image() ? 'Replace' : 'Upload'}
              </label>

              <label style={{ display: 'flex', 'align-items': 'center', gap: '4px', cursor: 'pointer', 'font-size': '10px', color: '#aaa' }}>
                <input type="checkbox" checked={showDomain()} onChange={e => setShowDomain(e.target.checked)} />
                Show Domain
              </label>
              
              <Show when={refImageObj.image()}>
                <button 
                  onClick={() => { refImageObj.setAnchors([]); refImageObj.setIsAnchoring(true); }}
                  style={{
                    background: refImageObj.isAnchoring() ? '#00ffcc' : '#333',
                    color: refImageObj.isAnchoring() ? '#000' : '#eee',
                    padding: '2px 8px', 'border-radius': '3px', cursor: 'pointer', 'font-size': '10px', border: 'none'
                  }}
                >
                  {refImageObj.isAnchoring() ? "Anchoring Mode..." : "Set Alignment Anchors"}
                </button>

                <button onClick={() => refImageObj.setIsMovingImage(!refImageObj.isMovingImage())} 
                  style={{
                    background: refImageObj.isMovingImage() ? '#c8a04a' : '#333',
                    color: refImageObj.isMovingImage() ? '#111' : '#eee',
                    padding: '2px 8px', 'border-radius': '3px', cursor: 'pointer', 'font-size': '10px', border: 'none'
                  }}>
                  {refImageObj.isMovingImage() ? 'Lock Position' : 'Move Image'}
                </button>
                
                <div style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                  <span style={{ 'font-size': '10px', color: '#888' }}>Opacity:</span>
                  <input type="range" min="0" max="1" step="0.05" value={refImageObj.opacity()} 
                    onInput={e => refImageObj.setOpacity(+e.target.value)} style={{ width: '60px', height: '4px' }} />
                </div>

                <div style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                  <span style={{ 'font-size': '10px', color: '#888' }}>Scale:</span>
                  <input type="range" min="0.1" max="5" step="0.1" value={refImageObj.manualScale()} 
                    onInput={e => refImageObj.setManualScale(+e.target.value)} style={{ width: '60px', height: '4px' }} />
                </div>

                <button onClick={() => { 
                    refImageObj.setManualOffset({x:0, y:0}); 
                    refImageObj.setManualScale(1.0); 
                    refImageObj.setManualRotation(0);
                    refImageObj.setAnchors([]);
                  }}
                  style={{ background: '#333', color: '#eee', padding: '2px 6px', 'border-radius': '3px', cursor: 'pointer', 'font-size': '10px', border: 'none' }}>
                  Reset
                </button>
                
                <button onClick={() => { refImageObj.setImage(null); setImageBase64(null); refImageObj.setIsMovingImage(false); }}
                  style={{ background: '#422', color: '#f88', padding: '2px 6px', 'border-radius': '3px', cursor: 'pointer', 'font-size': '10px', border: 'none' }}>
                  Clear
                </button>
              </Show>
            </div>
          </div>
          <span>{woven().crossings.length} Crossings • {snappedSegments().length} Unit Segments</span>
        </div>
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <canvas ref={patternCanvas} width={800} height={600}
                  style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
      </div>

      {/* Toast Notification */}
      <Show when={toast()}>
        <div style={{
          position: 'fixed', bottom: '24px', left: '50%', transform: 'translateX(-50%)',
          background: '#c8a04a', color: '#111', padding: '8px 16px', 'border-radius': '4px',
          'font-size': '12px', 'font-weight': 'bold', 'box-shadow': '0 4px 12px rgba(0,0,0,0.5)',
          'z-index': 1000, animation: 'fadeIn 0.2s ease-out'
        }}>
          {toast()}
        </div>
      </Show>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translate(-50%, 10px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .info-tooltip-trigger:hover .info-tooltip {
          display: block;
        }
        .info-tooltip {
          display: none;
          position: absolute;
          top: 20px;
          left: 0;
          width: 280px;
          background: #222;
          color: #eee;
          padding: 12px;
          border-radius: 6px;
          border: 1px solid #c8a04a;
          box-shadow: 0 4px 20px rgba(0,0,0,0.6);
          z-index: 100;
          pointer-events: none;
        }
      `}</style>

    </div>
  );
}

const root = document.getElementById('root');
if (root) {
  render(() => <App />, root);
}
