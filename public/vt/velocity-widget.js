(function() {
  'use strict';

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  var GRAD_YEARS = ['2025','2026','2027','2028','2029','2030','2031','2032','2033','2034','2035','2036','2037','2038','2039','2040','Already Graduated'];
  var US_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];
  var COUNTRIES = ['United States','New Zealand','Canada','United Kingdom','Germany','Austria','Australia','Israel','China','Japan','Netherlands','Mexico','Italy','France','Other'];
  var COUNTRY_REGIONS = {
    'United States': US_STATES,
    'New Zealand': ['Auckland','Bay of Plenty','Canterbury','Gisborne','Hawke’s Bay','Manawatū-Whanganui','Marlborough','Nelson','Northland','Otago','Southland','Taranaki','Tasman','Waikato','Wellington','West Coast'],
    'Canada': ['Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador','Northwest Territories','Nova Scotia','Nunavut','Ontario','Prince Edward Island','Quebec','Saskatchewan','Yukon'],
    'United Kingdom': ['England','Scotland','Wales','Northern Ireland'],
    'Germany': ['Baden-Württemberg','Bavaria','Berlin','Brandenburg','Bremen','Hamburg','Hesse','Lower Saxony','Mecklenburg-Vorpommern','North Rhine-Westphalia','Rhineland-Palatinate','Saarland','Saxony','Saxony-Anhalt','Schleswig-Holstein','Thuringia'],
    'Austria': ['Burgenland','Carinthia','Lower Austria','Salzburg','Styria','Tyrol','Upper Austria','Vienna','Vorarlberg'],
    'Australia': ['Australian Capital Territory','New South Wales','Northern Territory','Queensland','South Australia','Tasmania','Victoria','Western Australia'],
    'Israel': ['Central','Haifa','Jerusalem','Northern','Southern','Tel Aviv','Judea and Samaria'],
    'China': ['Anhui','Beijing','Chongqing','Fujian','Gansu','Guangdong','Guangxi','Guizhou','Hainan','Hebei','Heilongjiang','Henan','Hong Kong','Hubei','Hunan','Inner Mongolia','Jiangsu','Jiangxi','Jilin','Liaoning','Macao','Ningxia','Qinghai','Shaanxi','Shandong','Shanghai','Shanxi','Sichuan','Taiwan','Tianjin','Tibet','Xinjiang','Yunnan','Zhejiang'],
    'Japan': ['Aichi','Akita','Aomori','Chiba','Ehime','Fukui','Fukuoka','Fukushima','Gifu','Gunma','Hiroshima','Hokkaido','Hyogo','Ibaraki','Ishikawa','Iwate','Kagawa','Kagoshima','Kanagawa','Kochi','Kumamoto','Kyoto','Mie','Miyagi','Miyazaki','Nagano','Nagasaki','Nara','Niigata','Oita','Okayama','Okinawa','Osaka','Saga','Saitama','Shiga','Shimane','Shizuoka','Tochigi','Tokushima','Tokyo','Tottori','Toyama','Wakayama','Yamagata','Yamaguchi','Yamanashi'],
    'Netherlands': ['Drenthe','Flevoland','Friesland','Gelderland','Groningen','Limburg','North Brabant','North Holland','Overijssel','South Holland','Utrecht','Zeeland'],
    'Mexico': ['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Coahuila','Colima','Durango','Guanajuato','Guerrero','Hidalgo','Jalisco','México City','México State','Michoacán','Morelos','Nayarit','Nuevo León','Oaxaca','Puebla','Querétaro','Quintana Roo','San Luis Potosí','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala','Veracruz','Yucatán','Zacatecas'],
    'Italy': ['Abruzzo','Aosta Valley','Apulia','Basilicata','Calabria','Campania','Emilia-Romagna','Friuli-Venezia Giulia','Lazio','Liguria','Lombardy','Marche','Molise','Piedmont','Sardinia','Sicily','Trentino-Alto Adige','Tuscany','Umbria','Veneto'],
    'France': ['Auvergne-Rhône-Alpes','Bourgogne-Franche-Comté','Brittany','Centre-Val de Loire','Corsica','Grand Est','Hauts-de-France','Île-de-France','Normandy','Nouvelle-Aquitaine','Occitanie','Pays de la Loire','Provence-Alpes-Côte d’Azur','French Guiana','Guadeloupe','Martinique','Mayotte','Réunion'],
    'Other': []
  };
  var REGION_LABEL = {
    'United States':'State','New Zealand':'Region','Canada':'Province','United Kingdom':'Country',
    'Germany':'State','Austria':'State','Australia':'State / Territory','Israel':'District',
    'China':'Province','Japan':'Prefecture','Netherlands':'Province','Mexico':'State',
    'Italy':'Region','France':'Region','Other':'Region'
  };
  var ISO_TO_COUNTRY = { US:'United States', NZ:'New Zealand', CA:'Canada', GB:'United Kingdom', UK:'United Kingdom', DE:'Germany', AT:'Austria', AU:'Australia', IL:'Israel', CN:'China', JP:'Japan', NL:'Netherlands', MX:'Mexico', IT:'Italy', FR:'France' };
  function detectCountry() {
    if (typeof navigator === 'undefined') return null;
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i=0; i<langs.length; i++) {
      var tag = langs[i]; if (!tag) continue;
      var parts = tag.split('-');
      if (parts.length < 2) continue;
      var cc = parts[parts.length-1].toUpperCase();
      if (ISO_TO_COUNTRY[cc]) return ISO_TO_COUNTRY[cc];
    }
    return null;
  }
  var customCountries = [];  // populated from /api/settings/public

  // ========== FORM WIDGET ==========
  var formRoot = document.getElementById('vt-form-block');
  if (formRoot) {
    var API = (formRoot.dataset.apiUrl || '').replace(/\/$/, '') + '/api';
    formRoot.innerHTML = buildFormHTML();
    initForm(API);
  }

  function buildFormHTML() {
    return '<div class="vtw-form-wrap"><div class="vtw-form-card">' +
      '<h2 class="vtw-form-title">Submit Your Velocity</h2>' +
      '<p class="vtw-form-sub" id="vtw-form-sub">Record your throwing speed and join the leaderboard</p>' +
      // Password gate — hidden by default; revealed when /settings/public reports formAccessRequired.
      '<div id="vtw-gate" style="display:none">' +
        '<div class="vtw-field"><label class="vtw-label" for="vtw-gate-pw">Access Password <span class="req">*</span></label>' +
          '<input class="vtw-input" type="password" id="vtw-gate-pw" autocomplete="current-password">' +
          '<div class="vtw-field-error" id="vtw-gate-err"></div></div>' +
        '<button class="vtw-btn" type="button" id="vtw-gate-btn">Continue</button>' +
      '</div>' +
      '<div id="vtw-msg"></div>' +
      '<form id="vtw-form" novalidate>' +
        // Honeypot — visually hidden, off-screen for screen readers, ignored by users
        '<div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;opacity:0">' +
          '<label>Website (leave blank)<input type="text" name="website" tabindex="-1" autocomplete="off"></label>' +
        '</div>' +
        field('name', 'Full Name', 'text', 'Enter your full name') +
        field('email', 'Email Address', 'email', 'your.email@example.com') +
        '<div class="vtw-row">' +
          field('age', 'Age', 'number', '10-45', 'min="10" max="45"') +
          selectField('schoolYear', 'Graduation Year', GRAD_YEARS, true) +
        '</div>' +
        '<div class="vtw-row">' +
          field('velocity', 'Velocity (mph)', 'number', '40-110', 'min="40" max="110" step="0.1"') +
          selectField('throwingArm', 'Throwing Arm', ['Right','Left']) +
        '</div>' +
        '<div class="vtw-row">' +
          selectField('sport', 'Sport', ['Baseball','Softball']) +
          countrySelect() +
        '</div>' +
        '<div class="vtw-row">' +
          regionField() +
          '<div class="vtw-field"></div>' +
        '</div>' +
        '<div class="vtw-field"><label class="vtw-label">Team / Organization</label>' +
          '<select class="vtw-select" name="organization" id="vtw-org">' +
            '<option value="">Select organization...</option>' +
            '<option value="__other__">Other</option>' +
          '</select>' +
          '<input class="vtw-input" name="organizationOther" id="vtw-org-other" type="text" placeholder="Enter organization name" style="display:none;margin-top:8px">' +
          '<div class="vtw-field-error" data-for="organization"></div></div>' +
        '<fieldset class="vtw-pro" style="border:0;padding:0;margin:0 0 16px 0">' +
          '<legend class="vtw-label">Are you a professional athlete? <span class="req">*</span></legend>' +
          '<div class="vtw-pro-row">' +
            '<label class="vtw-pro-opt"><input type="radio" name="isProAthlete" value="false" checked><span>No</span></label>' +
            '<label class="vtw-pro-opt"><input type="radio" name="isProAthlete" value="true"><span>Yes</span></label>' +
          '</div>' +
        '</fieldset>' +
        '<div class="vtw-consent"><input type="checkbox" name="consentGiven" id="vtw-consent">' +
          '<span><label for="vtw-consent"><strong>Show me on the public leaderboard.</strong></label>' +
          '<span class="vtw-consent-help">If unchecked, your throw is still recorded and we\'ll email you a confirmation — your name just won\'t appear publicly.</span></span></div>' +
        '<button class="vtw-btn" type="submit">Submit Velocity</button>' +
        '<div id="vtw-lb-link"></div>' +
      '</form></div></div>';
  }

  function field(name, label, type, ph, extra) {
    return '<div class="vtw-field"><label class="vtw-label">' + label + ' <span class="req">*</span></label>' +
      '<input class="vtw-input" name="' + name + '" type="' + type + '" placeholder="' + ph + '" ' + (extra||'') + ' required>' +
      '<div class="vtw-field-error" data-for="' + name + '"></div></div>';
  }

  function selectField(name, label, opts, hasPlaceholder) {
    var html = '<div class="vtw-field"><label class="vtw-label">' + label + ' <span class="req">*</span></label><select class="vtw-select" name="' + name + '">';
    if (hasPlaceholder) html += '<option value="">Select ' + label.toLowerCase() + '...</option>';
    opts.forEach(function(o) { html += '<option value="' + o + '">' + o + '</option>'; });
    return html + '</select><div class="vtw-field-error" data-for="' + name + '"></div></div>';
  }

  function buildCountryList() {
    var seen = {}; var out = [];
    COUNTRIES.forEach(function(c){ if (c !== 'Other' && !seen[c]) { seen[c] = 1; out.push(c); } });
    customCountries.forEach(function(c){ var t = String(c||'').trim(); if (t && !seen[t]) { seen[t] = 1; out.push(t); } });
    out.push('Other');
    return out;
  }

  function countrySelect() {
    var detected = detectCountry() || 'United States';
    var html = '<div class="vtw-field"><label class="vtw-label">Country</label><select class="vtw-select" name="country" id="vtw-country">';
    buildCountryList().forEach(function(c) {
      var safe = esc(c);
      html += '<option value="' + safe + '"' + (c === detected ? ' selected' : '') + '>' + safe + '</option>';
    });
    return html + '</select><p class="vtw-help">Auto-detected from your browser — change if needed.</p></div>';
  }

  function regionField() {
    return '<div class="vtw-field" id="vtw-region-wrap"></div>';
  }

  function renderRegion(country) {
    var wrap = document.getElementById('vtw-region-wrap');
    if (!wrap) return;
    var label = REGION_LABEL[country] || 'Region';
    var opts  = COUNTRY_REGIONS[country] || [];
    var html  = '<label class="vtw-label">' + label + '</label>';
    if (opts.length > 0) {
      html += '<select class="vtw-select" name="state"><option value="">Select ' + label.toLowerCase() + '...</option>';
      opts.forEach(function(o) { html += '<option value="' + o + '">' + o + '</option>'; });
      html += '</select>';
    } else {
      html += '<input class="vtw-input" type="text" name="state" placeholder="Enter your ' + label.toLowerCase() + '" maxlength="60">';
    }
    html += '<div class="vtw-field-error" data-for="state"></div>';
    wrap.innerHTML = html;
  }

  function initForm(api) {
    var form = document.getElementById('vtw-form');
    var msgEl = document.getElementById('vtw-msg');
    if (!form) return;

    // Form-access password gate state (set by /settings/public).
    var formAccessRequired = false;
    var formAccessPassword = '';
    var gateUnlocked = false;
    var gateEl = document.getElementById('vtw-gate');
    var gatePw = document.getElementById('vtw-gate-pw');
    var gateBtn = document.getElementById('vtw-gate-btn');
    var gateErr = document.getElementById('vtw-gate-err');
    var formSub = document.getElementById('vtw-form-sub');

    function showGate(errMsg) {
      if (form) form.style.display = 'none';
      if (gateEl) gateEl.style.display = 'block';
      if (formSub) formSub.textContent = 'Enter the access password to continue.';
      if (gateErr) gateErr.textContent = errMsg || '';
      if (gatePw) { gatePw.value = ''; gatePw.focus(); }
    }
    function hideGate() {
      if (gateEl) gateEl.style.display = 'none';
      if (form) form.style.display = '';
      if (formSub) formSub.textContent = 'Record your throwing speed and join the leaderboard';
    }
    if (gateBtn) {
      gateBtn.addEventListener('click', function() {
        var v = (gatePw && gatePw.value) || '';
        if (!v) { if (gateErr) gateErr.textContent = 'Password required'; return; }
        formAccessPassword = v;
        gateUnlocked = true;
        if (gateErr) gateErr.textContent = '';
        hideGate();
      });
    }
    if (gatePw) {
      gatePw.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); if (gateBtn) gateBtn.click(); }
      });
    }

    // Load organizations + leaderboard URL from public settings
    var orgSelect = document.getElementById('vtw-org');
    var orgOther = document.getElementById('vtw-org-other');
    var lbLinkSlot = document.getElementById('vtw-lb-link');
    var leaderboardUrl = '';
    fetch(api + '/settings/public').then(function(r){return r.json();}).then(function(res){
      var d = (res && res.data) || {};
      var orgs = d.organizations || [];
      leaderboardUrl = d.leaderboardUrl || '';
      formAccessRequired = !!d.formAccessRequired;
      if (formAccessRequired && !gateUnlocked) showGate();
      // Append admin-added countries to the dropdown (before "Other"), using safe DOM APIs
      var newCountries = (d.customCountries || []).filter(function(c){ return customCountries.indexOf(c) < 0; });
      if (newCountries.length) {
        customCountries = customCountries.concat(newCountries);
        var sel = document.getElementById('vtw-country');
        if (sel) {
          var otherOpt = sel.querySelector('option[value="Other"]');
          newCountries.forEach(function(c){
            var opt = document.createElement('option');
            opt.value = c;            // setting via property is XSS-safe
            opt.textContent = c;      // textContent never parses HTML
            if (otherOpt) sel.insertBefore(opt, otherOpt); else sel.appendChild(opt);
          });
        }
      }
      if (orgs.length && orgSelect) {
        var otherOrgOpt = orgSelect.querySelector('option[value="__other__"]');
        orgs.forEach(function(o){
          var opt = document.createElement('option');
          opt.value = o; opt.textContent = o;
          orgSelect.insertBefore(opt, otherOrgOpt);
        });
      }
      if (leaderboardUrl && lbLinkSlot) {
        var a = document.createElement('a');
        a.className = 'vtw-lb-cta';
        a.href = leaderboardUrl;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'View the Leaderboard';
        lbLinkSlot.innerHTML = '';
        lbLinkSlot.appendChild(a);
      }
    }).catch(function(){});

    if (orgSelect) {
      orgSelect.addEventListener('change', function(){
        if (orgSelect.value === '__other__') {
          orgOther.style.display = 'block';
        } else {
          orgOther.style.display = 'none';
          orgOther.value = '';
        }
      });
    }

    // Country -> Region linkage
    var countrySel = document.getElementById('vtw-country');
    renderRegion(countrySel ? countrySel.value : 'United States');
    if (countrySel) {
      countrySel.addEventListener('change', function() { renderRegion(countrySel.value); });
    }

    form.addEventListener('submit', function(e) {
      e.preventDefault();
      clearErrors();
      msgEl.className = ''; msgEl.textContent = '';

      var fd = new FormData(form);
      var orgValue = fd.get('organization') || '';
      if (orgValue === '__other__') orgValue = (fd.get('organizationOther') || '').trim();

      var data = {
        name: (fd.get('name')||'').trim(),
        email: (fd.get('email')||'').trim(),
        age: parseInt(fd.get('age'),10),
        schoolYear: fd.get('schoolYear'),
        velocity: parseFloat(fd.get('velocity')),
        throwingArm: fd.get('throwingArm'),
        sport: fd.get('sport'),
        country: fd.get('country') || 'United States',
        state: fd.get('state') || null,
        organization: orgValue || null,
        isProAthlete: fd.get('isProAthlete') === 'true',
        consentGiven: form.querySelector('[name=consentGiven]').checked,
        website: fd.get('website') || ''  // honeypot — should always be empty
      };
      if (formAccessRequired) data.formAccessPassword = formAccessPassword;

      var ok = true;
      if (!data.name || data.name.length < 2) { showErr('name','Name must be at least 2 characters'); ok=false; }
      if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { showErr('email','Valid email required'); ok=false; }
      if (isNaN(data.age)||data.age<10||data.age>45) { showErr('age','Age must be 10-45'); ok=false; }
      if (!data.schoolYear) { showErr('schoolYear','Graduation year required'); ok=false; }
      if (isNaN(data.velocity)||data.velocity<40||data.velocity>110) { showErr('velocity','Velocity must be 40-110 mph'); ok=false; }
      if (!ok) return;

      var btn = form.querySelector('.vtw-btn');
      btn.disabled = true; btn.textContent = 'Submitting...';

      fetch(api+'/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
        .then(function(r){return r.json().then(function(j){return{ok:r.ok,data:j};});})
        .then(function(res){
          if (res.ok) {
            var msg = 'Thank you! Your velocity has been recorded.';
            if (res.data.data&&res.data.data.tags&&res.data.data.tags.indexOf('Elite')!==-1) msg+=' You achieved HIGH LEVEL status!';
            msgEl.className='vtw-msg vtw-msg-success';
            msgEl.textContent = msg;
            if (leaderboardUrl) {
              msgEl.appendChild(document.createTextNode(' '));
              var lbA = document.createElement('a');
              lbA.href = leaderboardUrl; lbA.target = '_blank'; lbA.rel = 'noopener';
              lbA.style.cssText = 'color:inherit;text-decoration:underline;font-weight:600';
              lbA.textContent = 'View the leaderboard';
              msgEl.appendChild(lbA);
            }
            form.reset();
            if (orgOther) orgOther.style.display = 'none';
          } else {
            // Server rejected the form-access password — kick back to the gate.
            if (res.data && res.data.requiresPassword) {
              gateUnlocked = false;
              formAccessPassword = '';
              msgEl.className=''; msgEl.textContent='';
              showGate(res.data.message || 'Wrong password');
              return;
            }
            if (res.data.errors) res.data.errors.forEach(function(err){showErr(err.field,err.message);});
            msgEl.className='vtw-msg vtw-msg-error'; msgEl.textContent=res.data.message||'Submission failed';
          }
        })
        .catch(function(){msgEl.className='vtw-msg vtw-msg-error';msgEl.textContent='Network error. Please try again.';})
        .finally(function(){btn.disabled=false;btn.textContent='Submit Velocity';});
    });

    function clearErrors(){document.querySelectorAll('.vtw-field-error').forEach(function(el){el.textContent='';});}
    function showErr(f,m){var el=document.querySelector('.vtw-field-error[data-for="'+f+'"]');if(el)el.textContent=m;}
  }

  // ========== LEADERBOARD WIDGET ==========
  var lbRoot = document.getElementById('vt-leaderboard-block');
  if (lbRoot) {
    var lbAPI = (lbRoot.dataset.apiUrl || '').replace(/\/$/, '') + '/api';
    var BADGES = (lbRoot.dataset.apiUrl || '').replace(/\/$/, '') + '/public/badges';
    var lbLimit = parseInt(lbRoot.dataset.limit, 10) || 25;
    lbRoot.innerHTML = buildLeaderboardHTML();
    initLeaderboard(lbAPI, BADGES, lbLimit);
  }

  function buildLeaderboardHTML() {
    var yearOpts = '<option value="">All Grad Years</option>';
    GRAD_YEARS.forEach(function(y){ yearOpts += '<option value="'+y+'">'+y+'</option>'; });
    return '<div class="vtw-lb-wrap">' +
      '<h2 class="vtw-lb-title">Leaderboard</h2>' +
      '<div id="vtw-stats" class="vtw-stats"></div>' +
      '<div class="vtw-filters">' +
        '<select id="vtw-sort"><option value="velocity">Highest Velocity</option><option value="recent">Most Recent</option><option value="name">Name A-Z</option></select>' +
        '<select id="vtw-year">' + yearOpts + '</select>' +
        '<select id="vtw-arm"><option value="">All Arms</option><option value="Left">Left</option><option value="Right">Right</option></select>' +
        '<select id="vtw-sport"><option value="">All Sports</option><option value="Baseball">Baseball</option><option value="Softball">Softball</option></select>' +
        '<input type="text" id="vtw-search" placeholder="Search by name, state, or org...">' +
      '</div>' +
      '<div class="vtw-table-wrap"><table class="vtw-table"><thead><tr>' +
        '<th>Name</th><th>Sport</th><th>Grad Year</th><th>Age</th><th>State</th><th>Team</th><th>Throwing Arm</th><th>Velocity</th><th>Pro</th><th>Club</th>' +
      '</tr></thead><tbody id="vtw-tbody"></tbody></table></div>' +
      '<div class="vtw-cards" id="vtw-cards"></div>' +
      '<div id="vtw-footer"></div></div>';
  }

  function initLeaderboard(api, badges, limit) {
    var tbody = document.getElementById('vtw-tbody');
    var cardsEl = document.getElementById('vtw-cards');
    var footer = document.getElementById('vtw-footer');
    var statsEl = document.getElementById('vtw-stats');
    var entries = [], hasMore = false, isFirst = true;

    var tagCls = {'Elite':'vtw-tag-elite','Pro Prospect':'vtw-tag-pro','Recruit Ready':'vtw-tag-recruit'};

    var DEFAULT_PILL = {
      velocity: { bg: '#00ff00', text: '#000000' },
      baseball: { bg: '#dbeafe', text: '#1e40af' },
      softball: { bg: '#fce7f3', text: '#9d174d' },
      pro:      { bg: '#e63946', text: '#ffffff' }
    };
    var pillColors = {};
    var HEX_RE = /^#[0-9A-Fa-f]{6}$/;
    function safeHex(v, fallback){ return (typeof v === 'string' && HEX_RE.test(v)) ? v : fallback; }
    function pillStyle(k){
      var c = pillColors[k] || DEFAULT_PILL[k];
      var bg = safeHex(c && c.bg, DEFAULT_PILL[k].bg);
      var text = safeHex(c && c.text, DEFAULT_PILL[k].text);
      return 'background:'+bg+';color:'+text;
    }
    fetch(api+'/settings/public').then(function(r){return r.json();}).then(function(res){
      pillColors = (res && res.data && res.data.pillColors) || {};
      if (entries.length) render(false); // re-render with new colors if data already loaded
    }).catch(function(){});

    function getBadge(v, sport) {
      if(sport==='Baseball'){
        if(v>=100) return badges+'/baseball-100mph.png';
        if(v>=90) return badges+'/baseball-90mph.png';
        if(v>=80) return badges+'/baseball-80mph.png';
        if(v>=70) return badges+'/baseball-70mph.png';
        return null;
      }
      if(v>=80) return badges+'/softball-80mph.png';
      if(v>=70) return badges+'/softball-70mph.png';
      if(v>=60) return badges+'/softball-60mph.png';
      if(v>=50) return badges+'/softball-50mph.png';
      return null;
    }

    function tags(t){if(!t||!t.length)return'';return t.map(function(x){return'<span class="vtw-tag '+(tagCls[x]||'')+'">'+esc(x)+'</span>';}).join('');}
    function proBadge(s){return s.isProAthlete?'<span class="vtw-tag" style="'+pillStyle('pro')+';margin-right:4px">Pro</span>':'';}
    function sportPill(sp){
      if (sp !== 'Baseball' && sp !== 'Softball') return esc(sp || '—');
      var key = sp === 'Softball' ? 'softball' : 'baseball';
      return '<span class="vtw-tag" style="'+pillStyle(key)+'">'+esc(sp)+'</span>';
    }
    function velPill(v){return '<span class="vtw-tag" style="'+pillStyle('velocity')+';font-size:13px;padding:4px 10px;white-space:nowrap"><span style="font-weight:800">'+v+'</span> mph</span>';}

    function row(s){
      var b=getBadge(s.velocity, s.sport), bh=b?'<img class="vtw-badge" src="'+b+'" alt="">':'';
      var pro=s.isProAthlete?'<span class="vtw-tag" style="'+pillStyle('pro')+'">Pro</span>':'';
      return '<tr><td class="vtw-name">'+esc(s.name)+(s.tags&&s.tags.length?'<div style="margin-top:2px">'+tags(s.tags)+'</div>':'')+'</td>'+
        '<td>'+sportPill(s.sport)+'</td><td>'+esc(s.schoolYear||'—')+'</td><td>'+s.age+'</td>'+
        '<td>'+esc(s.state||'—')+'</td><td>'+esc(s.organization||'—')+'</td><td>'+s.throwingArm+'</td>'+
        '<td>'+velPill(s.velocity)+'</td>'+
        '<td style="text-align:center">'+pro+'</td>'+
        '<td style="text-align:center">'+bh+'</td></tr>';
    }

    function card(s){
      var b=getBadge(s.velocity, s.sport), bh=b?'<img class="vtw-badge" src="'+b+'" alt="">':'';
      var details = '<span class="vtw-card-detail" style="padding:0">'+sportPill(s.sport)+'</span>'+
        '<span class="vtw-card-detail">Class of '+esc(s.schoolYear||'—')+'</span>'+
        '<span class="vtw-card-detail">Age: '+s.age+'</span>'+
        '<span class="vtw-card-detail">'+esc(s.state||'—')+'</span>'+
        '<span class="vtw-card-detail">'+s.throwingArm+'</span>';
      if (s.organization) details += '<span class="vtw-card-detail">'+esc(s.organization)+'</span>';
      return '<div class="vtw-card"><div class="vtw-card-top"><span class="vtw-card-name">'+esc(s.name)+'</span>'+
        '<div style="display:flex;align-items:center;gap:6px">'+bh+velPill(s.velocity)+'</div></div>'+
        '<div class="vtw-card-details">'+details+'</div>'+
        ((s.isProAthlete||(s.tags&&s.tags.length))?'<div style="margin-top:8px">'+proBadge(s)+tags(s.tags||[])+'</div>':'')+
        '</div>';
    }

    function render(append){
      var h='',c='';
      for(var i=(append?entries.length-limit:0);i<entries.length;i++){if(i<0)i=0;h+=row(entries[i]);c+=card(entries[i]);}
      if(append){tbody.innerHTML+=h;cardsEl.innerHTML+=c;}else{tbody.innerHTML=h;cardsEl.innerHTML=c;}
      footer.innerHTML=hasMore?'<button class="vtw-load-more" id="vtw-more">Load More</button>':'';
      if(entries.length===0){tbody.innerHTML='<tr><td colspan="10" class="vtw-empty">No submissions yet.</td></tr>';cardsEl.innerHTML='<div class="vtw-empty">No submissions yet.</div>';}
      var btn=document.getElementById('vtw-more');
      if(btn)btn.addEventListener('click',function(){fetchData(true,false);});
    }

    function params(append){
      var p='limit='+limit+'&offset='+(append?entries.length:0);
      var s=document.getElementById('vtw-sort').value, y=document.getElementById('vtw-year').value;
      var a=document.getElementById('vtw-arm').value, sp=document.getElementById('vtw-sport').value, q=document.getElementById('vtw-search').value;
      if(s)p+='&sortBy='+s; if(y)p+='&filterSchoolYear='+encodeURIComponent(y);
      if(a)p+='&filterThrowingArm='+encodeURIComponent(a); if(sp)p+='&filterSport='+encodeURIComponent(sp); if(q)p+='&search='+encodeURIComponent(q);
      return p;
    }

    function fetchData(append,silent){
      if(!append&&!silent){tbody.innerHTML='<tr><td colspan="10" class="vtw-empty">Loading...</td></tr>';cardsEl.innerHTML='';}
      fetch(api+'/leaderboard?'+params(append)).then(function(r){return r.json();}).then(function(res){
        if(append){entries=entries.concat(res.data);hasMore=res.pagination.hasMore;render(true);}
        else{var nj=JSON.stringify(res.data);if(nj!==JSON.stringify(entries)||isFirst){entries=res.data;hasMore=res.pagination.hasMore;render(false);isFirst=false;}}
      }).catch(function(){if(!silent){tbody.innerHTML='<tr><td colspan="10" class="vtw-empty">Failed to load</td></tr>';}});
    }

    function fetchStats(){
      fetch(api+'/stats').then(function(r){return r.json();}).then(function(res){
        var d=res.data;
        statsEl.innerHTML=
          '<div class="vtw-stat"><div class="vtw-stat-val" style="color:#60a5fa">'+(d.totalAthletes||0)+'</div><div class="vtw-stat-lbl">Total Athletes</div></div>'+
          '<div class="vtw-stat"><div class="vtw-stat-val" style="color:#34d399">'+(d.averageVelocity||0)+'</div><div class="vtw-stat-lbl">Avg Velocity</div></div>'+
          '<div class="vtw-stat"><div class="vtw-stat-val" style="color:#f87171">'+(d.maxVelocity||0)+'</div><div class="vtw-stat-lbl">Highest Velocity</div></div>'+
          '<div class="vtw-stat"><div class="vtw-stat-val" style="color:#fbbf24">'+(d.eliteCount||0)+'</div><div class="vtw-stat-lbl">Elite Players</div></div>';
      }).catch(function(){});
    }

    ['vtw-sort','vtw-year','vtw-arm','vtw-sport'].forEach(function(id){document.getElementById(id).addEventListener('change',function(){fetchData(false,false);});});
    var deb;document.getElementById('vtw-search').addEventListener('input',function(){clearTimeout(deb);deb=setTimeout(function(){fetchData(false,false);},300);});

    fetchData(false,false);
    fetchStats();
    setInterval(function(){fetchData(false,true);fetchStats();},30000);
  }
})();
