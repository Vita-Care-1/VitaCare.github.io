/* VitaCare · Pastillero sincronizado. Alarmas mientras la página está abierta. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('medForm'), grid = $('weeklySchedule');
  if (!form || !grid) return;
  const days = ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  const dayNames = ['Domingo', ...days.slice(0,6)];
  let meds = [], doses = [], editing = null, active = null;
  let audio = null, soundTimer = null, loading = false, alarmQueue = [];
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const localDate = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const nowDay = () => dayNames[new Date().getDay()];
  const user = () => window.VitaCareAuth?.user;
  const intervalLabel = n => n === 24 ? 'Una vez al día' : `Cada ${n} horas`;
  const doseId = dose => `${dose.medId}|${dose.date}|${dose.time}`;
  const hasTaken = dose => doses.some(d => d.med_id === dose.medId && d.dose_date === dose.date && d.dose_time === dose.time);
  function slots(med) {
    // La primera toma inicia a la hora elegida: las que sobrepasen medianoche
    // corresponden al día siguiente, nunca al comienzo del mismo día.
    const [h,m] = med.time.split(':').map(Number);
    const start = h * 60 + m;
    const result = [];
    for (let i = 0; i < 24 / med.interval; i++) {
      const absolute = start + i * med.interval * 60;
      const minutes = absolute % 1440;
      result.push({time: `${String(Math.floor(minutes / 60)).padStart(2,'0')}:${String(minutes % 60).padStart(2,'0')}`,
        dayOffset: Math.floor(absolute / 1440)});
    }
    return result;
  }
  function slotsForWeekday(med, weekday) {
    const previous = days[(days.indexOf(weekday) + 6) % 7];
    return slots(med).filter(slot =>
      (slot.dayOffset === 0 && med.days.includes(weekday)) ||
      (slot.dayOffset === 1 && med.days.includes(previous))
    ).sort((a,b)=>a.time.localeCompare(b.time));
  }
  function scheduled(date = new Date()) {
    const weekday = dayNames[date.getDay()];
    return meds.flatMap(med => slotsForWeekday(med,weekday)
      .map(slot => ({medId: med.id, name: med.name, time: slot.time,
        date: localDate(date), interval: med.interval})))
      .sort((a,b) => a.time.localeCompare(b.time));
  }
  function status(text, isError = false) {
    const node = $('pastilleroStatus');
    if (!node) return;
    node.textContent = text;
    node.classList.toggle('is-error', isError);
    node.hidden = !text;
  }
  async function api(endpoint, method = 'GET', payload) {
    const res = await fetch(endpoint, {method, credentials:'same-origin',
      headers: payload === undefined ? {} : {'Content-Type':'application/json'},
      body: payload === undefined ? undefined : JSON.stringify(payload)});
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Error(body.error || 'No fue posible guardar los cambios.');
    return body;
  }
  function showMigrate() {
    const button = $('importLocalMeds');
    if (!button) return;
    if (!user()) { button.hidden = true; return; }
    const raw = localStorage.getItem(`vitacare_meds_${user().gmail}`);
    let parsed = [];
    try { parsed = JSON.parse(raw || '[]'); } catch { /* datos locales viejos */ }
    button.hidden = !Array.isArray(parsed) || !parsed.length;
    button.onclick = async () => {
      if (!confirm('¿Deseas copiar tus medicamentos antiguos de este navegador a tu cuenta?')) return;
      button.disabled = true;
      let completed = 0;
      for (const item of parsed) {
        if (!item.name || !item.time || !item.days?.length) continue;
        try { await api('/api/meds', 'POST', {name:item.name,time:item.time,interval:Number(item.interval),days:item.days}); completed++; }
        catch (err) { status(err.message,true); }
      }
      if (completed === parsed.length) localStorage.removeItem(`vitacare_meds_${user().gmail}`);
      button.disabled = false;
      status(`${completed} medicamento(s) importado(s).`);
      await load();
    };
  }
  async function load() {
    if (!user()) { meds=[]; doses=[]; alarmQueue=[]; active=null;stopSound();$('alarmOverlay')?.classList.remove('active'); render(); return; }
    loading = true; render();
    try {
      const result = await api('/api/meds');
      meds = result.meds; doses = result.doses;
      status(''); showMigrate();
    } catch (err) { status('No se pudo cargar tu pastillero. ' + err.message,true); }
    finally { loading = false; render(); checkAlarms(); }
  }
  function renderWeek() {
    grid.replaceChildren();
    if (!user()) { grid.append(el('p','schedule-message','Inicia sesión para ver tu agenda de medicamentos.')); return; }
    if (loading) { grid.append(el('p','schedule-message','Cargando tus medicamentos…')); return; }
    days.forEach(day => {
      const today = day === nowDay();
      const card = el('article', 'day-card' + (today ? ' today-card' : ''));
      const daily = meds.map(med => ({med, slots:slotsForWeekday(med,day)})).filter(entry => entry.slots.length);
      const header = el('div','day-header');
      header.append(el('strong','',day));
      header.append(el('small','',`${daily.length} medicamento(s)`));
      card.append(header);
      if (!daily.length) card.append(el('p','no-medications','Sin medicamentos programados.'));
      daily.forEach(({med,slots:reminderSlots}) => {
        const item = el('div','med-item');
        item.append(el('strong','',med.name));
        item.append(el('span','med-times',reminderSlots.map(slot => slot.time).join(' · ')));
        item.append(el('small','med-meta',intervalLabel(med.interval)));
        const actions = el('div','med-actions');
        const edit = el('button','med-edit','Editar'); edit.type='button';
        edit.addEventListener('click',()=> editMed(med.id));
        const remove = el('button','med-remove','Eliminar'); remove.type='button';
        remove.addEventListener('click',()=> deleteMed(med));
        actions.append(edit,remove);item.append(actions);card.append(item);
      });
      grid.append(card);
    });
  }
  function renderToday() {
    const list = $('todayDoseList'); if (!list) return;
    list.replaceChildren();
    const today = scheduled();
    $('todayDate').textContent = new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
    $('doseProgress').textContent = `${today.filter(hasTaken).length} / ${today.length} tomas confirmadas`;
    const minutesNow = new Date().getHours()*60 + new Date().getMinutes();
    const next = today.find(d => !hasTaken(d) && Number(d.time.slice(0,2))*60+Number(d.time.slice(3)) >= minutesNow);
    $('nextDoseText').textContent = next ? `${next.time} · ${next.name}` : today.length ? 'No hay próximas tomas para hoy.' : 'Sin tomas programadas para hoy.';
    if (!user()) { list.append(el('p','schedule-message','Inicia sesión para gestionar tus tomas.')); return; }
    if (!today.length) { list.append(el('p','schedule-message','No hay tomas para este día.')); return; }
    today.forEach(dose => {
      const taken = hasTaken(dose);
      const row = el('div','dose-row' + (taken ? ' is-taken' : ''));
      row.append(el('span','dose-hour',dose.time));
      const details = el('div','dose-details');
      details.append(el('strong','',dose.name));
      details.append(el('small','',taken ? 'Toma confirmada' : 'Pendiente'));
      const button = el('button', taken ? 'dose-undo' : 'dose-mark', taken ? 'Deshacer' : 'Marcar tomada');
      button.type = 'button'; button.disabled = loading;
      button.setAttribute('aria-label', `${taken ? 'Deshacer toma' : 'Confirmar toma'} de ${dose.name} a las ${dose.time}`);
      button.addEventListener('click', () => markTaken(dose, !taken));
      row.append(details, button);
      list.append(row);
    });
  }
  function render() {
    const warning=$('userWarning'); if (warning) warning.hidden = Boolean(user());
    form.querySelectorAll('input, select, button').forEach(node => { if (!node.matches('[data-independent]')) node.disabled = !user() || loading; });
    if ($('notificationsEnable')) {
      const enabled = 'Notification' in window && Notification.permission === 'granted';
      $('notificationsEnable').textContent = enabled ? '✓ Notificaciones activadas' : 'Activar notificaciones';
    }
    renderWeek();renderToday();
  }
  function editMed(id) {
    const item = meds.find(x => x.id === id); if (!item) return;
    editing = id;
    $('medName').value=item.name; $('medTime').value=item.time; $('medInterval').value=String(item.interval);
    form.querySelectorAll('input[name="days"]').forEach(check => check.checked=item.days.includes(check.value));
    $('medSubmit').textContent='Guardar cambios'; $('cancelMedEdit').hidden=false;
    form.scrollIntoView({behavior:'smooth',block:'center'}); $('medName').focus();
  }
  function clearEditing() {
    editing=null;form.reset(); $('medSubmit').textContent='Registrar en mi Pastillero'; $('cancelMedEdit').hidden=true;
  }
  async function deleteMed(med) {
    if (!confirm(`¿Eliminar "${med.name}" de tu pastillero?`)) return;
    try { await api(`/api/meds/${encodeURIComponent(med.id)}`,'DELETE');
      if (editing===med.id) clearEditing();
      meds=meds.filter(x=>x.id!==med.id); doses=doses.filter(d=>d.med_id!==med.id);
      status('Medicamento eliminado.'); render();
    } catch(err) { status(err.message,true); }
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault(); if (!user()) return status('Inicia sesión para guardar tus tomas.',true);
    const body = {name:$('medName').value.trim(),time:$('medTime').value,
      interval:Number($('medInterval').value), days:[...form.querySelectorAll('input[name="days"]:checked')].map(x=>x.value)};
    if (!body.days.length) return status('Selecciona al menos un día de la semana.',true);
    $('medSubmit').disabled = true;
    try {
      const result= await api(editing?`/api/meds/${editing}`:'/api/meds', editing?'PUT':'POST', body);
      if (editing) meds=meds.map(m=>m.id===editing?result.med:m);
      else meds.push(result.med);
      clearEditing(); status('Horario guardado en tu cuenta.'); render(); checkAlarms();
    } catch(err) {status(err.message,true);}
    finally {$('medSubmit').disabled=false;}
  });
  $('cancelMedEdit')?.addEventListener('click',clearEditing);
  async function markTaken(dose, taken=true) {
    try {
      await api('/api/doses','POST',{medId:dose.medId,date:dose.date,time:dose.time,taken});
      doses=doses.filter(d=>!(d.med_id===dose.medId&&d.dose_date===dose.date&&d.dose_time===dose.time));
      if(taken) doses.push({med_id:dose.medId,dose_date:dose.date,dose_time:dose.time,taken_at:Date.now()});
      if(active && doseId(active)===doseId(dose)){stopSound();active=null;$('alarmOverlay').classList.remove('active');nextAlarm();}
      status(taken ? 'Toma confirmada.' : 'Toma marcada como pendiente.');render();
    } catch(err){status(err.message,true);}
  }
  function beep() {
    try {
      if (!audio) audio = new (window.AudioContext||window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const start = audio.currentTime;
      [0,.25,.5].forEach(offset => {
        const osc=audio.createOscillator(),gain=audio.createGain();
        osc.type='sine';osc.frequency.setValueAtTime(690,start+offset);
        osc.frequency.exponentialRampToValueAtTime(940,start+offset+.14);
        gain.gain.setValueAtTime(.0001,start+offset);
        gain.gain.exponentialRampToValueAtTime(.095,start+offset+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,start+offset+.2);
        osc.connect(gain);gain.connect(audio.destination);osc.start(start+offset);osc.stop(start+offset+.21);
      });
    } catch { /* El navegador puede bloquear sonido sin interacción */ }
  }
  function startSound() {beep();clearInterval(soundTimer); soundTimer=setInterval(beep,3500);}
  function stopSound(){clearInterval(soundTimer);soundTimer=null;}
  function nextAlarm(){
    if (active || !alarmQueue.length) return;
    active = alarmQueue.shift();
    $('alarmMedName').textContent=active.name;
    $('alarmMedMeta').textContent=`Programada a las ${active.time} · ${nowDay()}`;
    $('alarmOverlay').classList.add('active');
    startSound();
  }
  function showAlarm(dose) {
    if (alarmQueue.some(x => doseId(x)===doseId(dose)) || (active && doseId(active)===doseId(dose))) return;
    alarmQueue.push(dose);nextAlarm();
    if('Notification' in window && Notification.permission==='granted') {
      try {
        const note = new Notification('VitaCare · Hora de tu medicamento',{body:`${dose.name} · ${dose.time}`,tag:`vc-${dose.medId}-${dose.date}-${dose.time}`,icon:'img/logo.jpeg'});
        note.onclick=()=>{window.focus();note.close();};
      } catch { /* algunas plataformas limitan Notification */ }
    }
  }
  function checkAlarms() {
    if (!user()) return;
    const now=new Date(), minuteNow=now.getHours()*60+now.getMinutes();
    const today=scheduled(now);
    const notificationsKey=`vc_alarm_${user().gmail}_`;
    const snoozed=JSON.parse(sessionStorage.getItem('vc_snoozed')||'{}');
    for (const [key, value] of Object.entries(snoozed)) {
      if (Date.now()>=Number(value) && today.some(d=>doseId(d)===key)) {
        delete snoozed[key]; sessionStorage.setItem('vc_snoozed',JSON.stringify(snoozed));
        const dose=today.find(d=>doseId(d)===key); if(dose&&!hasTaken(dose))showAlarm(dose);
      }
    }
    for (const dose of today) {
      const minute=Number(dose.time.slice(0,2))*60+Number(dose.time.slice(3));
      const elapsed=minuteNow-minute;
      if(elapsed<0||elapsed>3||hasTaken(dose)||snoozed[doseId(dose)])continue;
      const key=notificationsKey+doseId(dose);
      if(localStorage.getItem(key))continue;
      localStorage.setItem(key,String(Date.now()));
      showAlarm(dose);
    }
    // Reduce los marcadores antiguos, sin guardar nombres de medicamentos.
    const old=Date.now()-3*86400000;
    if(Math.random()<.025) for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key?.startsWith(notificationsKey)&&Number(localStorage.getItem(key))<old) localStorage.removeItem(key);
    }
  }
  $('confirmAlarm')?.addEventListener('click',()=>{if(active)markTaken(active,true);});
  $('snoozeAlarm')?.addEventListener('click',()=>{
    if (!active)return;
    const snoozed=JSON.parse(sessionStorage.getItem('vc_snoozed')||'{}');
    snoozed[doseId(active)]=Date.now()+10*60000;
    sessionStorage.setItem('vc_snoozed',JSON.stringify(snoozed));
    stopSound();active=null;$('alarmOverlay').classList.remove('active');status('Alarma pospuesta 10 minutos.');nextAlarm();
  });
  $('notificationsEnable')?.addEventListener('click',async()=>{
    if(!('Notification' in window)) return status('Este navegador no admite notificaciones. La alarma visual seguirá funcionando.',true);
    if(!window.isSecureContext) return status('Las notificaciones requieren HTTPS o localhost.',true);
    try {
      const permission=await Notification.requestPermission();
      status(permission==='granted'?'Notificaciones activadas mientras VitaCare esté abierto.':'Puedes activar notificaciones en los permisos del navegador.',permission!=='granted');
      beep(); render();
    } catch(err){status('No fue posible activar notificaciones.',true);}
  });
  $('testAlarm')?.addEventListener('click',()=>{beep();status('Sonido de prueba reproducido (si el navegador permite audio).');});
  window.VitaCareAuth.ready.then(load);
  document.addEventListener('vitacare:session',load);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){renderToday();checkAlarms();}});
  setInterval(()=>{renderToday();checkAlarms();},15000);
})();
