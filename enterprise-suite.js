(() => {
  const ENT_KEY = 'ecovanguard_enterprise_v1';

  const SAMPLE_PHOTO_SVG = (signId, statusLabel) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
      </defs>
      <rect width="640" height="420" fill="url(#sky)"/>
      <rect y="330" width="640" height="90" fill="#111827"/>
      <line x1="0" y1="375" x2="640" y2="375" stroke="#475569" stroke-width="4" stroke-dasharray="28 18"/>
      <rect x="292" y="318" width="56" height="14" rx="3" fill="#64748b"/>
      <rect x="312" y="160" width="16" height="162" fill="#94a3b8"/>
      <rect x="255" y="110" width="130" height="125" rx="14" fill="#0b0f17" stroke="#F97316" stroke-width="6"/>
      <polygon points="320,126 368,216 272,216" fill="none" stroke="#F97316" stroke-width="6" stroke-linejoin="round"/>
      <path d="M308 202 L308 175 C308 162 318 156 330 156 L338 156" fill="none" stroke="#F97316" stroke-width="7" stroke-linecap="round"/>
      <rect x="258" y="82" width="58" height="14" rx="2" transform="rotate(-12 287 89)" fill="#0c4a6e" stroke="#22d3ee" stroke-width="2"/>
      <circle cx="352" cy="86" r="14" fill="#0f172a" stroke="#10b981" stroke-width="2.5"/>
      <rect x="18" y="18" width="290" height="58" rx="8" fill="rgba(9,13,22,.82)" stroke="#10b981"/>
      <text x="32" y="42" fill="#10b981" font-family="monospace" font-size="14" font-weight="700">FIELD PROOF: ${signId}</text>
      <text x="32" y="62" fill="#e2e8f0" font-family="monospace" font-size="12">VERTICAL 0.3° • LED NOMINAL • ${statusLabel}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  function seedEnt() {
    return {
      role: 'manager', // 'manager' | 'crew'
      crewUnit: 'Suresh Kadam – Mysuru Unit',
      geminiApiKey: '',
      useGoogleSearch: false,
      voiceReadAloud: true,
      selected3DId: 'EV-NH275-06',
      gmapsSignId: 'EV-NH275-06',
      exportCorridor: 'All',
      exportSections: { energy: true, battery: true, repairs: true },
      webhooks: [
        {
          id: 'WH-01',
          name: 'Ops Slack Channel',
          platform: 'slack',
          url: 'https://hooks.slack.com/services/T000/B000/DEMO_KEY',
          enabled: true,
          tiltDeg: 15,
          battPct: 15,
          rules: { tilt: true, led: true, batt: true, strobe: true, resolved: true }
        },
        {
          id: 'WH-02',
          name: 'Owner Telegram Alert',
          platform: 'telegram',
          url: 'https://api.telegram.org/botDEMO_TOKEN/sendMessage',
          enabled: true,
          tiltDeg: 15,
          battPct: 15,
          rules: { tilt: true, led: true, batt: false, strobe: true, resolved: true }
        }
      ],
      alerts: [
        {
          id: 'ALT-902',
          ts: '22:08:45',
          signId: 'EV-SH17-11',
          cause: 'LED Open-Circuit (0 mA night draw)',
          severity: 'critical',
          recipients: ['Owner', 'Manager'],
          webhook: 'Slack + Telegram queued',
          read: false
        },
        {
          id: 'ALT-901',
          ts: '21:41:12',
          signId: 'EV-NH275-06',
          cause: 'MPU6050 Tilt 28.4° — Vehicle sideswipe impact',
          severity: 'critical',
          recipients: ['Owner', 'Manager'],
          webhook: 'Slack + Telegram queued',
          read: false
        }
      ],
      schedules: [
        { id: 'MNT-01', signId: 'EV-NH275-04', title: 'Tree canopy pruning & solar panel wipe', tech: 'Kavitha Nair – Ramanagara Unit', due: '2026-12-25', cadence: 'Once', status: 'scheduled', helpSent: false },
        { id: 'MNT-02', signId: 'EV-SH17-12', title: 'Pre-monsoon Micro-VAWT bearing lubrication', tech: 'Rakesh Gowda – Madikeri Ghat Unit', due: '2026-12-28', cadence: 'Pre-Monsoon', status: 'scheduled', helpSent: false }
      ],
      verifications: [],
      chat: [
        {
          role: 'assistant',
          text: 'EcoVanguard AI Copilot ready. Ask about NH-275 health, predict monsoon autonomy, or click 🎤 Voice to run commands hands-free.\n\nTip: Add a Gemini API key in Alerts & Webhooks for live Gemini chat, Search grounding, and Gemini Vision photo verification.'
        }
      ]
    };
  }

  let ent = (() => {
    try {
      const r = localStorage.getItem(ENT_KEY);
      if (r) return { ...seedEnt(), ...JSON.parse(r) };
    } catch {}
    return seedEnt();
  })();

  let runtime = {
    notifOpen: false,
    chatOpen: false,
    listening: false,
    anim3D: null,
    orbit: { yaw: 0.45, pitch: 0.24, zoom: 1 },
    sqlText: 'SELECT id, name, corridor, status, soc, tilt FROM signboards WHERE status != "healthy" ORDER BY soc ASC',
    sqlResult: null,
    uploadedPhotoUrl: '',
    uploadedPhotoName: '',
    uploadedPhotoMime: 'image/png',
    pendingVerifySignId: 'EV-NH275-06',
    pendingVerifyIncId: 'INC-2026-084',
    videoStatus: '',
    videoDownloadUrl: '',
    videoPreviewImg: ''
  };

  const saveEnt = () => { try { localStorage.setItem(ENT_KEY, JSON.stringify(ent)); } catch {} };

  function pushCauseAlert(signId, causeOnly, severity = 'critical', ruleKey = 'tilt') {
    const alert = {
      id: 'ALT-' + Math.floor(100 + Math.random() * 899),
      ts: new Date().toLocaleTimeString('en-IN', { hour12: false }),
      signId,
      cause: causeOnly,
      severity,
      recipients: ['Owner', 'Manager'],
      webhook: 'Checking rules…',
      read: false
    };
    const matched = ent.webhooks.filter(w => w.enabled && w.rules && w.rules[ruleKey]);
    if (matched.length === 0) {
      alert.webhook = 'No active webhook rule';
    } else {
      alert.webhook = matched.map(w => w.name).join(', ') + ' (dispatched)';
      matched.forEach(w => dispatchWebhook(w, { signId, cause: causeOnly, severity, timestamp: new Date().toISOString() }, true));
    }
    ent.alerts.unshift(alert);
    if (ent.alerts.length > 30) ent.alerts.pop();
    saveEnt();
    updateHeaderWidgets();
  }

  async function dispatchWebhook(wh, payload, silent = false) {
    const body = wh.platform === 'discord'
      ? { content: `**[EcoVanguard ${payload.severity.toUpperCase()}]** \`${payload.signId}\` — Cause: ${payload.cause}` }
      : { text: `[EcoVanguard ${payload.severity.toUpperCase()}] ${payload.signId} — Cause: ${payload.cause}`, ...payload };
    try {
      const res = await fetch(wh.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        mode: 'cors'
      });
      const ok = res.ok ? `HTTP ${res.status} OK` : `HTTP ${res.status}`;
      if (!silent) window.EV.toast(`Webhook Sent: ${wh.name}`, ok, res.ok ? 'success' : 'warning');
      window.EV.addLog(payload.signId, `Webhook → ${wh.name} (${ok})`, res.ok ? 'ACK' : 'INFO');
    } catch {
      if (!silent) {
        window.EV.toast(
          `Webhook Logged: ${wh.name}`,
          `Browser CORS/offline prevented external POST; payload logged for backend relay.`,
          'info'
        );
      }
      window.EV.addLog(payload.signId, `Webhook queued → ${wh.name} (CORS/demo relay)`, 'INFO');
    }
    window.EV.saveState();
  }

  // ===== TOP BAR WIDGETS (Role Switcher + Alert Bell) & FLOATING AI/VOICE =====
  function ensureGlobalChrome() {
    const topRight = document.querySelector('.topbar-right');
    if (topRight && !document.getElementById('entRoleBtn')) {
      const roleBtn = document.createElement('button');
      roleBtn.id = 'entRoleBtn';
      roleBtn.className = 'ent-role-btn manager';
      roleBtn.onclick = () => {
        ent.role = ent.role === 'manager' ? 'crew' : 'manager';
        saveEnt();
        window.EV.setTab(ent.role === 'crew' ? 'crew' : 'overview');
        window.EV.toast(
          ent.role === 'manager' ? 'Switched to Manager Console' : 'Switched to Crew / Maintenance Portal',
          ent.role === 'manager' ? 'Full dispatch, webhooks, and export access.' : `Field view active for ${ent.crewUnit}.`,
          'info'
        );
        updateHeaderWidgets();
      };
      topRight.insertBefore(roleBtn, topRight.firstChild);

      const bell = document.createElement('button');
      bell.id = 'entBellBtn';
      bell.className = 'ent-bell-btn';
      bell.title = 'Manager / Owner Root-Cause Alerts';
      bell.innerHTML = `🔔<span id="entBellBadge" class="ent-bell-badge" style="display:none;">0</span>`;
      bell.onclick = () => {
        runtime.notifOpen = !runtime.notifOpen;
        if (runtime.notifOpen) {
          ent.alerts.forEach(a => a.read = true);
          saveEnt();
        }
        renderNotifPop();
        updateHeaderWidgets();
      };
      topRight.insertBefore(bell, roleBtn.nextSibling);
    }

    if (!document.getElementById('entNotifPop')) {
      const pop = document.createElement('div');
      pop.id = 'entNotifPop';
      pop.className = 'ent-notif-pop';
      document.body.appendChild(pop);
    }

    if (!document.getElementById('entAiFab')) {
      const fab = document.createElement('button');
      fab.id = 'entAiFab';
      fab.className = 'ent-ai-fab';
      fab.innerHTML = '🤖 AI & Voice';
      fab.onclick = () => {
        runtime.chatOpen = !runtime.chatOpen;
        renderChatPanel();
      };
      document.body.appendChild(fab);

      const chat = document.createElement('div');
      chat.id = 'entChatPanel';
      chat.className = 'ent-chat-panel';
      document.body.appendChild(chat);
    }
    updateHeaderWidgets();
  }

  function updateHeaderWidgets() {
    const isCrew = ent.role === 'crew';
    const rb = document.getElementById('entRoleBtn');
    if (rb) {
      rb.className = `ent-role-btn ${ent.role}`;
      rb.innerHTML = isCrew ? '🛠 Crew Access (Limited)' : '👑 Manager Portal';
    }
    const bell = document.getElementById('entBellBtn');
    if (bell) bell.style.display = isCrew ? 'none' : 'inline-flex';
    const aiFab = document.getElementById('entAiFab');
    if (aiFab) {
      const uiTab = window.EV.getUI ? window.EV.getUI().tab : '';
      aiFab.style.display = (isCrew || uiTab === 'home') ? 'none' : 'inline-flex';
    }
    const chat = document.getElementById('entChatPanel');
    if (chat && isCrew) { runtime.chatOpen = false; chat.classList.remove('open'); }
    const pop = document.getElementById('entNotifPop');
    if (pop && isCrew) { runtime.notifOpen = false; pop.classList.remove('open'); }
    const badge = document.getElementById('entBellBadge');
    if (badge) {
      const unread = ent.alerts.filter(a => !a.read).length;
      badge.textContent = unread;
      badge.style.display = (!isCrew && unread > 0) ? 'flex' : 'none';
    }
  }

  function renderNotifPop() {
    const pop = document.getElementById('entNotifPop');
    if (!pop) return;
    pop.classList.toggle('open', runtime.notifOpen);
    if (!runtime.notifOpen) return;
    pop.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);padding-bottom:8px;">
        <div>
          <strong style="font-size:13px;">Owner / Manager Alerts</strong>
          <div style="font-size:10.5px;color:var(--text-muted);">Highlighting root cause only</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn-outline" id="entGoWh" style="padding:4px 8px;font-size:10px;">Webhooks</button>
          <button class="btn-outline" id="entClosePop" style="padding:4px 8px;font-size:10px;">✕</button>
        </div>
      </div>
      ${ent.alerts.length === 0 ? '<div style="font-size:12px;color:var(--text-muted);padding:16px;text-align:center;">No alerts</div>' :
        ent.alerts.slice(0, 12).map(a => `
          <div class="ent-alert-card ${a.severity}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong class="mono" style="color:${a.severity==='resolved'?'#10B981':a.severity==='warning'?'#F59E0B':'#EF4444'};">${a.signId}</strong>
              <span class="mono" style="font-size:9.5px;color:var(--text-dim);">${a.ts}</span>
            </div>
            <div style="font-weight:700;margin-top:3px;">Cause: ${a.cause}</div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">To: ${a.recipients.join(', ')} • ${a.webhook}</div>
          </div>`).join('')}`;
    document.getElementById('entClosePop').onclick = () => { runtime.notifOpen = false; renderNotifPop(); };
    document.getElementById('entGoWh').onclick = () => { runtime.notifOpen = false; renderNotifPop(); window.EV.setTab('webhooks'); };
  }

  function renderCrewGuideVideoCard() {
    return `
      <section class="st-vid-card" style="margin-bottom:14px;border-color:#0F766E;">
        <div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(240px,1fr);gap:0;align-items:stretch;" class="st-single-vid-grid">
          <canvas id="vidCrewCanvas" class="st-vid-canvas" width="640" height="360"></canvas>
          <div class="st-vid-controls" style="justify-content:center;border-top:none;border-left:1px solid var(--border);padding:16px;">
            <span class="mono" style="font-size:10px;font-weight:700;color:#0F766E;letter-spacing:.08em;">CREW PORTAL ONLY · 20s GUIDE VIDEO</span>
            <strong style="font-size:17px;font-family:'Outfit',sans-serif;color:#0F766E;margin-top:2px;">🛠 Crew Portal Walkthrough</strong>
            <div style="font-size:12px;color:var(--text-muted);line-height:1.45;">Learn how to view your assigned jobs, open GPS directions, frame a live signboard photo, and pass AI verification to reconnect poles automatically.</div>
            <div class="st-vid-bar"><div id="vidCrewBar" class="st-vid-fill" style="background:#0F766E;"></div></div>
            <div class="st-vid-scenes" id="vidCrewScenes">
              <button class="st-vid-chip crew active" data-crew-sc="0">1. Assigned Jobs</button>
              <button class="st-vid-chip crew" data-crew-sc="1">2. GPS Directions</button>
              <button class="st-vid-chip crew" data-crew-sc="2">3. Live Camera</button>
              <button class="st-vid-chip crew" data-crew-sc="3">4. AI Verify</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:4px;">
              <button class="btn-emerald" style="padding:7px 14px;font-size:11.5px;background:#0F766E;" id="vidCrewPlay">⏸ Pause</button>
              <button class="btn-outline" style="padding:7px 11px;font-size:11px;" id="vidCrewDl">⬇ .webm</button>
            </div>
          </div>
        </div>
      </section>`;
  }

  function renderManagerGuideVideoCard() {
    return `
      <section class="st-vid-card" id="mgrGuideVideoCard" style="margin-top:16px;border-color:#0037B0;">
        <div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(240px,1fr);gap:0;align-items:stretch;" class="st-single-vid-grid">
          <canvas id="vidMgrCanvas" class="st-vid-canvas" width="640" height="360"></canvas>
          <div class="st-vid-controls" style="justify-content:center;border-top:none;border-left:1px solid var(--border);padding:16px;">
            <span class="mono" style="font-size:10px;font-weight:700;color:var(--primary);letter-spacing:.08em;">MANAGER PORTAL ONLY · 20s GUIDE VIDEO</span>
            <strong style="font-size:17px;font-family:'Outfit',sans-serif;color:var(--primary);margin-top:2px;">👑 Manager View Walkthrough</strong>
            <div style="font-size:12px;color:var(--text-muted);line-height:1.45;">Step-by-step guide to monitoring all 3 corridors, separating Vehicle Hits vs. Pole Tilts, dispatching Patrol + Crane, and pushing ESP32 configs or exports.</div>
            <div class="st-vid-bar"><div id="vidMgrBar" class="st-vid-fill" style="background:#0037B0;"></div></div>
            <div class="st-vid-scenes" id="vidMgrScenes">
              <button class="st-vid-chip active" data-mgr-sc="0">1. Corridor Map</button>
              <button class="st-vid-chip" data-mgr-sc="1">2. Hit vs. Tilt</button>
              <button class="st-vid-chip" data-mgr-sc="2">3. Patrol Dispatch</button>
              <button class="st-vid-chip" data-mgr-sc="3">4. ESP32 &amp; Reports</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:4px;">
              <button class="st-btn-royal" style="padding:7px 14px;font-size:11.5px;" id="vidMgrPlay">⏸ Pause</button>
              <button class="btn-outline" style="padding:7px 11px;font-size:11px;" id="vidMgrDl">⬇ .webm</button>
            </div>
          </div>
        </div>
      </section>`;
  }

  // ===== 1. STRICTLY SEPARATED MANAGER DISPATCH vs. CREW PORTAL =====
  function renderCrewPortal() {
    const st = window.EV.getState();
    const isMgr = ent.role === 'manager';
    const openInc = st.incidents.filter(i => i.stage < 5);
    const myJobs = isMgr ? openInc : openInc.filter(i => i.tech === ent.crewUnit || i.tech === 'Unassigned');

    const signOpts = st.signs.map(s => `<option value="${s.id}">${s.id} — ${s.name}</option>`).join('');
    const techOpts = window.EV.TECHS.filter(t => t !== 'Unassigned').map(t => `<option value="${t}" ${ent.crewUnit===t?'selected':''}>${t}</option>`).join('');
    const incOpts = openInc.length
      ? openInc.map(i => `<option value="${i.id}|${i.signId}" ${runtime.pendingVerifyIncId===i.id?'selected':''}>${i.id} — ${i.signId} (${i.faultType})</option>`).join('')
      : `<option value="">No open incidents</option>`;

    // --- MANAGER VIEW: dispatch, backup help, preventive maintenance schedules ONLY ---
    if (isMgr) {
      return `
        <div class="card pad" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;">
          <div>
            <div style="font-size:16px;font-weight:800;">👑 Manager Crew Dispatch &amp; Maintenance Schedules</div>
            <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Assign field units, send emergency backup help, and schedule timely preventive maintenance. <em>(Field camera &amp; crew guide video live exclusively inside the Crew Portal.)</em></div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <span class="mono" style="font-size:10.5px;padding:4px 10px;border-radius:9999px;background:var(--primary-soft);color:var(--primary);font-weight:700;">MANAGER ONLY</span>
            <button id="entSwitchRoleBtn" class="btn-outline" style="border-color:#0F766E;color:#0F766E;">Switch to Crew Portal →</button>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:14px;">
          <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
            <span class="section-label">Open Field Repairs &amp; Backup Dispatch (${openInc.length})</span>
            ${openInc.length === 0 ? `<div class="stat-mini" style="text-align:center;color:#0F766E;font-weight:700;padding:24px;">All signboards healthy — no active field dispatches!</div>` :
              openInc.map(inc => {
                const sg = st.signs.find(x => x.id === inc.signId);
                const mapsUrl = sg ? `https://www.google.com/maps/dir/?api=1&destination=${sg.gps[0]},${sg.gps[1]}` : '#';
                return `
                  <div class="stat-mini" style="border-left:3px solid ${inc.severity==='critical'?'#BA1A1A':'#B45309'};">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                      <strong class="mono" style="color:var(--primary);">${inc.signId} • ${inc.id}</strong>
                      <span class="mono" style="font-size:10px;color:var(--text-muted);">Stage ${inc.stage}/5</span>
                    </div>
                    <div style="font-size:12px;font-weight:700;margin-top:2px;">${inc.faultType} — ${inc.signName}</div>
                    <div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:2px;">${inc.reading} • Assigned: ${inc.tech}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                      <button class="act-chip red" data-send-help="${inc.signId}">🚑 Send Emergency Backup</button>
                      <a href="${mapsUrl}" target="_blank" rel="noopener" class="act-chip emerald" style="text-decoration:none;">📍 View GPS Location</a>
                    </div>
                  </div>`;
              }).join('')}
          </div>

          <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
            <span class="section-label">Verification Queue Status (Crew Submissions)</span>
            <div class="stat-mini" style="font-size:12px;color:var(--text-muted);line-height:1.5;">
              Field technicians upload repair photo proofs strictly from the <strong>Crew Portal</strong>. Once the AI verification gate confirms an upright EcoVanguard signboard, the ticket closes automatically and sends a root-cause alert to your bell &amp; configured webhooks.
            </div>
            ${ent.alerts.slice(0, 4).map(a => `
              <div class="stat-mini" style="border-left:3px solid ${a.severity==='resolved'?'#0F766E':a.severity==='warning'?'#B45309':'#BA1A1A'};">
                <div style="display:flex;justify-content:space-between;font-size:11px;">
                  <strong class="mono">${a.signId}</strong>
                  <span class="mono" style="color:var(--text-dim);">${a.ts}</span>
                </div>
                <div style="font-size:11.5px;margin-top:2px;">${a.cause}</div>
              </div>`).join('')}
          </div>
        </div>

        <div class="card pad">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
            <span class="section-label">📅 Timely / Preventive Maintenance Schedules (Manager Control)</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:8px;margin-bottom:12px;">
            <select id="mntSign" class="ent-input mono">${signOpts}</select>
            <input id="mntTitle" class="ent-input" placeholder="Task (e.g. Clean solar panel)" />
            <select id="mntTech" class="ent-input">${techOpts}</select>
            <input id="mntDue" type="date" class="ent-input" value="2026-12-30" />
            <select id="mntCad" class="ent-input"><option>Once</option><option>Weekly</option><option>Monthly</option><option>Pre-Monsoon</option></select>
            <button id="mntAddBtn" class="btn-primary" style="justify-content:center;">+ Schedule Maintenance</button>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>ID</th><th>Pole</th><th>Maintenance Task</th><th>Assigned Unit</th><th>Due Date</th><th>Cadence</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>${ent.schedules.map(m => `
              <tr>
                <td class="mono">${m.id}</td>
                <td class="mono" style="font-weight:700;color:var(--primary);">${m.signId}</td>
              <td>${m.title}</td>
              <td>${m.tech}</td>
              <td class="mono">${m.due}</td>
              <td>${m.cadence}</td>
              <td><span class="status-badge ${m.status==='completed'?'st-healthy':'st-low-battery'}">${m.status}</span></td>
              <td>${m.status!=='completed'?`<button class="act-chip emerald" data-mnt-done="${m.id}">✓ Done</button>`:'—'}</td>
            </tr>`).join('')}</tbody>
          </table></div>
        </div>

        ${ent.verifications.length > 0 ? `
          <div class="card pad" style="margin-top:14px;">
            <span class="section-label">Recent AI Verification Audit Log</span>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;margin-top:10px;">
              ${ent.verifications.slice(0,6).map(v => `
                <div class="stat-mini" style="border-left:3px solid ${v.verdict==='PASS'?'#0F766E':'#BA1A1A'};">
                  <div style="display:flex;justify-content:space-between;"><strong class="mono">${v.signId}</strong><span class="mono" style="color:${v.verdict==='PASS'?'#0F766E':'#BA1A1A'};font-weight:800;">${v.verdict} ${v.confidence}%</span></div>
                  <div style="font-size:11px;margin-top:4px;">${v.summary}</div>
                  <div class="mono" style="font-size:9.5px;color:var(--text-dim);margin-top:4px;">${v.model} • ${v.ts}</div>
                </div>`).join('')}
            </div>
          </div>` : ''}`;
    }

    // --- CREW PORTAL ONLY: limited field view + Crew Guide Video + Live Camera + AI Proof ---
    const mySchedules = ent.schedules.filter(m => m.tech === ent.crewUnit);
    return `
      <div class="card pad" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;border-left:4px solid #0F766E;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:16px;font-family:'Outfit',sans-serif;color:#0F766E;">🛠 Field Crew / Maintenance Portal</strong>
            <span class="mono" style="font-size:10px;padding:2px 8px;border-radius:9999px;background:#CCFBF1;color:#134E4A;font-weight:700;">LIMITED FIELD ACCESS</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">View your assigned repairs, navigate via Google Maps, capture repair photos, and verify with AI. Manager controls (dispatch, exports, webhooks, ESP32 settings) are restricted.</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <select id="entCrewUnit" class="icon-btn mono">${techOpts}</select>
          <button id="entSwitchRoleBtn" class="btn-outline" style="border-color:var(--primary);color:var(--primary);">Switch to Manager →</button>
        </div>
      </div>

      ${renderCrewGuideVideoCard()}

      <div class="grid-2" style="margin-bottom:14px;">
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="section-label">My Assigned Jobs (${myJobs.length})</span>
            <button id="entReqHelpBtn" class="act-chip red">🆘 Request Help</button>
          </div>
          ${myJobs.length === 0 ? `<div class="stat-mini" style="text-align:center;color:#0F766E;font-weight:700;padding:24px;">All assigned repairs verified &amp; online!</div>` :
            myJobs.map(inc => {
              const sg = st.signs.find(x => x.id === inc.signId);
              const mapsUrl = sg ? `https://www.google.com/maps/dir/?api=1&destination=${sg.gps[0]},${sg.gps[1]}` : '#';
              return `
                <div class="stat-mini" style="border-left:3px solid ${inc.severity==='critical'?'#BA1A1A':'#B45309'};">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                    <strong class="mono" style="color:#0F766E;">${inc.signId} • ${inc.id}</strong>
                    <span class="mono" style="font-size:10px;color:var(--text-muted);">Stage ${inc.stage}/5</span>
                  </div>
                  <div style="font-size:12px;font-weight:700;margin-top:2px;">${inc.faultType} — ${inc.signName}</div>
                  <div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:2px;">${inc.reading} • ${inc.tech}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                    <a href="${mapsUrl}" target="_blank" rel="noopener" class="act-chip emerald" style="text-decoration:none;">📍 Google Maps Directions</a>
                    <button class="act-chip orange" data-pick-verify="${inc.id}|${inc.signId}">📸 Select for Proof</button>
                  </div>
                </div>`;
            }).join('')}
        </div>

        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="section-label">📸 Photo Proof + AI Verification</span>
            <span class="mono" style="font-size:9.5px;color:${ent.geminiApiKey?'#0F766E':'#B45309'};font-weight:700;">${ent.geminiApiKey?'GEMINI 2.0 VISION LIVE':'STRICT LOCAL CHECK'}</span>
          </div>
          <select id="entVerifyTarget" class="ent-input mono">${incOpts}</select>
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <button id="entOpenCamBtn" class="btn-emerald" style="background:#0F766E;padding:8px 13px;font-size:12px;">📷 Capture Live Photo</button>
            <input id="entPhotoInput" type="file" accept="image/*" capture="environment" class="ent-input" style="flex:1;min-width:165px;" />
            <button id="entSamplePhotoBtn" class="btn-outline">Load Sample</button>
          </div>
          ${runtime.uploadedPhotoUrl ? `
            <div style="position:relative;">
              <img src="${runtime.uploadedPhotoUrl}" alt="Field Proof Preview" style="width:100%;max-height:195px;object-fit:cover;border-radius:10px;border:1px solid var(--border);display:block;"/>
              <button id="entClearPhotoBtn" class="act-chip red" style="position:absolute;top:8px;right:8px;padding:3px 8px;background:rgba(9,13,22,.85);">✕ Clear</button>
            </div>` : `
            <div style="border:1px dashed var(--border);border-radius:10px;padding:22px;text-align:center;font-size:11.5px;color:var(--text-muted);">
              Click <strong>📷 Capture Live Photo</strong> or upload a clear photo of the repaired EcoVanguard signboard. Unrelated photos will be rejected.
            </div>`}
          <button id="entRunAiVerify" class="btn-emerald" style="width:100%;padding:11px;font-size:13px;background:#0F766E;" ${openInc.length===0?'disabled':''}>✨ Verify Photo with AI &amp; Reconnect Pole</button>
          ${runtime.lastVerifyReport ? `
            <div class="ent-verify-report ${runtime.lastVerifyReport.verdict === 'PASS' ? 'pass' : 'reject'}">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                <strong class="mono" style="color:${runtime.lastVerifyReport.verdict === 'PASS' ? '#0F766E' : '#BA1A1A'};">
                  ${runtime.lastVerifyReport.verdict === 'PASS' ? '✓ VERIFIED PASS' : '✗ REJECTED — UNRELATED / INVALID PHOTO'}
                </strong>
                <span class="mono" style="font-size:10px;font-weight:700;">${runtime.lastVerifyReport.confidence}% • ${runtime.lastVerifyReport.model}</span>
              </div>
              <div style="font-size:11px;margin-bottom:6px;">${runtime.lastVerifyReport.summary}</div>
              ${(runtime.lastVerifyReport.checks || []).map(ch => `
                <div class="ent-check-row">
                  <span>${ch.pass ? '✅' : '❌'} ${ch.label}</span>
                  <span style="color:${ch.pass ? '#0F766E' : '#BA1A1A'};font-weight:700;">${ch.detail}</span>
                </div>`).join('')}
            </div>` : ''}
        </div>
      </div>

      <div class="card pad">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:6px;">
          <span class="section-label">📅 My Scheduled Preventive Maintenance (${mySchedules.length})</span>
          <span class="mono" style="font-size:10px;color:var(--text-dim);">Read-only schedule assigned by Manager</span>
        </div>
        ${mySchedules.length === 0 ? `<div style="font-size:12px;color:var(--text-muted);padding:12px;">No preventive maintenance tasks currently assigned to ${ent.crewUnit}.</div>` : `
        <div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Pole</th><th>Task</th><th>Due Date</th><th>Cadence</th><th>Status</th></tr></thead>
          <tbody>${mySchedules.map(m => `
            <tr>
              <td class="mono">${m.id}</td>
              <td class="mono" style="font-weight:700;color:#0F766E;">${m.signId}</td>
              <td>${m.title}</td>
              <td class="mono">${m.due}</td>
              <td>${m.cadence}</td>
              <td><span class="status-badge ${m.status==='completed'?'st-healthy':'st-low-battery'}">${m.status}</span></td>
            </tr>`).join('')}</tbody>
        </table></div>`}
      </div>`;
  }

  // ===== REAL LIVE CAMERA CAPTURE MODAL (WebRTC getUserMedia) =====
  let activeCamStream = null;
  let camFacing = 'environment';

  function stopCameraStream() {
    if (activeCamStream) {
      activeCamStream.getTracks().forEach(t => t.stop());
      activeCamStream = null;
    }
    const bd = document.getElementById('entCamBackdrop');
    if (bd) bd.classList.remove('open');
  }

  async function openCameraModal() {
    let bd = document.getElementById('entCamBackdrop');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'entCamBackdrop';
      bd.className = 'ent-cam-backdrop';
      bd.innerHTML = `
        <div class="ent-cam-modal">
          <div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:14px;">📷 Capture Signboard Repair Photo</strong>
            <button id="entCamClose" class="btn-outline" style="padding:3px 8px;">✕</button>
          </div>
          <div class="ent-cam-stage">
            <video id="entCamVideo" autoplay playsinline muted></video>
            <div class="ent-cam-reticle"><span>Frame upright orange signboard inside box</span></div>
          </div>
          <div style="padding:12px 16px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center;">
            <button id="entCamFlip" class="btn-outline">🔄 Flip Camera</button>
            <div style="display:flex;gap:8px;">
              <button id="entCamCancel" class="btn-outline">Cancel</button>
              <button id="entCamSnap" class="btn-primary">📸 Snap Photo</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(bd);
      document.getElementById('entCamClose').onclick = stopCameraStream;
      document.getElementById('entCamCancel').onclick = stopCameraStream;
      document.getElementById('entCamFlip').onclick = () => {
        camFacing = camFacing === 'environment' ? 'user' : 'environment';
        openCameraModal();
      };
      document.getElementById('entCamSnap').onclick = () => {
        const video = document.getElementById('entCamVideo');
        if (!video || !video.videoWidth) {
          window.EV.toast('Camera Not Ready', 'Wait for live video feed before snapping.', 'warning');
          return;
        }
        const c = document.createElement('canvas');
        c.width = video.videoWidth;
        c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
        runtime.uploadedPhotoUrl = c.toDataURL('image/jpeg', 0.9);
        runtime.uploadedPhotoMime = 'image/jpeg';
        runtime.lastVerifyReport = null;
        stopCameraStream();
        window.EV.toast('Photo Captured', 'Click "Verify Photo with AI" to inspect & restore.', 'success');
        window.EV.render();
      };
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      window.EV.toast('Camera Unavailable', 'Browser camera requires HTTPS (like your GitHub Pages link) and camera permission.', 'warning');
      return;
    }

    if (activeCamStream) {
      activeCamStream.getTracks().forEach(t => t.stop());
      activeCamStream = null;
    }
    try {
      activeCamStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: camFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      const v = document.getElementById('entCamVideo');
      v.srcObject = activeCamStream;
      bd.classList.add('open');
    } catch {
      window.EV.toast('Camera Permission Denied', 'Allow camera access or use the file upload button.', 'error');
    }
  }

  // ===== CALIBRATED DUAL-PATH SIGNBOARD VERIFIER (DAYTIME REAL + NIGHT LED) =====
  // Path A: Backlit safety-orange/amber LED signboard (night/twilight/close-up/sample)
  // Path B: Real daytime outdoor smart-pole signboard (sharp central structure vs open sky/road)
  // Strictly rejects blank frames, solid walls/sunsets, flat park/sky, striped keyboards, & selfies.
  function inspectImagePixels(dataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const W = 160, H = 120;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, W, H);
        const data = ctx.getImageData(0, 0, W, H).data;
        const total = W * H;

        let amberPx = 0, darkPx = 0, skinPx = 0;
        let sumLum = 0, sumLum2 = 0;
        let minOx = W, maxOx = -1, minOy = H, maxOy = -1;
        const lums = new Float32Array(total);

        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const p = y * W + x;
            const i = p * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            lums[p] = lum;
            sumLum += lum;
            sumLum2 += lum * lum;
            if (lum < 72) darkPx++;

            const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
            const sat = max > 0 ? delta / max : 0, val = max / 255;
            let hue = 0;
            if (delta > 0) {
              if (max === r) hue = 60 * (((g - b) / delta) % 6);
              else if (max === g) hue = 60 * ((b - r) / delta + 2);
              else hue = 60 * ((r - g) / delta + 4);
              if (hue < 0) hue += 360;
            }
            const isAmber = hue >= 6 && hue <= 52 && sat >= 0.42 && val >= 0.48;
            if (isAmber) {
              amberPx++;
              if (x < minOx) minOx = x;
              if (x > maxOx) maxOx = x;
              if (y < minOy) minOy = y;
              if (y > maxOy) maxOy = y;
            } else if (r > 95 && g > 40 && b > 20 && r > g && r > b && (r - g) > 15 && delta > 15) {
              skinPx++;
            }
          }
        }

        const mean = sumLum / total;
        const std = Math.sqrt(Math.max(0, sumLum2 / total - mean * mean));
        const amberPct = (amberPx / total) * 100;
        const darkPct = (darkPx / total) * 100;
        const skinPct = (skinPx / total) * 100;

        // Global + central-subject vs outer-background edge concentration
        let gx = 0, gy = 0, midEdge = 0, midCnt = 0, outerEdge = 0, outerCnt = 0;
        for (let y = 1; y < H - 1; y++) {
          for (let x = 1; x < W - 1; x++) {
            const idx = y * W + x;
            const ex = Math.abs(lums[idx + 1] - lums[idx - 1]);
            const ey = Math.abs(lums[idx + W] - lums[idx - W]);
            const mag = ex + ey;
            gx += ex; gy += ey;
            if (x >= W * 0.28 && x <= W * 0.72 && y >= H * 0.12 && y <= H * 0.88) {
              midEdge += mag; midCnt++;
            } else {
              outerEdge += mag; outerCnt++;
            }
          }
        }
        const avgEdge = (gx + gy) / (total * 2);
        const midEdgeAvg = midEdge / Math.max(1, midCnt);
        const outerEdgeAvg = outerEdge / Math.max(1, outerCnt);
        const centerFocusRatio = midEdgeAvg / Math.max(1.5, outerEdgeAvg);

        // Compactness check for amber LED cluster
        let bboxFill = 0, cCompact = false;
        if (amberPx >= 20 && maxOx > minOx && maxOy > minOy) {
          const bw = maxOx - minOx + 1, bh = maxOy - minOy + 1;
          bboxFill = amberPx / (bw * bh);
          const asp = bw / bh;
          cCompact = asp >= 0.4 && asp <= 2.4 && bboxFill <= 0.68 && (bw * bh) <= total * 0.58;
        }

        const isSampleSvg = dataUrl.startsWith('data:image/svg');
        const cRes = isSampleSvg || (img.naturalWidth >= 200 && img.naturalHeight >= 150);
        const cSharp = std >= 20 && avgEdge >= 4.0;
        const cNotWall = amberPct <= 38.0;
        const cNotSelfie = skinPct <= 20.0;

        // Path A: Backlit amber/orange LED signboard
        const pathALed = amberPct >= 0.35 && amberPct <= 38.0 && (isSampleSvg || cCompact);
        // Path B: Real daytime outdoor signboard / pole (strong central hardware detail against sky/mist/road)
        const pathBDayPole = midEdgeAvg >= 15.5 && centerFocusRatio >= 1.32 && skinPct <= 12.0 && amberPct <= 15.0;

        const passed = cRes && cSharp && cNotWall && cNotSelfie && (pathALed || pathBDayPole);

        let score = 0;
        let pathLabel = '';
        if (passed) {
          if (pathBDayPole && !pathALed) {
            score = Math.round(Math.min(95, 72 + Math.min(14, (centerFocusRatio - 1.2) * 8) + Math.min(9, midEdgeAvg * 0.25)));
            pathLabel = 'Daytime pole & signboard geometry';
          } else {
            score = Math.round(Math.min(97, 74 + Math.min(14, amberPct * 4) + Math.min(9, centerFocusRatio * 3)));
            pathLabel = 'Backlit amber/orange LED signboard';
          }
        } else {
          // Honest low score for unrelated photos (2%–22%, NEVER false 65%!)
          const sig = (pathALed ? 10 : Math.min(7, amberPct * 3)) + (centerFocusRatio >= 1.25 ? 6 : 0) + (midEdgeAvg >= 14 ? 4 : 0);
          score = Math.min(22, Math.max(2, Math.round(sig)));
        }

        const checks = [
          { label: 'Valid Resolution & Frame', pass: cRes, detail: isSampleSvg ? 'Sample 640×420' : `${img.naturalWidth}×${img.naturalHeight}` },
          { label: 'Sharpness & Contrast (Non-Blank)', pass: cSharp, detail: `σ=${std.toFixed(0)} | edge=${avgEdge.toFixed(1)}` },
          { label: 'Backlit Amber/Orange LED Cluster', pass: pathALed, detail: `${amberPct.toFixed(2)}% (compact=${cCompact?'yes':'no'})` },
          { label: 'Central Pole / Sign Structure Focus', pass: pathBDayPole, detail: `mid=${midEdgeAvg.toFixed(1)} | focus=${centerFocusRatio.toFixed(2)}×` },
          { label: 'Not Solid Wall / Sunset / Selfie', pass: cNotWall && cNotSelfie, detail: `skin=${skinPct.toFixed(1)}% | amber=${amberPct.toFixed(1)}%` }
        ];

        resolve({
          verdict: passed ? 'PASS' : 'REJECTED',
          confidence: score,
          checks,
          summary: passed
            ? `Verified (${pathLabel}) — upright EcoVanguard signboard framing confirmed (${score}%).`
            : `Photo REJECTED (${score}% match): does not show a centered outdoor smart signboard pole or backlit amber LED triangle. Add a free Gemini API key in Alerts & Webhooks for semantic AI recognition.`
        });
      };
      img.onerror = () => resolve({
        verdict: 'REJECTED',
        confidence: 0,
        checks: [{ label: 'Valid Image Decode', pass: false, detail: 'Could not read image' }],
        summary: 'Unable to decode uploaded image.'
      });
      img.src = dataUrl;
    });
  }

  async function runAiPhotoVerification(incId, signId) {
    const st = window.EV.getState();
    const inc = st.incidents.find(i => i.id === incId);
    const sg = st.signs.find(s => s.id === signId);
    if (!inc || !sg) return;
    if (!runtime.uploadedPhotoUrl) {
      window.EV.toast('Photo Required', 'Capture a live photo or upload a signboard repair photo first.', 'warning');
      return;
    }

    let model = 'Strict Local Pixel Check';
    let verdict = 'REJECTED';
    let confidence = 0;
    let checks = [];
    let summary = '';

    const isRaster = runtime.uploadedPhotoUrl.startsWith('data:image/') && !runtime.uploadedPhotoUrl.startsWith('data:image/svg');
    if (ent.geminiApiKey && isRaster) {
      try {
        const b64 = runtime.uploadedPhotoUrl.split(',')[1];
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(ent.geminiApiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: `STRICT VERIFICATION for EcoVanguard highway signboard ${signId} (issue: ${inc.faultType}). Examine this photo carefully and decide if it ACTUALLY shows a real upright highway/road warning signboard pole with signage visible. REJECT selfies, people, pets, food, laptops, indoor walls, screenshots, blank/blurry frames, or unrelated photos. Respond ONLY with raw JSON: {"isValidSignboard":true/false,"upright":true/false,"signVisible":true/false,"confidence":0-100,"verdict":"PASS" or "REJECTED","reason":"short 1 sentence explanation"}` },
                { inline_data: { mime_type: runtime.uploadedPhotoMime || 'image/jpeg', data: b64 } }
              ]
            }]
          })
        });
        const data = await resp.json();
        const rawTxt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawTxt.replace(/```json|```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        model = 'Gemini 2.0 Flash Vision';
        confidence = Math.round(Number(parsed.confidence) || 0);
        const ok = parsed.isValidSignboard === true && parsed.verdict === 'PASS' && confidence >= 80;
        verdict = ok ? 'PASS' : 'REJECTED';
        summary = String(parsed.reason || (ok ? 'Verified upright signboard.' : 'Unrelated or invalid photo rejected by Gemini Vision.'));
        checks = [
          { label: 'Real Highway Signboard Detected', pass: !!parsed.isValidSignboard, detail: parsed.isValidSignboard ? 'YES' : 'NO' },
          { label: 'Pole Upright & Intact', pass: !!parsed.upright, detail: parsed.upright ? 'YES' : 'NO' },
          { label: 'Sign Face Clearly Visible', pass: !!parsed.signVisible, detail: parsed.signVisible ? 'YES' : 'NO' },
          { label: 'Gemini Confidence ≥ 80%', pass: confidence >= 80, detail: `${confidence}%` }
        ];
      } catch {
        const localRes = await inspectImagePixels(runtime.uploadedPhotoUrl);
        model = 'Strict Local Pixel Check (Gemini err)';
        verdict = localRes.verdict; confidence = localRes.confidence; checks = localRes.checks; summary = localRes.summary;
      }
    } else {
      const localRes = await inspectImagePixels(runtime.uploadedPhotoUrl);
      verdict = localRes.verdict; confidence = localRes.confidence; checks = localRes.checks; summary = localRes.summary;
    }

    runtime.lastVerifyReport = { verdict, confidence, checks, summary, model };
    ent.verifications.unshift({
      id: 'AIV-' + Math.floor(100 + Math.random() * 899),
      signId,
      incId,
      verdict,
      confidence,
      model,
      summary,
      ts: new Date().toLocaleTimeString('en-IN', { hour12: false })
    });
    saveEnt();

    if (verdict !== 'PASS') {
      window.EV.addLog(signId, `AI Photo REJECTED (${confidence}%): ${summary}`, 'ALERT');
      window.EV.saveState();
      window.EV.toast(`Photo REJECTED — ${signId}`, 'Unrelated or unclear photo. Ticket remains open.', 'error');
      window.EV.render();
      return;
    }

    // PASS ONLY: Clear structural fault metadata & dispatched banner flag, close ticket, reconnect signboard online!
    if (ent.structuralMeta) delete ent.structuralMeta[signId];
    if (ent.dispatchedHits) delete ent.dispatchedHits[signId];
    saveEnt();
    const causeText = `${inc.faultType} resolved (${inc.reading}) → AI verified ${confidence}%`;
    window.EV.restoreSign(signId, incId, `AI Photo Verified PASS (${confidence}%) — Auto-reconnected online`);
    pushCauseAlert(signId, `Resolved — Original Cause: ${inc.faultType}`, 'resolved', 'resolved');
    window.EV.toast(`${signId} Auto-Restored Online!`, causeText, 'success');
    runtime.uploadedPhotoUrl = '';
    window.EV.render();
  }

  // ===== 2. EXPORT CENTER (CSV & Printable PDF Reports) =====
  function buildCsvText(corridor) {
    const st = window.EV.getState();
    const signs = corridor === 'All' ? st.signs : st.signs.filter(s => s.corridor === corridor);
    const ids = new Set(signs.map(s => s.id));
    const incs = st.incidents.filter(i => ids.has(i.signId));
    const esc = v => {
      const s = String(v ?? '');
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [`EcoVanguard Command Center Report,Corridor: ${corridor},Generated: ${new Date().toISOString()}`, ''];
    if (ent.exportSections.energy || ent.exportSections.battery) {
      rows.push('ENERGY HARVEST & BATTERY HEALTH LOGS');
      rows.push(['Pole ID','Name','Corridor','KM','Status','Solar (W)','Wind (W)','Load (W)','Battery (V)','SoC (%)','Autonomy (d)','Tilt (deg)','LED (mA)','Brightness (%)','Rain (%)','Fault'].map(esc).join(','));
      signs.forEach(s => {
        rows.push([s.id,s.name,s.corridor,s.km,s.status,s.t.solar,s.t.wind,s.t.load,s.t.v,s.t.soc,s.t.autoD,s.t.tilt,s.t.ma,s.t.br,s.t.rain,s.fault||'None'].map(esc).join(','));
      });
      rows.push('');
    }
    if (ent.exportSections.repairs) {
      rows.push('HISTORICAL REPAIR DISPATCH TIMELINES');
      rows.push(['Ticket ID','Sign ID','Fault Type','Severity','Stage','Technician','Trigger Reading','Spare Parts','Timeline'].map(esc).join(','));
      incs.forEach(i => {
        rows.push([i.id,i.signId,i.faultType,i.severity,`${i.stage}/5`,i.tech,i.reading,i.spares.join('; '),i.history.join(' | ')].map(esc).join(','));
      });
    }
    return rows.join('\r\n');
  }

  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openPdfReport(corridor) {
    const st = window.EV.getState();
    const signs = corridor === 'All' ? st.signs : st.signs.filter(s => s.corridor === corridor);
    const ids = new Set(signs.map(s => s.id));
    const incs = st.incidents.filter(i => ids.has(i.signId));
    const totalSol = signs.reduce((a,s)=>a+s.t.solar,0).toFixed(1);
    const totalWind = signs.reduce((a,s)=>a+s.t.wind,0).toFixed(1);
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>EcoVanguard Report - ${corridor}</title>
      <style>body{font-family:Inter,system-ui,sans-serif;padding:28px;color:#0f172a;}h1{color:#ea580c;margin-bottom:4px;}table{width:100%;border-collapse:collapse;margin:14px 0;font-size:11px;}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;}th{background:#f1f5f9;}@media print{.noprint{display:none;}}</style></head>
      <body>
      <div class="noprint" style="margin-bottom:14px;"><button onclick="window.print()" style="padding:8px 16px;background:#f97316;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">🖨 Print / Save as PDF</button></div>
      <h1>EcoVanguard Command Center — Corridor Report</h1>
      <div>Corridor: <strong>${corridor}</strong> | Poles: <strong>${signs.length}</strong> | Solar Total: <strong>${totalSol} W</strong> | Wind Total: <strong>${totalWind} W</strong> | Generated: ${new Date().toLocaleString('en-IN')}</div>
      <h2>Energy Harvest & Battery Health Logs</h2>
      <table><thead><tr><th>Pole ID</th><th>Location</th><th>Status</th><th>Solar W</th><th>Wind W</th><th>Batt V / SoC</th><th>Autonomy</th><th>Tilt°</th></tr></thead>
      <tbody>${signs.map(s=>`<tr><td>${s.id}</td><td>${s.name}</td><td>${s.status}</td><td>${s.t.solar}</td><td>${s.t.wind}</td><td>${s.t.v}V / ${s.t.soc}%</td><td>${s.t.autoD}d</td><td>${s.t.tilt}°</td></tr>`).join('')}</tbody></table>
      <h2>Historical Repair Dispatch Timelines</h2>
      <table><thead><tr><th>Ticket</th><th>Pole</th><th>Fault</th><th>Stage</th><th>Technician</th><th>History</th></tr></thead>
      <tbody>${incs.map(i=>`<tr><td>${i.id}</td><td>${i.signId}</td><td>${i.faultType}</td><td>${i.stage}/5</td><td>${i.tech}</td><td>${i.history.join(' → ')}</td></tr>`).join('')}</tbody></table>
      </body></html>`;
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
    else window.EV.toast('Popup Blocked', 'Allow popups to open the printable PDF report.', 'warning');
  }

  function renderExportPage() {
    const cor = ent.exportCorridor;
    const st = window.EV.getState();
    const signs = cor === 'All' ? st.signs : st.signs.filter(s => s.corridor === cor);
    return `
      <div class="card pad" style="margin-bottom:14px;">
        <div style="font-size:16px;font-weight:800;">📊 Reports & Export Center (CSV / Printable PDF)</div>
        <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">Download detailed energy harvest (Solar vs. Wind), battery health logs, and historical repair dispatch timelines by highway corridor.</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px;">
          <select id="expCorridor" class="icon-btn mono">${window.EV.CORRIDORS.map(c=>`<option value="${c}" ${cor===c?'selected':''}>${c}</option>`).join('')}</select>
          <label style="font-size:12px;display:inline-flex;gap:5px;align-items:center;"><input type="checkbox" id="expEnergy" ${ent.exportSections.energy?'checked':''} style="accent-color:#F97316;"/>Energy Harvest</label>
          <label style="font-size:12px;display:inline-flex;gap:5px;align-items:center;"><input type="checkbox" id="expBatt" ${ent.exportSections.battery?'checked':''} style="accent-color:#F97316;"/>Battery Health</label>
          <label style="font-size:12px;display:inline-flex;gap:5px;align-items:center;"><input type="checkbox" id="expRep" ${ent.exportSections.repairs?'checked':''} style="accent-color:#F97316;"/>Repair Timelines</label>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          <button id="btnExportCsv" class="btn-primary">⬇ Download Detailed CSV</button>
          <button id="btnExportPdf" class="btn-emerald" style="padding:8px 14px;font-size:12px;">🖨 Generate PDF Report</button>
        </div>
      </div>
      <div class="card pad">
        <span class="section-label">Live Preview (${signs.length} Poles — ${cor})</span>
        <div class="table-wrap" style="margin-top:10px;"><table>
          <thead><tr><th>Pole ID</th><th>Corridor</th><th>Solar W</th><th>Wind W</th><th>Load W</th><th>Battery</th><th>Autonomy</th><th>Tilt</th><th>Status</th></tr></thead>
          <tbody>${signs.map(s=>`<tr><td class="mono" style="font-weight:700;">${s.id}</td><td>${s.corridor}</td><td class="mono" style="color:#F59E0B;">${s.t.solar}</td><td class="mono" style="color:#06B6D4;">${s.t.wind}</td><td class="mono">${s.t.load}</td><td class="mono">${s.t.v}V (${s.t.soc}%)</td><td class="mono">${s.t.autoD}d</td><td class="mono">${s.t.tilt}°</td><td><span class="status-badge st-${s.status}">${window.EV.stLabel(s.status)}</span></td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;
  }

  // ===== 3. ALERTS & WEBHOOKS + GEMINI API SETTINGS =====
  function renderWebhooksPage() {
    return `
      <div class="grid-2" style="margin-bottom:14px;">
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:15px;font-weight:800;">🔔 Automated Alert Webhooks</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Push critical MPU6050 tilt alerts, emergency strobes, and AI-verified resolutions to Slack, Discord, Teams, Telegram, or custom REST webhooks.</div>
          <div style="display:grid;grid-template-columns:1fr 120px;gap:8px;">
            <input id="whName" class="ent-input" placeholder="Webhook name (e.g. Ops Teams)" />
            <select id="whPlat" class="ent-input"><option value="slack">Slack</option><option value="discord">Discord</option><option value="teams">Teams</option><option value="telegram">Telegram</option><option value="generic">REST JSON</option></select>
          </div>
          <input id="whUrl" class="ent-input mono" placeholder="https://hooks.slack.com/services/..." />
          <div style="display:flex;gap:8px;align-items:center;">
            <label style="font-size:11px;">Tilt &gt; <input id="whTilt" type="number" value="15" style="width:52px;" class="ent-input mono"/>°</label>
            <label style="font-size:11px;">Batt &lt; <input id="whBatt" type="number" value="15" style="width:52px;" class="ent-input mono"/>%</label>
            <button id="whAddBtn" class="btn-primary" style="margin-left:auto;">+ Add Endpoint</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
            ${ent.webhooks.map(w => `
              <div class="stat-mini">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <div><strong>${w.name}</strong> <span class="mono" style="font-size:10px;color:#06B6D4;">[${w.platform.toUpperCase()}]</span></div>
                  <div style="display:flex;gap:6px;">
                    <button class="act-chip emerald" data-wh-test="${w.id}">Test</button>
                    <button class="act-chip red" data-wh-del="${w.id}">✕</button>
                  </div>
                </div>
                <div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:3px;word-break:break-all;">${w.url}</div>
                <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;font-size:10.5px;">
                  <label><input type="checkbox" style="accent-color:#F97316;" data-wh-rule="${w.id}|tilt" ${w.rules.tilt?'checked':''}/> Tilt &gt;${w.tiltDeg}°</label>
                  <label><input type="checkbox" style="accent-color:#F97316;" data-wh-rule="${w.id}|led" ${w.rules.led?'checked':''}/> LED Fault</label>
                  <label><input type="checkbox" style="accent-color:#F97316;" data-wh-rule="${w.id}|batt" ${w.rules.batt?'checked':''}/> Low Batt</label>
                  <label><input type="checkbox" style="accent-color:#F97316;" data-wh-rule="${w.id}|strobe" ${w.rules.strobe?'checked':''}/> Strobe</label>
                  <label><input type="checkbox" style="accent-color:#10B981;" data-wh-rule="${w.id}|resolved" ${w.rules.resolved?'checked':''}/> AI Restored</label>
                </div>
              </div>`).join('')}
          </div>
        </div>

        <div class="card pad" style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <div style="font-size:15px;font-weight:800;">✨ Gemini AI, Search & Vision API Settings</div>
            <div style="font-size:11.5px;color:var(--text-muted);">Optional: paste a Gemini API key to enable live Gemini 2.0 Flash chat, Google Search grounding, and Gemini Vision photo verification. Without a key, built-in local fleet AI runs automatically.</div>
            <input id="entGeminiKey" type="password" class="ent-input mono" style="margin-top:8px;" placeholder="AIza... (optional, stored only in your browser)" value="${ent.geminiApiKey}" />
            <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:8px;font-size:12px;">
              <label style="display:inline-flex;align-items:center;gap:6px;"><input type="checkbox" id="entSearchGround" ${ent.useGoogleSearch?'checked':''} style="accent-color:#06B6D4;"/> Enable Google Search grounding</label>
              <label style="display:inline-flex;align-items:center;gap:6px;"><input type="checkbox" id="entReadAloud" ${ent.voiceReadAloud?'checked':''} style="accent-color:#10B981;"/> Voice read-aloud replies</label>
            </div>
            <button id="entSaveAiKey" class="btn-primary" style="margin-top:10px;">Save AI Settings</button>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <span class="section-label">Cause-Only Owner / Manager Alert Log</span>
            <div style="display:flex;flex-direction:column;gap:7px;max-height:240px;overflow-y:auto;margin-top:8px;">
              ${ent.alerts.slice(0,10).map(a=>`<div class="ent-alert-card ${a.severity}"><div style="display:flex;justify-content:space-between;"><strong class="mono">${a.signId}</strong><span class="mono" style="font-size:9.5px;color:var(--text-dim);">${a.ts}</span></div><div>Cause: <strong>${a.cause}</strong></div></div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;
  }

  // ===== 4. INTERACTIVE 3D DIGITAL TWIN + IMAGE-TO-VIDEO ANIMATOR =====
  function render3DStudioPage() {
    const st = window.EV.getState();
    const s = st.signs.find(x => x.id === ent.selected3DId) || st.signs[0];
    return `
      <div class="grid-2">
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;font-weight:800;">🧊 Interactive 3D Digital Twin</div>
              <div style="font-size:11px;color:var(--text-muted);">Drag to orbit 360° • Scroll to zoom • Real-time tilt, strobe & VAWT rotor spin</div>
            </div>
            <select id="ent3DSelect" class="icon-btn mono">${st.signs.map(x=>`<option value="${x.id}" ${x.id===s.id?'selected':''}>${x.id}</option>`).join('')}</select>
          </div>
          <canvas id="ent3DCanvas" class="ent-canvas-3d"></canvas>
          <div class="energy-grid-3" style="margin-top:0;">
            <div class="stat-mini"><div style="font-size:9.5px;color:var(--text-muted);">MPU6050 Tilt</div><div class="mono" style="font-weight:800;color:${Math.abs(s.t.tilt)>15?'#EF4444':'#10B981'};">${s.t.tilt.toFixed(1)}°</div></div>
            <div class="stat-mini"><div style="font-size:9.5px;color:var(--text-muted);">LED Output</div><div class="mono" style="font-weight:800;color:#F97316;">${s.t.br}% (${s.mode})</div></div>
            <div class="stat-mini"><div style="font-size:9.5px;color:var(--text-muted);">Micro-VAWT</div><div class="mono" style="font-weight:800;color:#06B6D4;">${s.t.wind.toFixed(1)} W</div></div>
          </div>
        </div>

        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <div>
            <div style="font-size:15px;font-weight:800;">🎬 Animate Image into Video (.webm)</div>
            <div style="font-size:11.5px;color:var(--text-muted);">Upload any field photo (or use the live 3D snapshot) to render an animated Ken Burns incident video with live HUD telemetry overlay using browser MediaRecorder.</div>
          </div>
          <input id="vidPhotoInput" type="file" accept="image/*" class="ent-input" />
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="vidUse3D" class="btn-outline">Capture 3D Snapshot</button>
            <button id="vidRenderBtn" class="btn-primary">▶ Animate & Export WebM Video</button>
          </div>
          <canvas id="vidStageCanvas" width="640" height="360" style="width:100%;height:auto;border-radius:12px;border:1px solid var(--border);background:#070B14;"></canvas>
          <div id="vidStatus" class="mono" style="font-size:11px;color:#06B6D4;">${runtime.videoStatus || 'Ready — exports 4-second HD telemetry reel.'}</div>
          ${runtime.videoDownloadUrl ? `<a id="vidDlLink" href="${runtime.videoDownloadUrl}" download="ecovanguard-${s.id}-reel.webm" class="btn-emerald" style="text-decoration:none;">⬇ Download Animated Video (.webm)</a>` : ''}
        </div>
      </div>`;
  }

  function start3DCanvas() {
    if (runtime.anim3D) { cancelAnimationFrame(runtime.anim3D); runtime.anim3D = null; }
    const canvas = document.getElementById('ent3DCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
      canvas.height = canvas.clientHeight * Math.min(window.devicePixelRatio || 1, 2);
    };
    resize();

    let drag = null;
    canvas.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, yaw: runtime.orbit.yaw, pitch: runtime.orbit.pitch }; };
    window.onpointermove = e => {
      if (!drag) return;
      runtime.orbit.yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
      runtime.orbit.pitch = Math.max(-0.25, Math.min(0.85, drag.pitch + (e.clientY - drag.y) * 0.006));
    };
    window.onpointerup = () => { drag = null; };
    canvas.onwheel = e => {
      e.preventDefault();
      runtime.orbit.zoom = Math.max(0.65, Math.min(1.65, runtime.orbit.zoom + (e.deltaY < 0 ? 0.08 : -0.08)));
    };

    const project = (x, y, z, yaw, pitch, cx, cy, scale) => {
      // Rotate Y (yaw)
      let x1 = x * Math.cos(yaw) - z * Math.sin(yaw);
      let z1 = x * Math.sin(yaw) + z * Math.cos(yaw);
      // Rotate X (pitch)
      let y1 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
      let z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch) + 9.5;
      const p = scale / Math.max(1.5, z2);
      return { x: cx + x1 * p, y: cy - y1 * p, z: z2 };
    };

    const drawQuad = (pts, fill, stroke, lw = 1.2) => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    };

    let t = 0;
    const loop = () => {
      const cNow = document.getElementById('ent3DCanvas');
      if (!cNow) return;
      t += 0.016;
      const st = window.EV.getState();
      const s = st.signs.find(x => x.id === ent.selected3DId) || st.signs[0];
      const w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#070B14';
      ctx.fillRect(0, 0, w, h);

      if (!drag) runtime.orbit.yaw += 0.004;
      const yaw = runtime.orbit.yaw, pitch = runtime.orbit.pitch;
      const scale = Math.min(w, h) * 1.18 * runtime.orbit.zoom;
      const cx = w / 2, cy = h * 0.72;

      // Ground grid
      ctx.strokeStyle = 'rgba(51,65,85,0.45)';
      ctx.lineWidth = 1;
      for (let i = -4; i <= 4; i++) {
        const a = project(i * 1.1, 0, -4.4, yaw, pitch, cx, cy, scale);
        const b = project(i * 1.1, 0, 4.4, yaw, pitch, cx, cy, scale);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        const c = project(-4.4, 0, i * 1.1, yaw, pitch, cx, cy, scale);
        const d = project(4.4, 0, i * 1.1, yaw, pitch, cx, cy, scale);
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
      }

      const tiltRad = (Math.max(-34, Math.min(34, s.t.tilt)) * Math.PI) / 180;
      const tp = (x, y, z) => {
        const rx = x * Math.cos(tiltRad) - y * Math.sin(tiltRad);
        const ry = x * Math.sin(tiltRad) + y * Math.cos(tiltRad);
        return project(rx, ry, z, yaw, pitch, cx, cy, scale);
      };

      // Baseplate
      drawQuad([tp(-0.5, 0.04, -0.5), tp(0.5, 0.04, -0.5), tp(0.5, 0.04, 0.5), tp(-0.5, 0.04, 0.5)], '#334155', '#64748b');
      // Mast pole
      const pBot = tp(0, 0.04, 0), pTop = tp(0, 3.6, 0);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = Math.max(6, scale * 0.018); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pBot.x, pBot.y); ctx.lineTo(pTop.x, pTop.y); ctx.stroke();

      // Glowing safety-orange signboard cabinet
      const isOff = s.mode === 'maintenance' || s.ledFault;
      const strobe = s.mode === 'strobe' ? (Math.sin(t * 14) > 0 ? 1 : 0.16) : 1;
      const bright = isOff ? 0 : (s.t.br / 100) * strobe;
      const front = [tp(-0.85, 3.25, 0.12), tp(0.85, 3.25, 0.12), tp(0.85, 1.85, 0.12), tp(-0.85, 1.85, 0.12)];
      const back = [tp(-0.85, 3.25, -0.12), tp(0.85, 3.25, -0.12), tp(0.85, 1.85, -0.12), tp(-0.85, 1.85, -0.12)];
      drawQuad(back, '#0f172a', '#334155');
      if (bright > 0.05) {
        ctx.save(); ctx.shadowColor = '#F97316'; ctx.shadowBlur = 28 * bright;
        drawQuad(front, `rgba(17,24,39,0.96)`, '#F97316', 3);
        ctx.restore();
      } else {
        drawQuad(front, '#111827', '#475569', 2);
      }
      // Glowing warning triangle on sign front
      const tri = [tp(0, 3.05, 0.14), tp(0.55, 2.08, 0.14), tp(-0.55, 2.08, 0.14)];
      drawQuad(tri, null, bright > 0.05 ? `rgba(249,115,22,${Math.min(1, 0.35 + bright * 0.8)})` : '#475569', 3.2);

      // Angled solar panel
      drawQuad([tp(-0.95, 3.88, -0.25), tp(0.05, 3.88, -0.25), tp(0.05, 3.68, 0.38), tp(-0.95, 3.68, 0.38)], '#0c4a6e', '#22d3ee', 1.6);

      // Spinning 3D Micro-VAWT turbine blades
      const spin = t * (2.2 + s.t.wind * 0.6);
      for (let i = 0; i < 3; i++) {
        const ang = spin + (i * Math.PI * 2) / 3;
        const bx = 0.5 + Math.cos(ang) * 0.28;
        const bz = Math.sin(ang) * 0.28;
        drawQuad([tp(bx, 3.62, bz), tp(bx + 0.06, 3.62, bz + 0.06), tp(bx + 0.06, 4.32, bz + 0.06), tp(bx, 4.32, bz)], 'rgba(6,182,212,0.72)', '#67e8f9', 1.2);
      }

      // HUD caption
      ctx.fillStyle = '#94a3b8';
      ctx.font = `600 ${Math.max(12, w * 0.018)}px JetBrains Mono, monospace`;
      ctx.fillText(`${s.id} • TILT ${s.t.tilt.toFixed(1)}° • OUT ${s.t.br}% • VAWT ${s.t.wind.toFixed(1)}W`, 16, 28);

      runtime.anim3D = requestAnimationFrame(loop);
    };
    loop();
  }

  function animateImageToVideo(signId) {
    const stage = document.getElementById('vidStageCanvas');
    const stEl = document.getElementById('vidStatus');
    if (!stage) return;
    const ctx = stage.getContext('2d');
    const st = window.EV.getState();
    const s = st.signs.find(x => x.id === signId) || st.signs[0];
    const src = runtime.videoPreviewImg || SAMPLE_PHOTO_SVG(s.id, s.status.toUpperCase());
    const img = new Image();
    img.onload = () => {
      if (typeof MediaRecorder === 'undefined' || !stage.captureStream) {
        if (stEl) stEl.textContent = 'MediaRecorder not supported in this browser.';
        return;
      }
      const stream = stage.captureStream(24);
      const chunks = [];
      let rec;
      try {
        rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' });
      } catch {
        rec = new MediaRecorder(stream);
      }
      rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        runtime.videoDownloadUrl = URL.createObjectURL(blob);
        runtime.videoStatus = `Export ready (${(blob.size / 1024).toFixed(0)} KB WebM video).`;
        window.EV.toast('Video Export Ready', `Animated incident reel created for ${s.id}.`, 'success');
        window.EV.render();
      };
      rec.start();
      if (stEl) stEl.textContent = 'Rendering animated 4s WebM reel...';
      const totalFrames = 96;
      let frame = 0;
      const drawFrame = () => {
        const p = frame / totalFrames;
        const zoom = 1 + p * 0.14;
        const dw = stage.width * zoom;
        const dh = stage.height * zoom;
        const ox = (stage.width - dw) / 2 - (p - 0.5) * 28;
        const oy = (stage.height - dh) / 2;
        ctx.fillStyle = '#070B14'; ctx.fillRect(0, 0, stage.width, stage.height);
        ctx.drawImage(img, ox, oy, dw, dh);
        ctx.fillStyle = 'rgba(9,13,22,0.72)';
        ctx.fillRect(14, 14, 340, 62);
        ctx.strokeStyle = '#F97316'; ctx.lineWidth = 2;
        ctx.strokeRect(14, 14, 340, 62);
        ctx.fillStyle = '#F97316'; ctx.font = 'bold 15px monospace';
        ctx.fillText(`ECOVANGUARD TELEMETRY • ${s.id}`, 26, 38);
        ctx.fillStyle = '#e2e8f0'; ctx.font = '12px monospace';
        ctx.fillText(`TILT ${s.t.tilt.toFixed(1)}° | SOC ${Math.round(s.t.soc)}% | ${Math.round(p * 100)}%`, 26, 60);
        frame++;
        if (frame < totalFrames) setTimeout(drawFrame, 1000 / 24);
        else rec.stop();
      };
      drawFrame();
    };
    img.src = src;
  }

  // ===== 5. GOOGLE MAPS EMBED & DIRECTIONS =====
  function renderGoogleMapsPage() {
    const st = window.EV.getState();
    const s = st.signs.find(x => x.id === ent.gmapsSignId) || st.signs[0];
    const embedUrl = `https://maps.google.com/maps?q=${s.gps[0]},${s.gps[1]}&z=13&output=embed`;
    return `
      <div class="card pad" style="margin-bottom:14px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;">
        <div>
          <div style="font-size:15px;font-weight:800;">🗺 Google Maps Live Location & Crew Navigation</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Embed centered on ${s.id} (${s.name}) — ${s.gps[0].toFixed(4)}°N, ${s.gps[1].toFixed(4)}°E</div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <select id="gmSelect" class="icon-btn mono">${st.signs.map(x=>`<option value="${x.id}" ${x.id===s.id?'selected':''}>${x.id} — ${x.name}</option>`).join('')}</select>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${s.gps[0]},${s.gps[1]}" target="_blank" rel="noopener" class="btn-primary" style="text-decoration:none;">🧭 Get Crew Directions</a>
        </div>
      </div>
      <div class="card" style="overflow:hidden;margin-bottom:14px;">
        <iframe title="Google Maps Corridor" src="${embedUrl}" width="100%" height="410" style="border:0;display:block;" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
      </div>
      <div class="card pad">
        <span class="section-label">All 12 Poles — Direct Google Maps Links</span>
        <div class="quick-poles">${st.signs.map(x=>`
          <div class="stat-mini">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong class="mono" style="font-size:11px;">${x.id.replace('EV-','')}</strong>
              <span style="width:8px;height:8px;border-radius:99px;background:${window.EV.stColor(x.status)};"></span>
            </div>
            <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${x.name}</div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <button class="act-chip orange" style="font-size:9.5px;padding:3px 7px;" data-gm-pick="${x.id}">Focus</button>
              <a href="https://www.google.com/maps/search/?api=1&query=${x.gps[0]},${x.gps[1]}" target="_blank" rel="noopener" class="act-chip emerald" style="font-size:9.5px;padding:3px 7px;text-decoration:none;">Open Maps</a>
            </div>
          </div>`).join('')}</div>
      </div>`;
  }

  // ===== 6. SQL DATABASE EXPLORER =====
  function getSqlTables() {
    const st = window.EV.getState();
    return {
      signboards: st.signs.map(s => ({ id: s.id, name: s.name, corridor: s.corridor, km: s.km, status: s.status, mode: s.mode, soc: s.t.soc, voltage: s.t.v, solar_w: s.t.solar, wind_w: s.t.wind, tilt: s.t.tilt, autonomy_d: s.t.autoD })),
      incidents: st.incidents.map(i => ({ id: i.id, sign_id: i.signId, fault_type: i.faultType, severity: i.severity, stage: i.stage, tech: i.tech, reading: i.reading })),
      maintenance_schedules: ent.schedules.map(m => ({ id: m.id, sign_id: m.signId, title: m.title, tech: m.tech, due: m.due, cadence: m.cadence, status: m.status })),
      alert_notifications: ent.alerts.map(a => ({ id: a.id, ts: a.ts, sign_id: a.signId, cause: a.cause, severity: a.severity, webhook: a.webhook })),
      webhook_endpoints: ent.webhooks.map(w => ({ id: w.id, name: w.name, platform: w.platform, enabled: w.enabled, tilt_deg: w.tiltDeg, batt_pct: w.battPct })),
      ai_verifications: ent.verifications
    };
  }

  function runSqlQuery(query) {
    const tables = getSqlTables();
    const q = query.trim().replace(/;+$/, '');
    const m = q.match(/^SELECT\s+(.+?)\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i);
    if (!m) return { error: 'Supported syntax: SELECT cols|* FROM table [WHERE col op val] [ORDER BY col ASC|DESC] [LIMIT n]' };
    const [, colsRaw, tblName, whereRaw, orderCol, orderDir, limitRaw] = m;
    const rows = tables[tblName.toLowerCase()];
    if (!rows) return { error: `Unknown table "${tblName}". Available: ${Object.keys(tables).join(', ')}` };
    let data = [...rows];
    if (whereRaw) {
      const wm = whereRaw.match(/^(\w+)\s*(=|!=|>|<|>=|<=)\s*(.+)$/);
      if (!wm) return { error: `Unsupported WHERE clause: "${whereRaw}"` };
      const [, wc, op, rvRaw] = wm;
      const rv = rvRaw.trim().replace(/^["']|["']$/g, '');
      const rvNum = Number(rv);
      data = data.filter(r => {
        const lv = r[wc];
        const lNum = Number(lv);
        const cmpNum = !isNaN(rvNum) && !isNaN(lNum) && rv !== '';
        if (op === '=') return String(lv).toLowerCase() === rv.toLowerCase();
        if (op === '!=') return String(lv).toLowerCase() !== rv.toLowerCase();
        if (op === '>') return cmpNum && lNum > rvNum;
        if (op === '<') return cmpNum && lNum < rvNum;
        if (op === '>=') return cmpNum && lNum >= rvNum;
        if (op === '<=') return cmpNum && lNum <= rvNum;
        return false;
      });
    }
    if (/^COUNT\(\*\)$/i.test(colsRaw.trim())) return { cols: ['count'], rows: [{ count: data.length }] };
    if (orderCol) {
      const dir = (orderDir || 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
      data.sort((a, b) => (a[orderCol] > b[orderCol] ? dir : a[orderCol] < b[orderCol] ? -dir : 0));
    }
    if (limitRaw) data = data.slice(0, Number(limitRaw));
    const cols = colsRaw.trim() === '*' ? (data[0] ? Object.keys(data[0]) : []) : colsRaw.split(',').map(s => s.trim());
    return { cols, rows: data };
  }

  function renderSqlPage() {
    const res = runtime.sqlResult || runSqlQuery(runtime.sqlText);
    const presets = [
      ['Faulty Poles', 'SELECT id, name, corridor, status, soc, tilt FROM signboards WHERE status != "healthy" ORDER BY soc ASC'],
      ['All Incidents', 'SELECT id, sign_id, fault_type, stage, tech FROM incidents ORDER BY stage ASC'],
      ['Low Autonomy', 'SELECT id, corridor, soc, autonomy_d FROM signboards WHERE autonomy_d < 6 ORDER BY autonomy_d ASC'],
      ['Schedules', 'SELECT * FROM maintenance_schedules'],
      ['Alerts Log', 'SELECT * FROM alert_notifications LIMIT 10']
    ];
    return `
      <div class="card pad" style="margin-bottom:14px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <div>
            <div style="font-size:15px;font-weight:800;">🗄 Embedded SQL Database Explorer</div>
            <div style="font-size:11.5px;color:var(--text-muted);">Query live fleet tables in-browser or download the production PostgreSQL schema (<code>database/schema.sql</code>).</div>
          </div>
          <button id="sqlDumpBtn" class="btn-outline">⬇ Download .sql Dump</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;">
          ${presets.map(([l,q])=>`<button class="act-chip orange" data-sql-preset="${encodeURIComponent(q)}">${l}</button>`).join('')}
        </div>
        <textarea id="sqlInput" class="ent-sql-area">${runtime.sqlText}</textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span class="mono" style="font-size:10px;color:var(--text-muted);">Tables: signboards, incidents, maintenance_schedules, alert_notifications, webhook_endpoints, ai_verifications</span>
          <button id="sqlRunBtn" class="btn-primary">▶ Run SQL Query</button>
        </div>
      </div>
      <div class="card pad">
        ${res.error ? `<div style="color:#EF4444;font-family:monospace;font-size:12px;">Error: ${res.error}</div>` : `
          <div style="margin-bottom:8px;font-size:11px;color:var(--text-muted);" class="mono">${res.rows.length} row(s) returned</div>
          <div class="table-wrap"><table>
            <thead><tr>${res.cols.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
            <tbody>${res.rows.map(r=>`<tr>${res.cols.map(c=>`<td class="mono">${r[c] ?? ''}</td>`).join('')}</tr>`).join('')}</tbody>
          </table></div>`}
      </div>`;
  }

  // ===== 7. GEMINI AI COPILOT CHATBOT & VOICE CONVERSATIONS =====
  function speak(text) {
    if (!ent.voiceReadAloud || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[*`#]/g, '').slice(0, 260));
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  async function handleAiQuery(userText) {
    const q = userText.trim();
    if (!q) return;
    ent.chat.push({ role: 'user', text: q });
    const ql = q.toLowerCase();
    const st = window.EV.getState();

    // Direct voice/chat command execution
    if (ql.includes('daylight') || ql.includes('light mode')) {
      window.EV.toggleTheme();
      const reply = 'Toggled Daylight / Dark telemetry theme.';
      ent.chat.push({ role: 'assistant', text: reply }); speak(reply); saveEnt(); renderChatPanel(); return;
    }
    if (ql.includes('export csv') || ql.includes('download csv')) {
      downloadFile(`ecovanguard-${ent.exportCorridor.replace(/\s+/g,'-')}.csv`, buildCsvText(ent.exportCorridor), 'text/csv;charset=utf-8;');
      const reply = `Downloaded detailed CSV report for ${ent.exportCorridor}.`;
      ent.chat.push({ role: 'assistant', text: reply }); speak(reply); saveEnt(); renderChatPanel(); return;
    }
    if (ql.includes('open 3d') || ql.includes('3d view')) {
      window.EV.setTab('3d');
      const reply = 'Opened the interactive 3D Digital Twin Studio.';
      ent.chat.push({ role: 'assistant', text: reply }); speak(reply); saveEnt(); renderChatPanel(); return;
    }
    if (ql.includes('force 100') && ql.includes('sh-17')) {
      st.signs.filter(s => s.corridor === 'SH-17 Ghat').forEach(s => window.EV.setMode(s.id, 'force-100'));
      const reply = 'Forced 100% illumination across all SH-17 Ghat signboards.';
      ent.chat.push({ role: 'assistant', text: reply }); speak(reply); saveEnt(); renderChatPanel(); return;
    }

    // Build live fleet snapshot for Gemini or local assistant
    const damaged = st.signs.filter(s => s.status === 'damaged');
    const low = st.signs.filter(s => s.status === 'low-battery');
    const summary = `Fleet: 12 poles. Healthy: ${st.signs.filter(s=>s.status==='healthy').length}. Low Batt: ${low.map(s=>`${s.id}(${s.t.soc}%)`).join(', ')||'None'}. Damaged: ${damaged.map(s=>`${s.id}(${s.fault})`).join(', ')||'None'}. Avg Autonomy: ${(st.signs.reduce((a,s)=>a+s.t.autoD,0)/12).toFixed(1)}d.`;

    if (ent.geminiApiKey) {
      renderChatPanel();
      try {
        const body = {
          contents: [{ parts: [{ text: `You are EcoVanguard AI Copilot for an off-grid solar+wind highway smart signboard fleet. Live telemetry: ${summary}\nUser question: ${q}` }] }]
        };
        if (ent.useGoogleSearch) body.tools = [{ google_search: {} }];
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(ent.geminiApiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await resp.json();
        const txt = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join('\n');
        if (txt) {
          ent.chat.push({ role: 'assistant', text: txt });
          speak(txt);
          saveEnt();
          renderChatPanel();
          return;
        }
      } catch {
        // Fall through gracefully to local fleet copilot
      }
    }

    // Smart local fleet response
    let reply = '';
    if (ql.includes('damage') || ql.includes('fault') || ql.includes('broken')) {
      reply = damaged.length
        ? `Currently ${damaged.length} damaged/fault poles:\n` + damaged.map(s => `• ${s.id} (${s.name}): ${s.fault}`).join('\n')
        : 'All 12 signboards are currently clear of critical damage.';
    } else if (ql.includes('battery') || ql.includes('low') || ql.includes('autonomy')) {
      reply = `${summary}\nRecommendation: Prioritize canopy pruning & panel wipe at EV-NH275-04 (Maddur Blind Turn) to recover Solar PV yield.`;
    } else {
      reply = `${summary}\n\nTry commands: "show damaged signs", "force 100 on SH-17", "open 3d view", "export csv", or "toggle daylight".`;
    }
    ent.chat.push({ role: 'assistant', text: reply });
    speak(reply);
    saveEnt();
    renderChatPanel();
  }

  function startVoiceRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.EV.toast('Voice Unavailable', 'Use Chrome or Edge for Web Speech API voice control.', 'warning');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    runtime.listening = true;
    document.getElementById('entAiFab')?.classList.add('listening');
    window.EV.toast('Listening…', 'Speak a fleet command or question.', 'info');
    rec.onresult = e => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        runtime.chatOpen = true;
        handleAiQuery(transcript);
      }
    };
    rec.onerror = () => window.EV.toast('Voice Stopped', 'No speech detected.', 'warning');
    rec.onend = () => {
      runtime.listening = false;
      document.getElementById('entAiFab')?.classList.remove('listening');
    };
    rec.start();
  }

  function renderChatPanel() {
    const panel = document.getElementById('entChatPanel');
    if (!panel) return;
    panel.classList.toggle('open', runtime.chatOpen);
    if (!runtime.chatOpen) return;
    panel.innerHTML = `
      <div class="ent-chat-head">
        <div>
          <strong style="font-size:13px;">🤖 EcoVanguard AI Copilot</strong>
          <div class="mono" style="font-size:9.5px;color:${ent.geminiApiKey?'#10B981':'#06B6D4'};">${ent.geminiApiKey?`GEMINI 2.0${ent.useGoogleSearch?' + SEARCH':''}`:'LOCAL FLEET AI + VOICE'}</div>
        </div>
        <button id="entCloseChat" class="btn-outline" style="padding:3px 8px;">✕</button>
      </div>
      <div id="entChatMsgs" class="ent-chat-msgs">
        ${ent.chat.map(m=>`<div class="ent-msg ${m.role}">${m.text}</div>`).join('')}
      </div>
      <div class="ent-chat-bar">
        <button id="entMicBtn" class="btn-outline" title="Speak voice command" style="padding:7px 9px;">🎤</button>
        <input id="entChatInput" class="ent-input" placeholder="Ask fleet status or command..." />
        <button id="entChatSend" class="btn-primary" style="padding:7px 11px;">Send</button>
      </div>`;
    const msgs = document.getElementById('entChatMsgs');
    msgs.scrollTop = msgs.scrollHeight;
    document.getElementById('entCloseChat').onclick = () => { runtime.chatOpen = false; renderChatPanel(); };
    document.getElementById('entMicBtn').onclick = startVoiceRecognition;
    const sendFn = () => {
      const inp = document.getElementById('entChatInput');
      const v = inp.value;
      if (!v.trim()) return;
      inp.value = '';
      handleAiQuery(v);
    };
    document.getElementById('entChatSend').onclick = sendFn;
    document.getElementById('entChatInput').onkeydown = e => { if (e.key === 'Enter') sendFn(); };
  }

  // ===== DUAL STRUCTURAL ALERT CLASSIFICATION (MPU6050 HIT vs. POLE TILT) =====
  // Alert Type A — CRITICAL: HIT / ACCIDENT (peakG > 2.5g OR angular jerk > 120 deg/s OR knockdown tilt > 35 deg)
  // Alert Type B — WARNING: POLE TILT (static inclination 12 deg to 35 deg, low shock)
  function ensureStructuralMeta() {
    const st = window.EV.getState();
    if (!ent.structuralMeta) ent.structuralMeta = {};
    let seededNow = false;
    // Seed EV-NH275-06 as a realistic Vehicle Hit / Accident (4.6g, 168 deg/s jerk, 64.0 deg knockdown)
    const hitPole = st.signs.find(s => s.id === 'EV-NH275-06');
    if (hitPole && hitPole.status === 'damaged' && !ent.structuralMeta['EV-NH275-06']) {
      hitPole.t.tilt = 64.0;
      hitPole.t.g = 4.6;
      hitPole.mode = 'strobe';
      hitPole.fault = 'CRITICAL: HIT / ACCIDENT — Peak 4.6g | Jerk 168°/s | Knockdown 64.0°';
      ent.structuralMeta['EV-NH275-06'] = {
        kind: 'hit',
        peakG: 4.6,
        jerkDegS: 168,
        knockdownDeg: 64.0,
        ts: '2026-12-23 21:41:12 IST',
        priority: 'Emergency Highway Patrol + Crane Retrieval'
      };
      const inc = st.incidents.find(i => i.signId === 'EV-NH275-06' && i.stage < 5);
      if (inc) {
        inc.faultType = 'HIT / ACCIDENT';
        inc.reading = 'Peak 4.6g | Jerk 168°/s | Knockdown 64.0°';
      }
      window.EV.saveState();
      saveEnt();
      seededNow = true;
    }
    return seededNow;
  }

  function classifyPole(sign) {
    const meta = (ent.structuralMeta || {})[sign.id];
    const absTilt = Math.abs(sign.t.tilt);
    if (sign.status === 'healthy' || sign.mode === 'maintenance') return 'none';
    if (meta && meta.kind === 'hit' && (absTilt > 35 || meta.peakG > 2.5)) return 'hit';
    if (sign.t.g > 2.5 || absTilt > 35 || (meta && meta.jerkDegS > 120)) return 'hit';
    if (meta && meta.kind === 'tilt' && absTilt >= 12) return 'tilt';
    if (absTilt >= 12 && absTilt <= 35) return 'tilt';
    return 'none';
  }

  function triggerVehicleHit(signId, peakG = 4.6, jerk = 168, knockdownDeg = 64.0) {
    const st = window.EV.getState();
    const s = st.signs.find(x => x.id === signId);
    if (!s) return;
    const ts = new Date().toLocaleString('en-IN', { hour12: false });
    s.t.tilt = knockdownDeg;
    s.t.g = peakG;
    s.mode = 'strobe'; // Automatic 250ms Emergency Orange Hazard Strobe
    s.status = 'damaged';
    s.fault = `CRITICAL: HIT / ACCIDENT — Peak ${peakG.toFixed(1)}g | Jerk ${jerk}°/s | Knockdown ${knockdownDeg.toFixed(1)}°`;
    if (!ent.structuralMeta) ent.structuralMeta = {};
    if (!ent.dispatchedHits) ent.dispatchedHits = {};
    delete ent.dispatchedHits[s.id]; // New hit re-arms top red alert banner
    ent.structuralMeta[s.id] = {
      kind: 'hit',
      peakG,
      jerkDegS: jerk,
      knockdownDeg,
      ts,
      priority: 'Emergency Highway Patrol + Crane Retrieval'
    };
    st.incidents.unshift({
      id: 'HIT-2026-' + Math.floor(100 + Math.random() * 899),
      signId: s.id,
      signName: s.name,
      faultType: 'HIT / ACCIDENT',
      severity: 'critical',
      reading: `Peak ${peakG.toFixed(1)}g | Jerk ${jerk}°/s | Knockdown ${knockdownDeg.toFixed(1)}°`,
      stage: 1,
      tech: 'Highway Patrol + Crane Unit',
      spares: ['Anchor Base Bolts (M16 Set)', 'Amber LED Matrix Strip (24W)'],
      history: [`${ts} — CRITICAL HIT detected (250ms orange strobe auto-activated)`]
    });
    window.EV.addLog(s.id, `CRITICAL HIT / ACCIDENT: ${peakG.toFixed(1)}g, ${knockdownDeg.toFixed(1)}° knockdown (Patrol + Crane)`, 'ALERT');
    pushCauseAlert(s.id, `HIT / ACCIDENT — ${peakG.toFixed(1)}g impact, ${knockdownDeg.toFixed(1)}° knockdown`, 'critical', 'tilt');
    window.EV.saveState(); saveEnt();
    window.EV.toast(`CRITICAL HIT: ${s.id}`, `${peakG.toFixed(1)}g | ${knockdownDeg.toFixed(1)}° knockdown. 250ms strobe ON.`, 'error');
    window.EV.render();
  }

  function triggerGradualTilt(signId, tiltDeg = 19.4, peakG = 0.22) {
    const st = window.EV.getState();
    const s = st.signs.find(x => x.id === signId);
    if (!s) return;
    const ts = new Date().toLocaleString('en-IN', { hour12: false });
    s.t.tilt = tiltDeg;
    s.t.g = peakG;
    s.status = 'low-battery'; // Amber warning tier
    s.fault = `WARNING: POLE TILT — Static inclination ${tiltDeg.toFixed(1)}° (12°–35° range, low shock ${peakG.toFixed(2)}g)`;
    if (!ent.structuralMeta) ent.structuralMeta = {};
    if (!ent.dispatchedHits) ent.dispatchedHits = {};
    delete ent.dispatchedHits[s.id]; // New hit re-arms top red alert banner
    ent.structuralMeta[s.id] = {
      kind: 'tilt',
      peakG,
      jerkDegS: 14,
      knockdownDeg: tiltDeg,
      ts,
      priority: 'Leveling / Anchor-Bolt Crew (Scheduled)'
    };
    st.incidents.unshift({
      id: 'TLT-2026-' + Math.floor(100 + Math.random() * 899),
      signId: s.id,
      signName: s.name,
      faultType: 'POLE TILT (Gradual)',
      severity: 'warning',
      reading: `Static Tilt ${tiltDeg.toFixed(1)}° | Shock ${peakG.toFixed(2)}g`,
      stage: 1,
      tech: 'Unassigned',
      spares: ['Anchor Base Bolts (M16 Set)'],
      history: [`${ts} — Gradual pole lean detected (${tiltDeg.toFixed(1)}°, <2.5g)`]
    });
    window.EV.addLog(s.id, `WARNING POLE TILT: ${tiltDeg.toFixed(1)}° gradual drift`, 'INFO');
    pushCauseAlert(s.id, `POLE TILT — Static lean ${tiltDeg.toFixed(1)}° (no impact shock)`, 'warning', 'tilt');
    window.EV.saveState(); saveEnt();
    window.EV.toast(`WARNING: ${s.id} Pole Tilt`, `Gradual ${tiltDeg.toFixed(1)}° lean. Leveling crew recommended.`, 'warning');
    window.EV.render();
  }

  function renderHitBannerAndOverlays() {
    if (ensureStructuralMeta()) {
      setTimeout(() => window.EV.render(), 0);
    }
    const st = window.EV.getState();
    const hits = st.signs.filter(s => classifyPole(s) === 'hit');
    const tilts = st.signs.filter(s => classifyPole(s) === 'tilt');

    const slot = document.getElementById('entHitBannerSlot');
    if (slot) {
      if (ent.role === 'crew') {
        slot.innerHTML = '';
      } else {
        const dispatched = ent.dispatchedHits || {};
        const undispatchedHits = hits.filter(h => !dispatched[h.id]);
        if (undispatchedHits.length === 0) {
          slot.innerHTML = '';
        } else {
          const s = undispatchedHits[0];
          const m = (ent.structuralMeta || {})[s.id] || { peakG: s.t.g, jerkDegS: 140, knockdownDeg: s.t.tilt, ts: new Date().toLocaleTimeString('en-IN') };
          slot.innerHTML = `
            <div class="ent-hit-banner">
              <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
                <span style="font-size:15px;">🚨</span>
                <strong>CRITICAL: HIT / ACCIDENT — ${s.id} (${s.name})</strong>
                <span class="ent-hit-chip">Peak: ${Number(m.peakG).toFixed(1)}g</span>
                <span class="ent-hit-chip">Knockdown: ${Math.abs(s.t.tilt).toFixed(1)}°</span>
                <span class="ent-hit-chip">Jerk: ${m.jerkDegS || 168}°/s</span>
                <span class="ent-hit-chip">Strobe: 250ms ON</span>
                <span class="ent-hit-chip">${m.ts}</span>
              </div>
              <div style="display:flex;gap:7px;align-items:center;">
                <button class="btn-outline" id="entBannerPatrol" style="background:#BA1A1A;color:#fff;border:none;font-weight:800;">🚓 Dispatch Patrol + Crane</button>
                <button class="btn-outline" id="entBannerInspect" style="background:var(--bg-surface);color:var(--text);border-color:var(--border-strong);font-weight:700;">Inspect</button>
              </div>
            </div>`;
          document.getElementById('entBannerInspect').onclick = () => window.EV.inspectSign(s.id);
          document.getElementById('entBannerPatrol').onclick = () => dispatchPatrolForSign(s.id, 'Highway Patrol + Crane Unit');
        }
      }
    }

    // Upgrade map pins: crimson shockwave ring for HIT, steady amber halo for POLE TILT
    hits.forEach(s => {
      const pin = document.querySelector(`g[data-pin="${s.id}"]`);
      if (pin && !pin.querySelector('.ent-pin-shockwave')) {
        const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        ring.setAttribute('r', '18');
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', '#EF4444');
        ring.setAttribute('stroke-width', '2.5');
        ring.setAttribute('class', 'ent-pin-shockwave');
        pin.insertBefore(ring, pin.firstChild);
      }
    });
    tilts.forEach(s => {
      const pin = document.querySelector(`g[data-pin="${s.id}"]`);
      if (pin) {
        const halo = pin.querySelector('.pin-halo');
        if (halo) { halo.setAttribute('stroke', '#F59E0B'); halo.setAttribute('fill', '#F59E0B'); }
      }
    });

    // Apply 250ms Emergency Orange Hazard Strobe on inspected HIT signboard preview
    const drawer = document.getElementById('drawerPanel');
    const selId = window.EV.getUI().selectedId;
    if (drawer && selId) {
      const sel = st.signs.find(x => x.id === selId);
      const signBox = drawer.querySelector('.twin-sign');
      if (signBox && sel && classifyPole(sel) === 'hit' && sel.mode === 'strobe') {
        signBox.classList.add('ent-strobe-250');
      }
    }
  }

  function renderStructuralPage() {
    ensureStructuralMeta();
    const st = window.EV.getState();
    const hits = st.signs.filter(s => classifyPole(s) === 'hit');
    const tilts = st.signs.filter(s => classifyPole(s) === 'tilt');
    const signOpts = st.signs.map(s => `<option value="${s.id}">${s.id} — ${s.name}</option>`).join('');
    const sampleJson = JSON.stringify({ pole: 'EV-NH275-03', event: 'HIT_ACCIDENT', totalG: 4.8, jerkDegS: 175, tiltDeg: 61.5 });
    return `
      <div class="grid-2" style="margin-bottom:14px;">
        <div class="card pad" style="border-color:rgba(239,68,68,.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="ent-badge-hit">🚨 CRITICAL: HIT / ACCIDENT (${hits.length})</span>
            <span class="mono" style="font-size:10px;color:#FCA5A5;">&gt;2.5g • Jerk &gt;120°/s • &gt;35°</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin:8px 0;">Auto-activates 250ms Emergency Orange Hazard Strobe + Highway Patrol &amp; Crane Retrieval priority.</div>
          ${hits.length === 0 ? '<div class="stat-mini" style="color:#10B981;font-weight:700;">No active vehicle impact accidents.</div>' :
            hits.map(s => {
              const m = (ent.structuralMeta || {})[s.id] || { peakG: s.t.g, jerkDegS: 168, knockdownDeg: s.t.tilt, ts: 'Live' };
              return `<div class="stat-mini" style="border-left:3px solid #EF4444;margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;"><strong class="mono">${s.id} — ${s.name}</strong><span class="ent-badge-hit">250ms STROBE</span></div>
                <div class="mono" style="font-size:11px;margin-top:4px;color:#FCA5A5;">Peak Impact: ${Number(m.peakG).toFixed(1)}g • Knockdown: ${Math.abs(s.t.tilt).toFixed(1)}° • Jerk: ${m.jerkDegS || 168}°/s</div>
                <div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:2px;">${m.ts} • Priority: Emergency Patrol + Crane</div>
                <button class="act-chip red" style="margin-top:6px;" data-sa-inspect="${s.id}">Inspect Digital Twin</button>
              </div>`;
            }).join('')}
        </div>

        <div class="card pad" style="border-color:rgba(245,158,11,.45);">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="ent-badge-tilt">📐 WARNING: POLE TILT (${tilts.length})</span>
            <span class="mono" style="font-size:10px;color:#FCD34D;">12°–35° static • &lt;2.5g</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin:8px 0;">Gradual inclination from soil settling or storm wind. Routes to scheduled anchor-bolt leveling crew (no emergency crane).</div>
          ${tilts.length === 0 ? '<div class="stat-mini" style="color:var(--text-muted);">No gradual pole tilts detected.</div>' :
            tilts.map(s => {
              const m = (ent.structuralMeta || {})[s.id] || { peakG: s.t.g, ts: 'Live' };
              return `<div class="stat-mini" style="border-left:3px solid #F59E0B;margin-bottom:8px;">
                <div style="display:flex;justify-content:space-between;"><strong class="mono">${s.id} — ${s.name}</strong><span class="ent-badge-tilt">LEVELING CREW</span></div>
                <div class="mono" style="font-size:11px;margin-top:4px;color:#FCD34D;">Inclination: ${Math.abs(s.t.tilt).toFixed(1)}° • Shock: ${Number(m.peakG).toFixed(2)}g</div>
                <div class="mono" style="font-size:10px;color:var(--text-muted);margin-top:2px;">${m.ts} • Scheduled structural realignment</div>
                <button class="act-chip orange" style="margin-top:6px;" data-sa-inspect="${s.id}">Inspect Digital Twin</button>
              </div>`;
            }).join('')}
        </div>
      </div>

      <div class="grid-2">
        <div class="card pad" style="display:flex;flex-direction:column;gap:10px;">
          <span class="section-label">Simulate Dual MPU6050 Structural Events</span>
          <select id="saTarget" class="ent-input mono">${signOpts}</select>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="saHitBtn" class="btn-danger">💥 Simulate Vehicle Hit (4.6g / 64°)</button>
            <button id="saTiltBtn" class="act-chip orange" style="padding:8px 13px;font-size:12px;">📐 Simulate Gradual Tilt (19.4° / 0.22g)</button>
          </div>
        </div>
        <div class="card pad" style="display:flex;flex-direction:column;gap:8px;">
          <span class="section-label">Live ESP32 Hardware Sync (Paste JSON Payload)</span>
          <textarea id="saEspJson" class="ent-sql-area" style="min-height:66px;">${sampleJson}</textarea>
          <button id="saEspSyncBtn" class="btn-primary" style="align-self:flex-start;">🔌 Ingest ESP32 MPU6050 Event</button>
        </div>
      </div>`;
  }

  // ===== STITCH PROJECT HOME & 5-CHAPTER APP GUIDE =====
  const GUIDE_CHAPTERS = [
    { id: 1, title: '1. Smart Pole Architecture', subtitle: 'Each EcoVanguard unit operates off-grid using dual renewable generation and reports telemetry every 2 seconds over a LoRa/LTE mesh backhaul.', hasImg: true, cards: [
      ['12× 20W Solar PV + Micro-VAWT', 'Generates 169W+ fleet output; vertical-axis wind turbine harvests traffic slipstream overnight in ghat corridors.'],
      ['ESP32-WROOM + LoRa/LTE Mesh', 'Pushes 2s heartbeat packets and receives remote config revisions (Eco %, Boost %, Rain Sensitivity).'],
      ['2S LiFePO4 + MPU6050 3-Axis IMU', '5.6–6.3 day monsoon battery reserve paired with continuous g-force impact & tilt sensing on I2C (GPIO 21/22).']
    ]},
    { id: 2, title: '2. Corridor Map & Pins', subtitle: 'Navigate all 3 monitored Karnataka highway corridors with zero-key vector cartography, scroll zoom, drag pan, and bulk storm overrides.', cards: [
      ['Pin Health Color Coding', 'Teal/Emerald = Optimal, Amber = Eco / Low Battery or Gradual Tilt, Flashing Crimson = Critical Hit / LED Fault.'],
      ['Corridor Filter Pills', 'Filter between All, NH-275 Mysuru (6 poles), SH-17 Ghat (3 poles), and NH-766 Forest Corridor (3 poles).'],
      ['Bulk Storm Overrides', 'Broadcast Force 100%, Storm Strobe, or Auto Mode across an entire fog corridor in a single click.']
    ]},
    { id: 3, title: '3. Hit vs. Tilt Triage', subtitle: 'Dual structural classification separates harmless monsoon lean from high-energy vehicle knockdown accidents.', cards: [
      ['Alert Type A — HIT / ACCIDENT', 'Triggered when peak shock > 2.5g, angular jerk > 120°/s, or knockdown > 35°. Activates 250ms Emergency Orange Strobe & Patrol + Crane banner.'],
      ['Alert Type B — POLE TILT', 'Triggered when static inclination drifts 12°–35° with low shock (< 2.5g). Routes to scheduled anchor-bolt leveling crew.'],
      ['Native ESP-IDF Firmware', '50 Hz non-blocking sampling on ESP32 Dev Boards with +/-16g range and 21 Hz digital low-pass filter.']
    ]},
    { id: 4, title: '4. Strobe & Power Overrides', subtitle: 'Inspect any pole to launch its live Digital Twin preview, energy flow graph, and editable ESP32 parameter sliders.', cards: [
      ['Adaptive Brightness', 'Eco Standby (5–50%), Vehicle/Fog Boost (60–100%), Radar Hold Timer (5–60s), and Low-Battery Failsafe (10–30%).'],
      ['One-Click Remote Modes', 'Force 100% Illumination for VIP convoys/fog, Emergency Strobe, Auto Adaptive, Soft-Reboot, or Maintenance.'],
      ['Hardware & Weather Simulator', 'Stress-test Time of Day, Monsoon Rain/Fog, Wind Slipstream, Passing Vehicles, or Pole Collisions live.']
    ]},
    { id: 5, title: '5. Patrol Dispatch Pipeline', subtitle: 'Track every incident from GPS-pinpointed fault detection through AI-verified photo proof and automatic reconnection.', cards: [
      ['One-Click Dispatch Banner', 'Clicking Dispatch Patrol + Crane immediately dismisses the top alert bar and advances the incident stage (e.g., Stage 2 → 3).'],
      ['Live Camera + Strict AI Photo Proof', 'Capture directly from rear camera/webcam. Unrelated photos are strictly rejected (2–24%); valid signboard photos auto-restore online.'],
      ['Cause-Only Alerts & Exports', 'Pushes root-cause-only alerts to Owner/Manager bell & webhooks (Slack/Discord/Telegram) plus CSV/PDF corridor reports.']
    ]}
  ];

  function renderHomePage() {
    const st = window.EV.getState();
    const healthy = st.signs.filter(s => s.status === 'healthy').length;
    const damaged = st.signs.filter(s => s.status === 'damaged').length;
    const low = st.signs.filter(s => s.status === 'low-battery').length;
    const sol = st.signs.reduce((a, s) => a + s.t.solar, 0);
    const wind = st.signs.reduce((a, s) => a + s.t.wind, 0);
    const avgAuto = (st.signs.reduce((a, s) => a + s.t.autoD, 0) / st.signs.length).toFixed(1);
    const chId = runtime.guideChapter || 1;
    const ch = GUIDE_CHAPTERS.find(c => c.id === chId) || GUIDE_CHAPTERS[0];
    const next = GUIDE_CHAPTERS.find(c => c.id === ch.id + 1);
    return `
      <!-- Clean Centered Brand Hero: Logo + Underwritten Tagline + 3-Line About + Role Portal Entry -->
      <section class="st-home-brand-hero">
        <div class="st-brand-logo-wrap">
          <img src="./assets/ecovanguard-logo.jpg?v=20261231c" alt="EcoVanguard Logo" class="st-home-logo-full" />
        </div>
        <p class="st-home-tagline">Autonomous solar &amp; micro-wind highway signage with instant accident triage</p>

        <div class="st-home-about-box">
          <div class="mono" style="font-size:10px;font-weight:700;color:var(--primary);letter-spacing:.1em;margin-bottom:5px;">ABOUT ECOVANGUARD</div>
          <p style="font-size:14px;line-height:1.6;color:var(--text-muted);max-width:700px;margin:0 auto;">
            EcoVanguard is an off-grid IoT command center monitoring hybrid solar and micro-wind LED road signboards along Karnataka's NH-275, SH-17 Ghat, and NH-766 corridors. It detects vehicle knockdowns in milliseconds using MPU6050 sensors, triggers 250ms warning strobes, and connects managers with field crews through strict AI photo-verified repairs.
          </p>
        </div>

        <div class="st-portal-choice">
          <button class="st-portal-card mgr" id="homeEnterManager">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:15px;color:var(--primary);">👑 Manager Portal</strong>
              <span class="mono" style="font-size:10px;padding:2px 8px;border-radius:9999px;background:var(--primary-soft);color:var(--primary);font-weight:700;">FULL ACCESS</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:5px;">Corridor map, remote ESP32 controls, Hit vs. Tilt triage, exports, webhooks, SQL &amp; <strong>Manager Guide Video</strong>.</div>
          </button>
          <button class="st-portal-card crew" id="homeEnterCrew">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:15px;color:#0F766E;">🛠 Crew Portal</strong>
              <span class="mono" style="font-size:10px;padding:2px 8px;border-radius:9999px;background:#CCFBF1;color:#134E4A;font-weight:700;">LIMITED ACCESS</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:5px;">Assigned jobs only, Google Maps directions, live camera capture, AI photo verification &amp; <strong>Crew Guide Video</strong>.</div>
          </button>
        </div>
      </section>

      <!-- Project Fleet Snapshot -->
      <div class="grid-4" style="margin-bottom:18px;">
        <div class="card pad"><div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">Deployed Fleet</div><div style="font-size:26px;font-weight:700;font-family:'Outfit',sans-serif;margin-top:4px;">12 Poles</div><div style="font-size:11px;color:var(--text-dim);margin-top:2px;">ESP32-WROOM · 2S LiFePO4</div></div>
        <div class="card pad"><div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">Healthy &amp; Online</div><div style="font-size:26px;font-weight:700;font-family:'Outfit',sans-serif;color:#0F766E;margin-top:4px;">${healthy} / 12</div><div style="font-size:11px;color:var(--text-dim);margin-top:2px;">${damaged} damaged · ${low} low battery</div></div>
        <div class="card pad"><div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">Hybrid Generation</div><div class="mono" style="font-size:24px;font-weight:700;color:#805600;margin-top:4px;">${(sol+wind).toFixed(1)} W</div><div style="font-size:11px;color:var(--text-dim);margin-top:2px;">${sol.toFixed(1)}W Solar · ${wind.toFixed(1)}W Wind</div></div>
        <div class="card pad"><div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">Diesel Cost Avoided</div><div style="font-size:26px;font-weight:700;font-family:'Outfit',sans-serif;color:var(--primary);margin-top:4px;">₹${Math.round(st.inr).toLocaleString('en-IN')}</div><div style="font-size:11px;color:var(--text-dim);margin-top:2px;">Across 3 highway corridors</div></div>
      </div>

      <!-- Project Details Inside Home -->
      <div class="st-ops-band">
        <div>
          <h2 style="font-size:22px;font-weight:700;letter-spacing:-.02em;">Project Overview &amp; Architecture</h2>
          <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Zero-grid highway safety engineered for Indian expressways and monsoon fog zones.</p>
        </div>
        <span style="padding:4px 12px;border-radius:9999px;background:#CCFBF1;color:#134E4A;font-size:11px;font-weight:700;">100% Off-Grid · Zero Trenching</span>
      </div>

      <div class="st-bento-grid">
        <div class="card pad">
          <strong style="font-size:15px;">Three Monitored Highway Corridors</strong>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px;">Live coverage across Bengaluru–Mysuru expressway, Madikeri Ghat fog hairpins, and Bandipur wildlife corridor.</p>
          <div class="energy-grid-3" style="margin-top:0;">
            <div class="stat-mini"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:12px;">NH-275</strong><span style="width:7px;height:7px;border-radius:99px;background:#0F766E;"></span></div><div style="font-size:10px;color:var(--text-dim);margin-top:2px;">6 poles · Mysuru</div></div>
            <div class="stat-mini"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:12px;">SH-17 Ghat</strong><span style="width:7px;height:7px;border-radius:99px;background:#B45309;"></span></div><div style="font-size:10px;color:var(--text-dim);margin-top:2px;">3 poles · Fog Zone</div></div>
            <div class="stat-mini"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:12px;">NH-766</strong><span style="width:7px;height:7px;border-radius:99px;background:#0F766E;"></span></div><div style="font-size:10px;color:var(--text-dim);margin-top:2px;">3 poles · Bandipur</div></div>
          </div>
        </div>
        <div class="card pad">
          <div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:15px;">Hit vs. Tilt IMU Triage</strong><span class="ent-badge-hit" style="animation:none;background:#FFDAD6;color:#93000A;border-color:#FCA5A5;">4.6g Peak</span></div>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px;">MPU6050 3-axis accelerometer (native ESP-IDF, GPIO 21/22, ±16g, 50 Hz) separates vehicle hits from gradual wind lean.</p>
          <div class="mono" style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);border-top:1px solid var(--border);padding-top:8px;"><span>Hit: &gt;2.5g / 35°</span><span>Tilt: 12°–35°</span><span style="color:#BA1A1A;font-weight:700;">Strobe: 250ms</span></div>
        </div>
        <div class="card pad">
          <strong style="font-size:15px;">Dual Solar &amp; Micro-Wind</strong>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px;">20W Mono-PERC Solar PV paired with a vertical-axis Micro-VAWT turbine and 2S LiFePO4 (76.8 Wh) battery pack.</p>
          <span style="display:inline-flex;padding:3px 10px;border-radius:9999px;background:#CCFBF1;color:#134E4A;font-size:11px;font-weight:700;">100% Off-Grid · ${avgAuto}d Monsoon Avg</span>
        </div>
        <div class="card pad">
          <strong style="font-size:15px;">Role-Separated Guide Videos</strong>
          <p style="font-size:12.5px;color:var(--text-muted);margin:6px 0 12px;">Each portal carries its own dedicated animated walkthrough video—never mixed together:</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn-outline" style="border-color:var(--primary);color:var(--primary);" id="homeVidLinkMgr">👑 Manager Video (in Manager Portal)</button>
            <button class="btn-outline" style="border-color:#0F766E;color:#0F766E;" id="homeVidLinkCrew">🛠 Crew Video (in Crew Portal)</button>
          </div>
        </div>
      </div>

      <!-- Complete Interactive 5-Chapter App Guide Embedded Inside Home -->
      <section id="homeAppGuide" style="margin-top:24px;">
        <div class="st-guide-hero">
          <div>
            <span class="st-eyebrow" style="color:var(--primary);"><span style="width:7px;height:7px;border-radius:99px;background:#0037B0;"></span>APP GUIDE · 5 CHAPTERS</span>
            <h2 style="font-size:26px;font-weight:700;letter-spacing:-.02em;margin-top:8px;">EcoVanguard Operator Handbook</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:3px;">Hardware architecture, corridor map controls, Hit vs. Tilt thresholds, strobe overrides, and patrol dispatch.</p>
          </div>
          <span class="mono" style="padding:5px 12px;border-radius:9999px;background:var(--bg-surface);border:1px solid var(--border);font-size:11px;font-weight:600;">2.0s Mesh · 3.5g IMU</span>
        </div>
        <div class="st-guide-shell">
          <div class="card pad" style="display:flex;flex-direction:column;gap:4px;">
            <div class="section-label" style="margin-bottom:6px;padding-left:6px;">Guide Chapters</div>
            ${GUIDE_CHAPTERS.map(c => `<button class="st-chapter-btn ${c.id===ch.id?'active':''}" data-ch="${c.id}"><span>${c.title}</span><span>›</span></button>`).join('')}
          </div>
          <div class="card pad" style="padding:22px;">
            <h3 style="font-size:21px;font-weight:700;letter-spacing:-.02em;">${ch.title}</h3>
            <p style="font-size:13px;color:var(--text-muted);margin-top:4px;">${ch.subtitle}</p>
            <div style="display:grid;grid-template-columns:${ch.hasImg?'minmax(0,1fr) minmax(0,1fr)':'1fr'};gap:16px;margin-top:16px;align-items:center;">
              ${ch.hasImg ? `<img src="./assets/guide-pole.jpg" alt="Smart Pole Hardware" style="width:100%;border-radius:10px;border:1px solid var(--border);display:block;"/>` : ''}
              <div style="display:flex;flex-direction:column;gap:10px;">
                ${ch.cards.map(([t,d])=>`<div class="stat-mini" style="padding:12px;"><strong style="font-size:13px;">${t}</strong><div style="font-size:12px;color:var(--text-muted);margin-top:3px;line-height:1.45;">${d}</div></div>`).join('')}
              </div>
            </div>
            ${ch.id === 1 ? `
            <div class="st-packet-flow">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="mono" style="font-size:10.5px;font-weight:700;color:var(--text-dim);letter-spacing:.06em;">LIVE PACKET FLOW</span>
                <span class="mono" style="font-size:11px;font-weight:700;color:#0F766E;">2.0s Heartbeat</span>
              </div>
              <div class="st-packet-row">
                <div class="st-packet-node">ESP32 Pole</div>
                <div class="st-packet-line"></div>
                <div class="st-packet-node" style="border-color:var(--primary);color:var(--primary);">LoRa / LTE</div>
                <div class="st-packet-line teal"></div>
                <div class="st-packet-node cobalt">Console</div>
              </div>
            </div>` : ''}
            <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);margin-top:16px;padding-top:12px;flex-wrap:wrap;gap:10px;">
              <span style="font-size:12px;color:var(--text-muted);">${next ? `Next: ${next.title}` : 'End of handbook.'}</span>
              ${next ? `<button class="st-btn-royal" data-ch="${next.id}">Next: ${next.title.replace(/^\d+\.\s*/, '')} →</button>` : `<button class="st-btn-royal" id="guideDoneMgr">Open Manager Portal →</button>`}
            </div>
          </div>
        </div>
      </section>

      <footer style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:20px;padding:14px 4px;border-top:1px solid var(--border);font-size:11.5px;color:var(--text-dim);">
        <span style="display:inline-flex;align-items:center;gap:8px;"><img src="./assets/ecovanguard-icon.png?v=20261231c" alt="EcoVanguard" style="width:20px;height:20px;object-fit:contain;border-radius:4px;background:#fff;padding:1px;border:1px solid var(--border);"/>EcoVanguard Command Center · NH-275, SH-17 Ghat &amp; NH-766 Fleet Operations</span>
        <span class="mono">ESP32-WROOM · MPU6050 · LoRa/LTE Mesh · 2S LiFePO4</span>
      </footer>`;
  }

  // ===== ANIMATED ROLE WALKTHROUGH VIDEO PLAYERS (MANAGER & CREW) =====
  let homeVidRaf = null;
  const homeVidState = {
    mgr: { t: 0, playing: true },
    crew: { t: 0, playing: true }
  };
  const VID_DURATION = 20; // 4 scenes × 5s each

  function drawRoundedRect(ctx, x, y, w, h, r, fill, stroke, lw = 1.5) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function drawManagerFrame(ctx, W, H, tSec) {
    const sc = ((Math.floor(tSec / 5) % 4) + 4) % 4;
    const p = ((tSec % 5) + 5) % 5 / 5;
    // Crisp dark-royal studio backdrop
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0B1736'); g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Top bar
    drawRoundedRect(ctx, 20, 18, W - 40, 36, 10, 'rgba(255,255,255,0.06)', 'rgba(148,163,184,0.2)');
    ctx.fillStyle = '#60A5FA'; ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('👑 MANAGER COMMAND CENTER  •  SCENE ' + (sc + 1) + ' OF 4', 36, 40);
    ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillText(`00:${String(Math.floor(tSec)).padStart(2,'0')} / 00:20`, W - 118, 40);

    const titles = [
      ['1. Monitor All 3 Highway Corridors', 'Track 12 off-grid poles live (2s updates) on NH-275, SH-17 Ghat & NH-766'],
      ['2. Separate Vehicle Hits vs. Pole Tilts', 'CRITICAL HIT (>2.5g / >35°) triggers 250ms strobe; Tilt (12°–35°) flags leveling'],
      ['3. Dispatch Patrol + Crane in One Click', 'Red banner dismisses instantly & ticket advances Stage 2 → Stage 3'],
      ['4. Push ESP32 Config, Webhooks & Exports', 'Remote brightness sliders, Slack/Telegram rules, SQL DB & CSV/PDF reports']
    ];
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 20px Inter, sans-serif';
    ctx.fillText(titles[sc][0], 28, 92);
    ctx.fillStyle = '#CBD5E1'; ctx.font = '12.5px Inter, sans-serif';
    ctx.fillText(titles[sc][1], 28, 114);

    if (sc === 0) {
      drawRoundedRect(ctx, 28, 134, W - 56, 186, 14, 'rgba(15,23,42,0.9)', '#1E3A8A', 1.8);
      // Animated highway corridor lines
      ctx.strokeStyle = '#3B82F6'; ctx.lineWidth = 4; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -tSec * 28;
      ctx.beginPath(); ctx.moveTo(80, 270); ctx.bezierCurveTo(220, 250, 390, 210, 560, 165); ctx.stroke();
      ctx.setLineDash([]);
      const pins = [[140,256,'#10B981','SH17-12'],[250,238,'#EF4444','EV-NH275-06'],[360,214,'#F59E0B','NH275-04'],[475,186,'#10B981','NH275-01']];
      pins.forEach(([x,y,col,lbl],i) => {
        if (col === '#EF4444') {
          ctx.beginPath(); ctx.arc(x, y, 10 + ((p * 28) % 24), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(239,68,68,${1 - ((p * 28) % 24)/24})`; ctx.lineWidth = 2.5; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = '#F8FAFC'; ctx.font = 'bold 10px monospace'; ctx.fillText(lbl, x - 26, y + 24);
      });
    } else if (sc === 1) {
      drawRoundedRect(ctx, 28, 138, 282, 174, 14, 'rgba(127,29,29,0.55)', '#EF4444', 2);
      ctx.fillStyle = '#FCA5A5'; ctx.font = 'bold 13px monospace'; ctx.fillText('CRITICAL: HIT / ACCIDENT', 46, 168);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px monospace'; ctx.fillText('4.6g  |  64°', 46, 212);
      const on = Math.floor(tSec * 4) % 2 === 0;
      drawRoundedRect(ctx, 46, 236, 190, 32, 8, on ? '#F97316' : 'rgba(249,115,22,0.2)', '#F97316');
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11.5px monospace'; ctx.fillText('250ms ORANGE STROBE ON', 59, 256);

      drawRoundedRect(ctx, 330, 138, 282, 174, 14, 'rgba(120,53,15,0.45)', '#F59E0B', 2);
      ctx.fillStyle = '#FCD34D'; ctx.font = 'bold 13px monospace'; ctx.fillText('WARNING: POLE TILT', 348, 168);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 28px monospace'; ctx.fillText('0.2g  |  19.4°', 348, 212);
      drawRoundedRect(ctx, 348, 236, 210, 32, 8, 'rgba(245,158,11,0.2)', '#F59E0B');
      ctx.fillStyle = '#FDE68A'; ctx.font = 'bold 11px monospace'; ctx.fillText('SCHEDULE LEVELING CREW', 362, 256);
    } else if (sc === 2) {
      const dismissed = p > 0.45;
      if (!dismissed) {
        drawRoundedRect(ctx, 28, 140, W - 56, 54, 12, '#FEE2E2', '#DC2626', 2);
        ctx.fillStyle = '#991B1B'; ctx.font = 'bold 13px Inter, sans-serif'; ctx.fillText('🚨 CRITICAL HIT — EV-NH275-06', 44, 172);
        drawRoundedRect(ctx, W - 210, 152, 168, 30, 8, '#BA1A1A', null);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Inter, sans-serif'; ctx.fillText('🚓 Dispatch Patrol + Crane', W - 196, 171);
      } else {
        drawRoundedRect(ctx, 28, 140, W - 56, 54, 12, 'rgba(16,185,129,0.2)', '#10B981', 1.8);
        ctx.fillStyle = '#6EE7B7'; ctx.font = 'bold 13px Inter, sans-serif'; ctx.fillText('✓ Banner dismissed automatically — Patrol + Crane en route!', 44, 172);
      }
      const stages = ['1. Alert', '2. Dispatched', '3. On-Site', '4. Repair', '5. Verified'];
      stages.forEach((lbl, i) => {
        const active = dismissed ? i <= 2 : i <= 1;
        drawRoundedRect(ctx, 28 + i * 119, 230, 109, 64, 10, active ? '#0037B0' : 'rgba(255,255,255,0.06)', active ? '#60A5FA' : '#334155');
        ctx.fillStyle = active ? '#fff' : '#94A3B8'; ctx.font = 'bold 11px Inter, sans-serif';
        ctx.fillText(lbl, 42 + i * 119, 267);
      });
    } else {
      const cards = [['ESP32 Config','Eco 20% • Boost 100%','#60A5FA'],['Webhooks','Slack • Discord • Telegram','#34D399'],['CSV / PDF','Corridor Energy Reports','#FBBF24'],['SQL DB','Live Fleet Query Engine','#A78BFA']];
      cards.forEach(([t,s,col],i) => {
        const x = 28 + (i % 2) * 298, y = 140 + Math.floor(i / 2) * 92;
        const slide = Math.min(1, p * 3 - i * 0.15);
        ctx.globalAlpha = Math.max(0.25, Math.min(1, slide));
        drawRoundedRect(ctx, x, y, 284, 78, 12, 'rgba(255,255,255,0.06)', col, 1.8);
        ctx.fillStyle = col; ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillText(t, x + 18, y + 32);
        ctx.fillStyle = '#CBD5E1'; ctx.font = '12px monospace'; ctx.fillText(s, x + 18, y + 54);
        ctx.globalAlpha = 1;
      });
    }
    // Footer caption pill
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, H - 10, W * (tSec / VID_DURATION), 10);
    ctx.fillStyle = '#3B82F6'; ctx.fillRect(0, H - 10, W * (tSec / VID_DURATION), 10);
  }

  function drawCrewFrame(ctx, W, H, tSec) {
    const sc = ((Math.floor(tSec / 5) % 4) + 4) % 4;
    const p = ((tSec % 5) + 5) % 5 / 5;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#062C2B'); g.addColorStop(1, '#0F172A');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawRoundedRect(ctx, 20, 18, W - 40, 36, 10, 'rgba(255,255,255,0.06)', 'rgba(94,234,212,0.28)');
    ctx.fillStyle = '#5EEAD4'; ctx.font = 'bold 12px Inter, sans-serif';
    ctx.fillText('🛠 CREW / MAINTENANCE PORTAL  •  SCENE ' + (sc + 1) + ' OF 4', 36, 40);
    ctx.fillStyle = '#94A3B8'; ctx.font = 'bold 11px JetBrains Mono, monospace';
    ctx.fillText(`00:${String(Math.floor(tSec)).padStart(2,'0')} / 00:20`, W - 118, 40);

    const titles = [
      ['1. View Assigned Jobs & Schedules', 'Switch to Crew Portal and pick your unit (e.g. Suresh Kadam – Mysuru Unit)'],
      ['2. Navigate via Google Maps Directions', 'One tap opens exact GPS route or triggers Request Maintenance Help'],
      ['3. Capture Live Repaired Signboard Photo', 'Use rear phone camera or laptop webcam inside the orange framing reticle'],
      ['4. Strict AI Verification & Auto-Restore', 'Rejects unrelated photos (~2%), passes real signs & alerts Manager/Owner']
    ];
    ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 20px Inter, sans-serif'; ctx.fillText(titles[sc][0], 28, 92);
    ctx.fillStyle = '#CBD5E1'; ctx.font = '12.5px Inter, sans-serif'; ctx.fillText(titles[sc][1], 28, 114);

    if (sc === 0) {
      drawRoundedRect(ctx, 28, 138, W - 56, 78, 12, 'rgba(255,255,255,0.07)', '#14B8A6', 2);
      ctx.fillStyle = '#F97316'; ctx.font = 'bold 13px monospace'; ctx.fillText('EV-NH275-06  •  HIT / ACCIDENT', 48, 168);
      ctx.fillStyle = '#E2E8F0'; ctx.font = '12px Inter, sans-serif'; ctx.fillText('Assigned: Suresh Kadam – Mysuru Unit  •  Stage 3/5 (On-Site)', 48, 194);
      drawRoundedRect(ctx, 28, 232, W - 56, 74, 12, 'rgba(255,255,255,0.05)', '#334155', 1.5);
      ctx.fillStyle = '#FBBF24'; ctx.font = 'bold 13px monospace'; ctx.fillText('MNT-01  •  PREVENTIVE MAINTENANCE', 48, 260);
      ctx.fillStyle = '#CBD5E1'; ctx.font = '12px Inter, sans-serif'; ctx.fillText('Clean solar panel & inspect Micro-VAWT bearing • Due 2026-12-25', 48, 285);
    } else if (sc === 1) {
      drawRoundedRect(ctx, 28, 138, W - 56, 174, 14, 'rgba(15,23,42,0.88)', '#14B8A6', 1.8);
      ctx.strokeStyle = '#14B8A6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(70, 282); ctx.quadraticCurveTo(280, 240, 490, 172); ctx.stroke();
      const px = 70 + (490 - 70) * p, py = 282 + (172 - 282) * p - Math.sin(p * Math.PI) * 14;
      ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fillStyle = '#2DD4BF'; ctx.fill();
      ctx.beginPath(); ctx.arc(490, 172, 11, 0, Math.PI * 2); ctx.fillStyle = '#EF4444'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11.5px monospace'; ctx.fillText('DESTINATION: 12.4212°N, 76.6934°E', 310, 294);
    } else if (sc === 2) {
      drawRoundedRect(ctx, 130, 134, 380, 186, 14, '#020617', '#14B8A6', 2);
      ctx.strokeStyle = '#F97316'; ctx.setLineDash([8, 6]); ctx.lineWidth = 2.5;
      ctx.strokeRect(210, 156, 220, 140); ctx.setLineDash([]);
      // Upright triangle sign icon inside reticle
      ctx.beginPath(); ctx.moveTo(320, 178); ctx.lineTo(366, 252); ctx.lineTo(274, 252); ctx.closePath();
      ctx.strokeStyle = '#F97316'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#FDBA74'; ctx.font = 'bold 10.5px monospace'; ctx.fillText('FRAME UPRIGHT SIGNBOARD', 246, 282);
      if (p > 0.65 && p < 0.8) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(130, 134, 380, 186);
      }
    } else {
      drawRoundedRect(ctx, 28, 138, 282, 172, 14, 'rgba(127,29,29,0.45)', '#EF4444', 2);
      ctx.fillStyle = '#FCA5A5'; ctx.font = 'bold 13px monospace'; ctx.fillText('✗ UNRELATED PHOTO', 46, 170);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 30px monospace'; ctx.fillText('2% MATCH', 46, 218);
      ctx.fillStyle = '#FECACA'; ctx.font = '11.5px Inter, sans-serif'; ctx.fillText('Rejected • Ticket stays open', 46, 256);

      drawRoundedRect(ctx, 330, 138, 282, 172, 14, 'rgba(6,78,59,0.65)', '#10B981', 2);
      ctx.fillStyle = '#6EE7B7'; ctx.font = 'bold 13px monospace'; ctx.fillText('✓ REAL SIGNBOARD PASS', 348, 170);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 30px monospace'; ctx.fillText('91% MATCH', 348, 218);
      ctx.fillStyle = '#D1FAE5'; ctx.font = '11.5px Inter, sans-serif'; ctx.fillText('Auto-reconnected • Manager alerted', 348, 256);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, H - 10, W, 10);
    ctx.fillStyle = '#14B8A6'; ctx.fillRect(0, H - 10, W * (tSec / VID_DURATION), 10);
  }

  function exportCanvasVideo(canvasId, filename) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      window.EV.toast('Video Export Unavailable', 'Browser MediaRecorder is required.', 'warning');
      return;
    }
    const stream = canvas.captureStream(24);
    const chunks = [];
    let rec;
    try { rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' }); } catch { rec = new MediaRecorder(stream); }
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      window.EV.toast('Video Downloaded', filename, 'success');
    };
    window.EV.toast('Recording Walkthrough', 'Capturing 5-second WebM clip…', 'info');
    rec.start();
    setTimeout(() => rec.stop(), 5000);
  }

  function startSingleVideoLoop(roleKey, canvasId, barId, chipAttr, drawFn) {
    if (homeVidRaf) { cancelAnimationFrame(homeVidRaf); homeVidRaf = null; }
    let last = performance.now();
    const tick = (now) => {
      const c = document.getElementById(canvasId);
      if (!c) return;
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      if (homeVidState[roleKey].playing) homeVidState[roleKey].t = (homeVidState[roleKey].t + dt) % VID_DURATION;
      drawFn(c.getContext('2d'), c.width, c.height, homeVidState[roleKey].t);
      const bar = document.getElementById(barId);
      if (bar) bar.style.width = `${(homeVidState[roleKey].t / VID_DURATION) * 100}%`;
      const sc = Math.floor(homeVidState[roleKey].t / 5) % 4;
      document.querySelectorAll(`[data-${chipAttr}]`).forEach(b => {
        const key = chipAttr.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        b.classList.toggle('active', Number(b.dataset[key]) === sc);
      });
      homeVidRaf = requestAnimationFrame(tick);
    };
    homeVidRaf = requestAnimationFrame(tick);
  }

  function bindManagerVideoControls() {
    const mp = document.getElementById('vidMgrPlay');
    if (mp) mp.onclick = () => { homeVidState.mgr.playing = !homeVidState.mgr.playing; mp.textContent = homeVidState.mgr.playing ? '⏸ Pause' : '▶ Play'; };
    document.querySelectorAll('[data-mgr-sc]').forEach(b => b.onclick = () => { homeVidState.mgr.t = Number(b.dataset.mgrSc) * 5 + 0.05; });
    const md = document.getElementById('vidMgrDl');
    if (md) md.onclick = () => exportCanvasVideo('vidMgrCanvas', 'ecovanguard-manager-walkthrough.webm');
    startSingleVideoLoop('mgr', 'vidMgrCanvas', 'vidMgrBar', 'mgr-sc', drawManagerFrame);
  }

  function bindCrewVideoControls() {
    const cp = document.getElementById('vidCrewPlay');
    if (cp) cp.onclick = () => { homeVidState.crew.playing = !homeVidState.crew.playing; cp.textContent = homeVidState.crew.playing ? '⏸ Pause' : '▶ Play'; };
    document.querySelectorAll('[data-crew-sc]').forEach(b => b.onclick = () => { homeVidState.crew.t = Number(b.dataset.crewSc) * 5 + 0.05; });
    const cd = document.getElementById('vidCrewDl');
    if (cd) cd.onclick = () => exportCanvasVideo('vidCrewCanvas', 'ecovanguard-crew-walkthrough.webm');
    startSingleVideoLoop('crew', 'vidCrewCanvas', 'vidCrewBar', 'crew-sc', drawCrewFrame);
  }

  function ensureManagerVideoInOverview() {
    const tab = window.EV.getUI ? window.EV.getUI().tab : '';
    const ws = document.getElementById('workspace');
    if (!ws) return;
    if (tab === 'overview' && ent.role === 'manager') {
      if (!document.getElementById('mgrGuideVideoCard')) {
        const div = document.createElement('div');
        div.innerHTML = renderManagerGuideVideoCard();
        ws.appendChild(div.firstElementChild);
        bindManagerVideoControls();
      }
    }
  }

  function renderGuidePage() {
    const chId = runtime.guideChapter || 1;
    const ch = GUIDE_CHAPTERS.find(c => c.id === chId) || GUIDE_CHAPTERS[0];
    const next = GUIDE_CHAPTERS.find(c => c.id === ch.id + 1);
    const activeFaults = window.EV.getState().incidents.filter(i => i.stage < 5).length;
    return `
      <nav class="st-home-topnav" aria-label="EcoVanguard sections">
        <div class="st-home-navlinks">
          <button class="st-home-navlink" data-go-tab="home">Home</button>
          <button class="st-home-navlink active" data-go-tab="guide">App Guide</button>
          <button class="st-home-navlink" data-go-tab="signboards">Live Fleet</button>
          <button class="st-home-navlink" data-go-tab="triage">Fault Triage <span class="st-nav-dot-err mono">${activeFaults}</span></button>
          <button class="st-home-navlink" data-go-tab="analytics">Energy &amp; Weather</button>
        </div>
        <button class="st-btn-royal" data-go-tab="overview">Open Command Center →</button>
      </nav>

      <section class="st-guide-hero">
        <div>
          <span class="st-eyebrow" style="color:var(--primary);"><span style="width:7px;height:7px;border-radius:99px;background:#0037B0;"></span>OPERATOR HANDBOOK · V2.4</span>
          <h1 style="font-size:32px;font-weight:700;letter-spacing:-.025em;margin-top:10px;">EcoVanguard App Guide</h1>
          <p style="font-size:13.5px;color:var(--text-muted);margin-top:4px;max-width:560px;">Step-by-step reference for highway operations teams: smart pole hardware, corridor map controls, IMU hit/tilt thresholds, and patrol dispatch.</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <span style="padding:5px 12px;border-radius:9999px;background:#CCFBF1;color:#134E4A;font-size:11px;font-weight:700;">5 Modules · 6 Min Read</span>
          <span class="mono" style="padding:5px 12px;border-radius:9999px;background:var(--bg-surface);border:1px solid var(--border);color:var(--text);font-size:11px;font-weight:600;">2.0s Mesh · 3.5g IMU</span>
          <button class="st-btn-royal" style="padding:6px 12px;font-size:11.5px;" id="guideWatchVidBtn">▶ Watch Animated Videos</button>
        </div>
      </section>

      <div class="st-guide-shell">
        <div class="card pad" style="display:flex;flex-direction:column;gap:4px;">
          <div class="section-label" style="margin-bottom:6px;padding-left:6px;">Guide Chapters</div>
          ${GUIDE_CHAPTERS.map(c => `<button class="st-chapter-btn ${c.id===ch.id?'active':''}" data-ch="${c.id}"><span>${c.title}</span><span>›</span></button>`).join('')}
          <div style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px;padding-left:6px;">
            <div class="section-label" style="font-size:9.5px;">Shift Quick-Start</div>
            <p style="font-size:11.5px;color:var(--text-muted);margin-top:4px;line-height:1.45;">Always check the Critical Incident Banner first, then verify battery reserves on SH-17 Ghat poles before dusk.</p>
          </div>
        </div>
        <div class="card pad" style="padding:24px;">
          <h2 style="font-size:24px;font-weight:700;letter-spacing:-.02em;">${ch.title}</h2>
          <p style="font-size:13.5px;color:var(--text-muted);margin-top:4px;">${ch.subtitle}</p>
          <div style="display:grid;grid-template-columns:${ch.hasImg?'minmax(0,1fr) minmax(0,1fr)':'1fr'};gap:16px;margin-top:18px;align-items:center;">
            ${ch.hasImg ? `<img src="./assets/guide-pole.jpg" alt="Smart Pole Hardware" style="width:100%;border-radius:10px;border:1px solid var(--border);display:block;"/>` : ''}
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${ch.cards.map(([t,d])=>`<div class="stat-mini" style="padding:13px;"><strong style="font-size:13px;">${t}</strong><div style="font-size:12px;color:var(--text-muted);margin-top:4px;line-height:1.45;">${d}</div></div>`).join('')}
            </div>
          </div>
          ${ch.id === 1 ? `
          <div class="st-packet-flow">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="mono" style="font-size:10.5px;font-weight:700;color:var(--text-dim);letter-spacing:.06em;">LIVE PACKET FLOW</span>
              <span class="mono" style="font-size:11px;font-weight:700;color:#0F766E;">2.0s Heartbeat</span>
            </div>
            <div class="st-packet-row">
              <div class="st-packet-node">ESP32 Pole</div>
              <div class="st-packet-line"></div>
              <div class="st-packet-node" style="border-color:var(--primary);color:var(--primary);">LoRa / LTE</div>
              <div class="st-packet-line teal"></div>
              <div class="st-packet-node cobalt">Console</div>
            </div>
          </div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--border);margin-top:20px;padding-top:14px;flex-wrap:wrap;gap:10px;">
            <span style="font-size:12px;color:var(--text-muted);">${next ? `Next: ${next.title}` : 'End of handbook — launch the live console.'}</span>
            ${next ? `<button class="st-btn-royal" data-ch="${next.id}">Next: ${next.title.replace(/^\d+\.\s*/, '')} →</button>` : `<button class="st-btn-royal" data-go-tab="overview">Open Command Center →</button>`}
          </div>
        </div>
      </div>`;
  }

  function dispatchPatrolForSign(signId, unitName) {
    if (!ent.dispatchedHits) ent.dispatchedHits = {};
    const unit = unitName || 'Highway Patrol + Crane Unit';
    ent.dispatchedHits[signId] = {
      ts: new Date().toLocaleTimeString('en-IN', { hour12: false }),
      unit
    };
    const stNow = window.EV.getState();
    const inc = stNow.incidents.find(i => i.signId === signId && i.stage < 5);
    let stageMsg = 'Crew dispatched';
    if (inc) {
      const nextStage = Math.min(4, inc.stage + 1);
      inc.stage = nextStage;
      inc.tech = unit;
      const stName = (window.EV.STAGES && window.EV.STAGES[nextStage - 1]) ? window.EV.STAGES[nextStage - 1].short : `Stage ${nextStage}`;
      const timeStr = new Date().toLocaleTimeString('en-IN', { hour12: false });
      inc.history.push(`${timeStr} — ${unit} dispatched → Stage ${nextStage}: ${stName}`);
      stageMsg = `Ticket ${inc.id} advanced to Stage ${nextStage}/5 (${stName})`;
      window.EV.addLog(signId, `${unit} dispatched → Stage ${nextStage}/5 (${stName})`, 'ACK');
    }
    pushCauseAlert(signId, `Patrol + Crane Dispatched — ${stageMsg}`, 'warning', 'tilt');
    window.EV.saveState();
    saveEnt();
    window.EV.toast(`Patrol + Crane Dispatched (${signId})`, stageMsg, 'success');
    window.EV.render();
  }

  // ===== REGISTER EXTENSION WITH BASE APP =====
  const ext = {
    getRole: () => ent.role,
    dispatchPatrol: dispatchPatrolForSign,
    navItems: [
      { id: 'home', label: 'Project Home', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' },
      { id: 'guide', label: 'App Guide', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' },
      { id: 'videos', label: 'Guide Videos', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>' },
      { id: 'structural', label: 'Hit vs. Tilt Alerts', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' },
      { id: 'crew', label: 'Crew & AI Proof', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' },
      { id: '3d', label: '3D Twin & Video', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>' },
      { id: 'gmaps', label: 'Google Maps', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>' },
      { id: 'export', label: 'Export CSV / PDF', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>' },
      { id: 'webhooks', label: 'Alerts & Webhooks', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>' },
      { id: 'sql', label: 'SQL Database', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>' }
    ],
    hasTab: tab => ['home', 'guide', 'videos', 'structural', 'crew', '3d', 'gmaps', 'export', 'webhooks', 'sql'].includes(tab),
    renderTab: tab => {
      if (tab === 'home' || tab === 'videos') return renderHomePage();
      if (tab === 'guide') return renderGuidePage();
      if (tab === 'structural') return renderStructuralPage();
      if (tab === 'crew') return renderCrewPortal();
      if (tab === '3d') return render3DStudioPage();
      if (tab === 'gmaps') return renderGoogleMapsPage();
      if (tab === 'export') return renderExportPage();
      if (tab === 'webhooks') return renderWebhooksPage();
      if (tab === 'sql') return renderSqlPage();
      return '';
    },
    bindTab: (tab, ws) => {
      if (tab === 'home' || tab === 'videos') {
        const goMgr = () => { ent.role = 'manager'; saveEnt(); updateHeaderWidgets(); window.EV.setTab('overview'); };
        const goCrew = () => { ent.role = 'crew'; saveEnt(); updateHeaderWidgets(); window.EV.setTab('crew'); };
        const b1 = document.getElementById('homeEnterManager'); if (b1) b1.onclick = goMgr;
        const b2 = document.getElementById('homeEnterCrew'); if (b2) b2.onclick = goCrew;
        const v1 = document.getElementById('homeVidLinkMgr'); if (v1) v1.onclick = goMgr;
        const v2 = document.getElementById('homeVidLinkCrew'); if (v2) v2.onclick = goCrew;
        const gdm = document.getElementById('guideDoneMgr'); if (gdm) gdm.onclick = goMgr;
        ws.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => {
          runtime.guideChapter = Number(b.dataset.ch);
          window.EV.render();
          setTimeout(() => document.getElementById('homeAppGuide')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
        });
      }
      if (tab === 'guide') {
        ws.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { runtime.guideChapter = Number(b.dataset.ch); window.EV.render(); });
        ws.querySelectorAll('[data-go-tab]').forEach(b => b.onclick = () => window.EV.setTab(b.dataset.goTab));
        const gv = document.getElementById('guideWatchVidBtn'); if (gv) gv.onclick = () => window.EV.setTab('videos');
      }
      if (tab === 'structural') {
        ws.querySelectorAll('[data-sa-inspect]').forEach(b => b.onclick = () => window.EV.inspectSign(b.dataset.saInspect));
        document.getElementById('saHitBtn').onclick = () => triggerVehicleHit(document.getElementById('saTarget').value, 4.6, 168, 64.0);
        document.getElementById('saTiltBtn').onclick = () => triggerGradualTilt(document.getElementById('saTarget').value, 19.4, 0.22);
        document.getElementById('saEspSyncBtn').onclick = () => {
          try {
            const p = JSON.parse(document.getElementById('saEspJson').value);
            if (p.event === 'HIT_ACCIDENT' || Number(p.totalG) > 2.5) {
              triggerVehicleHit(p.pole, Number(p.totalG) || 4.6, Number(p.jerkDegS) || 175, Number(p.tiltDeg) || 61.5);
            } else if (p.event === 'SUSTAINED_TILT' || (Number(p.tiltDeg) >= 12 && Number(p.tiltDeg) <= 35)) {
              triggerGradualTilt(p.pole, Number(p.tiltDeg) || 19.0, Number(p.totalG) || 0.2);
            } else if (p.event === 'TILT_CLEARED') {
              const inc = window.EV.getState().incidents.find(i => i.signId === p.pole && i.stage < 5);
              if (ent.structuralMeta) delete ent.structuralMeta[p.pole];
              window.EV.restoreSign(p.pole, inc?.id || '', 'ESP32 hardware confirmed upright (TILT_CLEARED)');
            }
          } catch {
            window.EV.toast('Invalid JSON', 'Check ESP32 payload syntax.', 'error');
          }
        };
      }
      if (tab === 'crew') {
        if (ent.role === 'crew') bindCrewVideoControls();
        const sw = document.getElementById('entSwitchRoleBtn');
        if (sw) sw.onclick = () => {
          ent.role = ent.role === 'manager' ? 'crew' : 'manager';
          saveEnt();
          updateHeaderWidgets();
          window.EV.setTab(ent.role === 'crew' ? 'crew' : 'overview');
        };
        const cu = document.getElementById('entCrewUnit');
        if (cu) cu.onchange = () => { ent.crewUnit = cu.value; saveEnt(); window.EV.render(); };
        const helpBtn = document.getElementById('entReqHelpBtn');
        if (helpBtn) helpBtn.onclick = () => {
          pushCauseAlert('FIELD-CREW', `Maintenance help requested by ${ent.crewUnit}`, 'warning', 'strobe');
          window.EV.toast('Help Request Sent', 'Immediate alert dispatched to Manager & Owner.', 'warning');
        };
        ws.querySelectorAll('[data-send-help]').forEach(b => b.onclick = () => {
          pushCauseAlert(b.dataset.sendHelp, `Emergency maintenance backup dispatched by Manager`, 'warning', 'strobe');
          window.EV.toast('Backup Dispatched', `Backup team notified for ${b.dataset.sendHelp}.`, 'success');
        });
        ws.querySelectorAll('[data-pick-verify]').forEach(b => b.onclick = () => {
          const [incId, signId] = b.dataset.pickVerify.split('|');
          runtime.pendingVerifyIncId = incId; runtime.pendingVerifySignId = signId;
          window.EV.render();
        });
        const vt = document.getElementById('entVerifyTarget');
        if (vt) vt.onchange = () => {
          const [incId, signId] = vt.value.split('|');
          runtime.pendingVerifyIncId = incId; runtime.pendingVerifySignId = signId;
        };
        const oc = document.getElementById('entOpenCamBtn');
        if (oc) oc.onclick = openCameraModal;
        const cp = document.getElementById('entClearPhotoBtn');
        if (cp) cp.onclick = () => { runtime.uploadedPhotoUrl = ''; runtime.lastVerifyReport = null; window.EV.render(); };
        const pi = document.getElementById('entPhotoInput');
        if (pi) pi.onchange = () => {
          const file = pi.files?.[0];
          if (!file) return;
          runtime.uploadedPhotoMime = file.type || 'image/jpeg';
          runtime.lastVerifyReport = null;
          const reader = new FileReader();
          reader.onload = () => { runtime.uploadedPhotoUrl = reader.result; window.EV.render(); };
          reader.readAsDataURL(file);
        };
        const sp = document.getElementById('entSamplePhotoBtn');
        if (sp) sp.onclick = () => {
          const vtEl = document.getElementById('entVerifyTarget');
          const [, sId] = (vtEl?.value || 'INC-2026-084|EV-NH275-06').split('|');
          runtime.uploadedPhotoUrl = SAMPLE_PHOTO_SVG(sId || 'EV-NH275-06', 'VERIFIED');
          runtime.lastVerifyReport = null;
          window.EV.render();
        };
        const rv = document.getElementById('entRunAiVerify');
        if (rv) rv.onclick = () => {
          const vtEl = document.getElementById('entVerifyTarget');
          if (!vtEl?.value) return;
          const [incId, signId] = vtEl.value.split('|');
          runAiPhotoVerification(incId, signId);
        };
        const ma = document.getElementById('mntAddBtn');
        if (ma) ma.onclick = () => {
          const title = document.getElementById('mntTitle').value.trim();
          if (!title) { window.EV.toast('Enter Task Title', 'Describe the preventive maintenance job.', 'warning'); return; }
          ent.schedules.unshift({
            id: 'MNT-' + Math.floor(10 + Math.random() * 89),
            signId: document.getElementById('mntSign').value,
            title,
            tech: document.getElementById('mntTech').value,
            due: document.getElementById('mntDue').value,
            cadence: document.getElementById('mntCad').value,
            status: 'scheduled'
          });
          saveEnt();
          window.EV.toast('Maintenance Scheduled', `Assigned ${document.getElementById('mntTech').value}`, 'success');
          window.EV.render();
        };
        ws.querySelectorAll('[data-mnt-done]').forEach(b => b.onclick = () => {
          const m = ent.schedules.find(x => x.id === b.dataset.mntDone);
          if (m) { m.status = 'completed'; saveEnt(); window.EV.toast('Maintenance Complete', `${m.signId}: ${m.title}`, 'success'); window.EV.render(); }
        });
      }
      if (tab === 'export') {
        document.getElementById('expCorridor').onchange = e => { ent.exportCorridor = e.target.value; saveEnt(); window.EV.render(); };
        document.getElementById('expEnergy').onchange = e => { ent.exportSections.energy = e.target.checked; saveEnt(); };
        document.getElementById('expBatt').onchange = e => { ent.exportSections.battery = e.target.checked; saveEnt(); };
        document.getElementById('expRep').onchange = e => { ent.exportSections.repairs = e.target.checked; saveEnt(); };
        document.getElementById('btnExportCsv').onclick = () => {
          const csv = buildCsvText(ent.exportCorridor);
          downloadFile(`ecovanguard-${ent.exportCorridor.replace(/\s+/g,'-')}.csv`, csv, 'text/csv;charset=utf-8;');
          window.EV.toast('CSV Report Downloaded', `Corridor: ${ent.exportCorridor}`, 'success');
        };
        document.getElementById('btnExportPdf').onclick = () => openPdfReport(ent.exportCorridor);
      }
      if (tab === 'webhooks') {
        document.getElementById('whAddBtn').onclick = () => {
          const name = document.getElementById('whName').value.trim();
          const url = document.getElementById('whUrl').value.trim();
          if (!name || !url) { window.EV.toast('Missing Fields', 'Provide webhook name and URL.', 'warning'); return; }
          ent.webhooks.push({
            id: 'WH-' + Math.floor(10 + Math.random() * 89),
            name, platform: document.getElementById('whPlat').value, url, enabled: true,
            tiltDeg: Number(document.getElementById('whTilt').value) || 15,
            battPct: Number(document.getElementById('whBatt').value) || 15,
            rules: { tilt: true, led: true, batt: true, strobe: true, resolved: true }
          });
          saveEnt(); window.EV.toast('Webhook Added', name, 'success'); window.EV.render();
        };
        ws.querySelectorAll('[data-wh-test]').forEach(b => b.onclick = () => {
          const wh = ent.webhooks.find(x => x.id === b.dataset.whTest);
          if (wh) dispatchWebhook(wh, { signId: 'TEST-PING', cause: 'Test webhook connectivity check', severity: 'info', timestamp: new Date().toISOString() }, false);
        });
        ws.querySelectorAll('[data-wh-del]').forEach(b => b.onclick = () => {
          ent.webhooks = ent.webhooks.filter(x => x.id !== b.dataset.whDel);
          saveEnt(); window.EV.render();
        });
        ws.querySelectorAll('[data-wh-rule]').forEach(chk => chk.onchange = () => {
          const [id, rk] = chk.dataset.whRule.split('|');
          const wh = ent.webhooks.find(x => x.id === id);
          if (wh) { wh.rules[rk] = chk.checked; saveEnt(); }
        });
        document.getElementById('entSaveAiKey').onclick = () => {
          ent.geminiApiKey = document.getElementById('entGeminiKey').value.trim();
          ent.useGoogleSearch = document.getElementById('entSearchGround').checked;
          ent.voiceReadAloud = document.getElementById('entReadAloud').checked;
          saveEnt();
          window.EV.toast('AI Settings Saved', ent.geminiApiKey ? 'Gemini 2.0 Flash active.' : 'Using built-in local fleet AI.', 'success');
          window.EV.render();
        };
      }
      if (tab === '3d') {
        document.getElementById('ent3DSelect').onchange = e => { ent.selected3DId = e.target.value; saveEnt(); window.EV.render(); };
        start3DCanvas();
        const vi = document.getElementById('vidPhotoInput');
        if (vi) vi.onchange = () => {
          const f = vi.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => { runtime.videoPreviewImg = r.result; window.EV.toast('Image Loaded', 'Ready to animate into WebM video.', 'info'); };
          r.readAsDataURL(f);
        };
        document.getElementById('vidUse3D').onclick = () => {
          const c = document.getElementById('ent3DCanvas');
          if (c) { runtime.videoPreviewImg = c.toDataURL('image/png'); window.EV.toast('3D Frame Captured', 'Ready to animate into WebM video.', 'info'); }
        };
        document.getElementById('vidRenderBtn').onclick = () => animateImageToVideo(ent.selected3DId);
      }
      if (tab === 'gmaps') {
        document.getElementById('gmSelect').onchange = e => { ent.gmapsSignId = e.target.value; saveEnt(); window.EV.render(); };
        ws.querySelectorAll('[data-gm-pick]').forEach(b => b.onclick = () => { ent.gmapsSignId = b.dataset.gmPick; saveEnt(); window.EV.render(); });
      }
      if (tab === 'sql') {
        ws.querySelectorAll('[data-sql-preset]').forEach(b => b.onclick = () => {
          runtime.sqlText = decodeURIComponent(b.dataset.sqlPreset);
          runtime.sqlResult = runSqlQuery(runtime.sqlText);
          window.EV.render();
        });
        document.getElementById('sqlRunBtn').onclick = () => {
          runtime.sqlText = document.getElementById('sqlInput').value;
          runtime.sqlResult = runSqlQuery(runtime.sqlText);
          window.EV.render();
        };
        document.getElementById('sqlDumpBtn').onclick = () => {
          const tables = getSqlTables();
          const sql = Object.entries(tables).map(([tbl, rows]) =>
            rows.map(r => `INSERT INTO ${tbl} (${Object.keys(r).join(',')}) VALUES (${Object.values(r).map(v => typeof v==='number'?v:`'${String(v).replace(/'/g,"''")}'`).join(',')});`).join('\n')
          ).join('\n\n');
          downloadFile('ecovanguard-fleet-dump.sql', sql, 'text/sql;charset=utf-8;');
          window.EV.toast('SQL Dump Downloaded', 'ecovanguard-fleet-dump.sql saved.', 'success');
        };
      }
    },
    afterRender: () => {
      ensureGlobalChrome();
      renderHitBannerAndOverlays();
      ensureManagerVideoInOverview();
    },
    onImpact: (signId, cause) => pushCauseAlert(signId, cause, 'critical', cause.toLowerCase().includes('led') ? 'led' : 'tilt'),
    onModeChanged: (signId, mode) => {
      if (mode === 'strobe') pushCauseAlert(signId, 'Emergency Strobe Activated remotely', 'warning', 'strobe');
    }
  };

  if (window.EV && window.EV.registerExtension) {
    window.EV.registerExtension(ext);
  }
})();
