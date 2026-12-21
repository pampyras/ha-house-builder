// Netikras hass peržiūrai be Home Assistant. Savo įrenginius gali laikyti dev/local/ (į Git nepatenka, atidaroma su ?local).
// Adreso parametrai: ?lang=en  ?weather=snowy|rainy|pouring|lightning-rainy|fog  ?el=40&az=200 (saulė)  ?car=not_home (automobilis išvažiavęs)
(() => {
  const Q = new URLSearchParams(location.search);
  const raw = `
weather.home|Orai|${Q.get('weather') || 'cloudy'}|
light.living_led|LED juosta|on|living_room
light.living_lamp|Svetainės šviesa|off|living_room
light.kitchen|Virtuvės šviesa|on|kitchen
light.bedroom|Miegamojo šviesa|off|bedroom
switch.garden|Kiemo šviesa|on|
switch.coffee|Kavos aparatas|off|kitchen
media_player.tv|Televizorius|playing|living_room
climate.living|Termostatas|heat|living_room
sensor.living_temperature|Svetainės temperatūra|21.5|living_room
sensor.living_humidity|Svetainės drėgmė|44|living_room
sensor.bedroom_temperature|Miegamojo temperatūra|19.8|bedroom
sensor.coffee_power|Kavos aparato galia|3|kitchen
binary_sensor.hall_motion|Judesys|on|
script.movie|Kino vakaras|off|
lock.front_door|Lauko durys|locked|
device_tracker.car|Automobilis|${Q.get('car') || 'home'}|`;
  const units = { temperature: '°C', humidity: '%', power: 'W' };
  const states = {},
    entities = {};
  for (const line of raw.trim().split('\n')) {
    const [id, name, state, area] = line.split('|'),
      attributes = { friendly_name: name };
    if (id.startsWith('sensor.')) {
      const dc = id.split('_').pop();
      attributes.device_class = dc;
      attributes.unit_of_measurement = units[dc];
    }
    if (id.startsWith('binary_sensor.')) attributes.device_class = 'occupancy';
    if (id.startsWith('climate.')) Object.assign(attributes, { temperature: 22, current_temperature: 21.5 });
    if (id.startsWith('weather.')) attributes.temperature = 7.7;
    if (id === 'light.living_led')
      Object.assign(attributes, {
        brightness: 220,
        rgb_color: [150, 90, 255],
        supported_color_modes: ['rgb'],
        effect_list: ['Rainbow', 'Breathe', 'Fire'],
        effect: null,
      });
    if (id === 'light.kitchen')
      Object.assign(attributes, {
        brightness: 200,
        color_temp_kelvin: 3200,
        min_color_temp_kelvin: 2200,
        max_color_temp_kelvin: 6500,
        supported_color_modes: ['color_temp'],
      });
    if (id === 'light.bedroom') Object.assign(attributes, { brightness: 120, supported_color_modes: ['brightness'] });
    if (id.startsWith('media_player.'))
      Object.assign(attributes, { media_title: 'Vakaro filmas', app_name: 'Kinas', media_duration: 5400, media_position: 1500 });
    states[id] = { entity_id: id, state, attributes };
    entities[id] = { entity_id: id, area_id: area || null };
  }
  states['sun.sun'] = {
    entity_id: 'sun.sun',
    state: 'above_horizon',
    attributes: { elevation: window.__SUN_EL ?? 8, azimuth: window.__SUN_AZ ?? 205 },
  };
  const areas = Object.fromEntries(
    [
      ['living_room', 'Svetainė'],
      ['kitchen', 'Virtuvė'],
      ['bedroom', 'Miegamasis'],
    ].map(([area_id, name]) => [area_id, { area_id, name }]),
  );
  // imitation of the House Builder integration (model files) and of the dashboard configuration; ?nointegration – without it
  const files = JSON.parse(localStorage.getItem('hb-mock-files') || '{}'),
    subs = new Set(),
    keep = () => localStorage.setItem('hb-mock-files', JSON.stringify(files));
  const err = (code, message) => Promise.reject({ code, message });
  const callWS = async (m) => {
    const t = m.type,
      cp = (x) => JSON.parse(JSON.stringify(x));
    if (t.startsWith('house_builder/')) {
      if (Q.has('nointegration')) return err('unknown_command', 'Unknown command.');
      if (t === 'house_builder/models/list')
        return Object.keys(files)
          .sort()
          .map((model_id) => ({ model_id, modified: 0, size: JSON.stringify(files[model_id]).length }));
      if (t === 'house_builder/model/get') return files[m.model_id] ? { model: cp(files[m.model_id]) } : err('not_found', 'not found');
      if (t === 'house_builder/model/save') {
        files[m.model_id] = cp(m.model);
        keep();
        setTimeout(() => subs.forEach((f) => f({ model_id: m.model_id })), 50);
        return null;
      }
    }
    if (t === 'lovelace/config') return { views: [{ cards: [cp(window.card._raw)] }] };
    if (t === 'lovelace/config/save') {
      window.__savedConfig = m.config;
      const c = m.config.views[0].cards[0];
      setTimeout(() => window.card.setConfig(c), 30);
      return null;
    }
    return err('unknown_command', 'Unknown command.');
  };
  const connection = {
    subscribeMessage: async (cb, m) => {
      if (Q.has('nointegration')) throw { code: 'unknown_command' };
      subs.add(cb);
      return async () => subs.delete(cb);
    },
  };
  window.__mockFiles = files;
  const make = () => ({
    language: Q.get('lang') || 'en',
    callWS,
    connection,
    user: { is_admin: true },
    states: { ...states },
    entities,
    devices: {},
    areas,
    floors: {},
    callService: async (dom, svc, data) => {
      for (const id of [].concat(data.entity_id)) {
        const s = states[id];
        if (!s) continue;
        let v = s.state;
        const on = dom === 'media_player' ? 'playing' : 'on';
        if (svc === 'toggle') v = v === 'off' ? on : 'off';
        if (svc === 'turn_off') v = 'off';
        if (svc === 'turn_on') v = on;
        if (svc === 'turn_on' && dom === 'light') {
          const a = { ...s.attributes };
          if (data.brightness_pct) a.brightness = Math.round(data.brightness_pct * 2.55);
          if (data.rgb_color) a.rgb_color = data.rgb_color;
          if (data.color_temp_kelvin) a.color_temp_kelvin = data.color_temp_kelvin;
          if (data.effect) a.effect = data.effect;
          states[id] = { ...s, state: 'on', attributes: a };
          continue;
        }
        if (svc === 'lock') v = 'locked';
        if (svc === 'unlock') v = 'unlocked';
        states[id] =
          svc === 'set_temperature' ? { ...s, attributes: { ...s.attributes, temperature: data.temperature } } : { ...s, state: v };
      }
      setTimeout(() => window.__push(make()), 150);
    },
  });
  window.__mockHass = make;
  // pavyzdinio namo objektams priskiriami netikri įrenginiai
  window.__mockModel = (m) => {
    const O = { led: 'light.living_led', tv: 'media_player.tv', lamp1: 'light.kitchen', lamp2: 'light.bedroom' },
      A = { living: 'living_room', kitchen: 'kitchen', bedroom: 'bedroom' };
    for (const o of m.objects) {
      if (O[o.id]) o.entity = O[o.id];
      if (o.id === 'table') Object.assign(o, { entity: 'switch.coffee', items: [{ entity: 'sensor.coffee_power' }], chip: true });
      if (o.id === 'tv') o.items = [{ entity: 'script.movie' }];
    }
    m.objects.push({
      id: 'car',
      type: 'car',
      name: 'Automobilis',
      x: 5.2,
      z: 7,
      rot: 0,
      p: {},
      show: { entity: 'device_tracker.car', state: 'home' },
    });
    for (const r of m.rooms) if (A[r.id]) r.area = A[r.id];
    return m;
  };
})();
