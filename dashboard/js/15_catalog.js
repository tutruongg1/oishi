/* =====================================================================
   15_catalog.js — DỰNG DANH MỤC (dm*) TỪ FILE JSON, KHÔNG CẦN EXCEL (v4.0)
   Bản sao bằng JavaScript của các query Power Query srcBanner, dmBanner, dmBannerCard, dmSupport, dmUma,
   dmCup, dmPayout, dmReward, dmRank, dmEvent, dmEventPay, dmCampaign, dmScenario, dmSelector, dmOwned
   và phần "API thiếu trường" của tinhCheck (#30).
   Vào : api  = du_lieu\calculator-data.json (tác vụ "Oishi - tai du lieu game" tải về)
         gtc  = du_lieu\gametora_character-cards.json, gts = du_lieu\gametora_support-cards.json
         nhUma = sheet Uma (bản nền, du_lieu\oishi_nen.json), comp = du_lieu\companion_account.json
   Ra  : các bảng giống hệt Excel (ngày = số seri Excel). Excel vẫn chạy Power Query trên CÙNG các file
         này để đối chiếu: tests/parity phải lệch 0.
   ===================================================================== */
var OC = (function () {
  'use strict';
  var DAY = 864e5;
  function blank(v) { return v === null || v === undefined || v === ''; }
  function F(r, f) { return r && r[f] !== undefined ? r[f] : null; } // Record.FieldOrDefault(r, f, null)
  function Ls(r, f) { var v = F(r, f); return v == null ? [] : v; }
  function serialUTC(ms) { return Math.floor(ms / DAY) + 25569; }
  /* DateTimeZone.FromText(t) rồi SwitchZone(+h) rồi lấy ngày. Chuỗi không có múi giờ: coi là giờ máy (+07:00) */
  function DZ(t, h) {
    if (t == null) return null;
    var s = String(t);
    if (/^\d{4}-\d\d-\d\d$/.test(s)) s += 'T00:00:00+07:00';
    else if (!/(Z|[+-]\d\d:?\d\d)$/i.test(s)) s += '+07:00';
    var ms = Date.parse(s);
    if (isNaN(ms)) return null;
    return serialUTC(ms + h * 3600e3);
  }
  function D7(t) { return DZ(t, 7); }
  function D9(t) { return DZ(t, 9); }
  function DJ(t) { // Date.FromText(Text.Start(t, 10))
    if (t == null) return null;
    var p = String(t).slice(0, 10).split('-');
    if (p.length < 3) return null;
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DAY) + 25569;
  }
  function Dtry(t) { try { return t == null ? null : DJ(t); } catch (e) { return null; } }
  function Pred(p) { return p === true ? 'Predicted' : 'Official'; }
  function sortBy(arr, keys) { // ổn định, null đứng đầu khi tăng dần (như Table.Sort)
    return arr.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      for (var k = 0; k < keys.length; k++) {
        var f = keys[k][0], o = keys[k][1] || 1, x = a[0][f], y = b[0][f];
        if (x === y) continue;
        if (blank(x) && blank(y)) continue;
        if (blank(x)) return -1 * o; if (blank(y)) return 1 * o;
        return (x < y ? -1 : 1) * o;
      }
      return a[1] - b[1];
    }).map(function (p) { return p[0]; });
  }
  function pick(r, cols) { var o = {}; cols.forEach(function (c) { o[c] = r[c] === undefined ? null : r[c]; }); return o; }
  function min(a) { var m = null; a.forEach(function (x) { if (!blank(x) && (m === null || x < m)) m = x; }); return m; }

  /* ---------- srcBanner ---------- */
  var Cat = { standard: 'Standard', rerun: 'Rerun', golden_week_revival: 'Revival (Golden Week)', race_prep_support: 'Race Prep Support' };
  var Typ = { spd: 'Speed', stm: 'Stamina', pwr: 'Power', gts: 'Guts', wts: 'Wit', pls: 'Pal', frd: 'Pal' };
  function FName(u) { if (u == null) return ''; var a = String(u).split('/'); return a[a.length - 1]; }
  function Num(s, n) { return s.length === n && /^\d+$/.test(s) ? +s : null; }
  function IdOf(u, n) { var f = FName(u); return f.indexOf('-') >= 0 ? Num(f.slice(0, f.indexOf('-')), n) : null; }
  function SupTyp(u) {
    var f = FName(u);
    if (f === '') return '?';
    var dot = f.lastIndexOf('.'), b = dot >= 0 ? f.slice(0, dot) : f, parts = b.split('-'), t = parts[parts.length - 1].toLowerCase();
    return Typ.hasOwnProperty(t) ? Typ[t] : '?';
  }
  function Rar(r) { return r === 3 ? 'SSR' : r === 2 ? 'SR' : 'R'; }
  function FP(x) { var v = F(x, 'free_pulls'); return v == null ? 0 : v; }
  function srcBanner(api) {
    var rows = [];
    (api.banner_timeline_data || []).forEach(function (b) {
      var meta = { 'Banner ID': b.id, 'Banner Type': Cat.hasOwnProperty(b.banner_category) ? Cat[b.banner_category] : b.banner_category,
        Start: D7(b.start_date), End: D7(b.end_date), 'JP Start': D9(b.jp_start_date), 'Date Source': Pred(b.is_predicted) };
      Ls(b, 'banner_umas').forEach(function (bu) {
        Ls(bu, 'umas').forEach(function (u) {
          rows.push(Object.assign({}, meta, { 'Card Type': 'Uma', 'Card ID': IdOf(F(u, 'portrait'), 6), Name: u.name, Class: u.rarity == null ? null : String(u.rarity) + '★',
            Limited: F(u, 'is_time_limited') === true ? 'Yes' : null, 'Free Pulls': FP(bu), 'Is Choice': u.name === '(All)', 'JP Release': null, SortKey: 0 }));
        });
      });
      Ls(b, 'banner_supports').forEach(function (bs) {
        Ls(bs, 'support_cards').forEach(function (s) {
          var fj = F(s, 'first_jp_date');
          rows.push(Object.assign({}, meta, { 'Card Type': 'Support', 'Card ID': IdOf(F(s, 'image'), 5), Name: s.name,
            Class: Rar(s.rarity) + ' ' + SupTyp(F(s, 'image')), Limited: null, 'Free Pulls': FP(bs), 'Is Choice': false,
            'JP Release': fj == null ? null : DJ(fj), SortKey: 1 }));
        });
      });
    });
    return rows;
  }
  function dmBannerCard(src) {
    var S = src.filter(function (r) { return r['Is Choice'] === false; }).map(function (r) {
      return Object.assign({}, r, { 'Banner Key': String(r['Banner ID']) + '-' + r['Card Type'] });
    });
    return sortBy(S, [['Start'], ['Banner ID'], ['SortKey']]).map(function (r) {
      return pick(r, ['Banner Key', 'Banner ID', 'Card Type', 'Card ID', 'Name', 'Class', 'Limited', 'Start', 'End']);
    });
  }
  function dmBanner(src) {
    var g = {}, order = [];
    src.forEach(function (r) {
      var k = r['Banner ID'] + '|' + r['Card Type'];
      if (!g[k]) { g[k] = []; order.push(k); }
      g[k].push(r);
    });
    var G = order.map(function (k) {
      var L = g[k], f = L[0];
      var names = L.map(function (r) { return r.Name; }).filter(function (n) { return n !== '(All)'; });
      var choice = L.some(function (r) { return r['Is Choice'] === true; });
      var fp = Math.max.apply(null, L.map(function (r) { return r['Free Pulls']; }));
      var c = names.length, t = c <= 3 ? names.join(' + ') : names.slice(0, 3).join(' + ') + ' … (+' + (c - 3) + ')';
      return { 'Banner Key': String(f['Banner ID']) + '-' + f['Card Type'], 'Banner ID': f['Banner ID'], 'Card Type': f['Card Type'],
        'Banner Type': f['Banner Type'], Start: f.Start, End: f.End, 'JP Start': f['JP Start'], 'Date Source': f['Date Source'],
        Cards: choice ? '[Choose 1] ' + (c === 0 ? 'All Uma' : t) : t, 'Free Pulls': fp === 0 ? null : fp,
        Limited: L.some(function (r) { return r.Limited === 'Yes'; }) ? 'Yes' : null, SortKey: f.SortKey };
    });
    return sortBy(G, [['Start'], ['Banner ID'], ['SortKey']]).map(function (r) {
      return pick(r, ['Banner Key', 'Banner ID', 'Card Type', 'Banner Type', 'Start', 'End', 'JP Start', 'Date Source', 'Cards', 'Free Pulls', 'Limited']);
    });
  }

  /* ---------- dmOwned (Companion) ---------- */
  function dmOwned(comp) {
    if (!comp || !Array.isArray(comp.trainees)) return null;
    var nv = function (v) { return v === undefined ? null : v; };
    return comp.trainees.map(function (t) { return { 'Card Type': 'Uma', ID: t.card_id, Stars: nv(t.stars), Potential: nv(t.potential), LB: null, Level: null }; })
      .concat((comp.support_cards || []).map(function (s) { return { 'Card Type': 'Support', ID: s.card_id, Stars: null, Potential: null, LB: nv(s.limit_break), Level: nv(s.level) }; }));
  }

  /* ---------- dmSupport ---------- */
  var GTyp = { speed: 'Speed', stamina: 'Stamina', power: 'Power', guts: 'Guts', intelligence: 'Wit', friend: 'Pal', group: 'Group' };
  var GSrc = { story_event: 'Story Event', main_story: 'Main Story', limited_quest: 'Limited Quest', promo: 'Promo', shop: 'Shop' };
  function dmSupport(src, gts, owned, bc, old) {
    var S = src.filter(function (r) { return r['Card Type'] === 'Support' && r['Card ID'] != null; });
    var g = {}, order = [];
    S.forEach(function (r) { var k = r['Card ID']; if (!g[k]) { g[k] = []; order.push(k); } g[k].push(r); });
    var gacha = order.map(function (k) {
      var L = g[k], pl = L[0].Class, sp = pl.indexOf(' ');
      return { 'Card ID': L[0]['Card ID'], Character: L[0].Name, Type: sp >= 0 ? pl.slice(sp + 1) : '', Rarity: sp >= 0 ? pl.slice(0, sp) : pl,
        'JP Release': min(L.map(function (r) { return r['JP Release']; })), Source: 'Gacha' };
    });
    var gIds = gacha.map(function (r) { return r['Card ID']; });
    var GT = Array.isArray(gts) ? gts : null;
    var X;
    if (GT) {
      X = GT.filter(function (x) { return x.rarity === 3 && x.obtained !== 'gacha' && F(x, 'release_en') != null && gIds.indexOf(x.support_id) < 0; })
        .map(function (x) {
          return { 'Card ID': x.support_id, Character: x.char_name, Type: GTyp.hasOwnProperty(x.type) ? GTyp[x.type] : x.type, Rarity: 'SSR',
            'JP Release': Dtry(x.release), Source: GSrc.hasOwnProperty(x.obtained) ? GSrc[x.obtained] : x.obtained };
        });
    } else {
      X = (old || []).filter(function (r) { return r.Source != null && r.Source !== 'Gacha'; }).map(function (r) {
        return pick(r, ['Card ID', 'Character', 'Type', 'Rarity', 'JP Release', 'Source']);
      });
    }
    var U = gacha.concat(X);
    if (GT) {
      var gtIx = {};
      GT.forEach(function (x) { if (!(x.support_id in gtIx)) gtIx[x.support_id] = GTyp.hasOwnProperty(x.type) ? GTyp[x.type] : x.type; });
      U.forEach(function (r) { if (r.Type == null || r.Type === '' || r.Type === '?') { var id = +r['Card ID']; if (id in gtIx) r.Type = gtIx[id]; } });
    }
    var rel = {};
    if (GT) GT.forEach(function (x) { if (F(x, 'release_en') != null && !(x.support_id in rel)) rel[x.support_id] = Dtry(x.release_en); });
    var lb = {};
    (owned || []).forEach(function (r) { if (r['Card Type'] === 'Support' && !(r.ID in lb)) lb[r.ID] = r.LB; });
    var bcS = {};
    bc.forEach(function (r) { if (r['Card Type'] === 'Support') (bcS[r['Card ID']] = bcS[r['Card ID']] || []).push(r.Start); });
    var out = U.map(function (r) {
      var id = r['Card ID'], L = lb.hasOwnProperty(id) ? lb[id] : null, starts = bcS[id] || [];
      var gr = rel.hasOwnProperty(id) ? rel[id] : null;
      return { 'Card ID': id, Character: r.Character, Type: r.Type, Rarity: r.Rarity, 'JP Release': r['JP Release'], 'Global Release': gr,
        Source: r.Source, Owned: L == null ? null : 'Yes', LB: L,
        'First Global': r.Source === 'Gacha' ? min(starts) : gr, 'Banner Count': starts.length,
        'Display Name': r.Character + ' – ' + r.Type + ' #' + String(id), SK: r['JP Release'] == null ? 73051 : r['JP Release'] };
    });
    return sortBy(out, [['SK'], ['Card ID']]).map(function (r) { delete r.SK; return r; });
  }

  /* ---------- dmUma ---------- */
  var Ap = ['Turf', 'Dirt', 'Sprint', 'Mile', 'Medium', 'Long', 'Front', 'Pace', 'Late', 'End'];
  function B(t) { return t == null ? null : String(t).replace(/^[\[\] ]+|[\[\] ]+$/g, ''); }
  function dmUma(nhUma, gtc, owned, bc, today, old) {
    var N1 = (nhUma || []).filter(function (r) { return r['Uma ID'] != null && r['Uma ID'] !== ''; });
    var cols = N1.length ? Object.keys(N1[0]) : ['Uma ID', 'Character ID', 'Character', 'Character (JP)', 'Outfit (JP)', 'Outfit (EN)', 'Stars'].concat(Ap, ['JP Release', 'Data Source', 'Note']);
    var nhIds = N1.map(function (r) { return +r['Uma ID']; });
    var X;
    if (Array.isArray(gtc)) {
      X = gtc.filter(function (x) { return nhIds.indexOf(+x.card_id) < 0; }).map(function (x) {
        var a = F(x, 'aptitude') || [];
        var r = { 'Uma ID': x.card_id, 'Character ID': x.char_id, Character: x.name_en, 'Character (JP)': F(x, 'name_jp'),
          'Outfit (JP)': B(F(x, 'title_jp')), 'Outfit (EN)': B(x.title_en_gl !== undefined ? x.title_en_gl : F(x, 'title')), Stars: x.rarity };
        Ap.forEach(function (k, i) { r[k] = i < a.length ? a[i] : null; });
        r['JP Release'] = Dtry(F(x, 'release'));
        r['Data Source'] = 'GameTora (tự động)';
        r.Note = null;
        return pick(r, cols);
      });
    } else {
      X = (old || []).filter(function (r) { return r['Data Source'] === 'GameTora (tự động)' && nhIds.indexOf(+r['Uma ID']) < 0; })
        .map(function (r) { return pick(r, cols); });
    }
    var bcU = {};
    bc.forEach(function (r) { if (r['Card Type'] === 'Uma') (bcU[r['Card ID']] = bcU[r['Card ID']] || []).push(r.Start); });
    var own = {};
    (owned || []).forEach(function (r) { if (r['Card Type'] === 'Uma') own[r.ID] = 1; });
    var num = function (v) { return v == null || v === '' ? null : Math.round(+v); };
    return N1.concat(X).map(function (r0) {
      var r = Object.assign({}, r0);
      r['Uma ID'] = num(r['Uma ID']); r['Character ID'] = num(r['Character ID']); r.Stars = num(r.Stars);
      r['JP Release'] = r['JP Release'] == null || r['JP Release'] === '' ? null : typeof r['JP Release'] == 'number' ? Math.floor(r['JP Release']) : DJ(r['JP Release']);
      var oe = r['Outfit (EN)'] != null && r['Outfit (EN)'] !== '' ? r['Outfit (EN)'] : r['Outfit (JP)'];
      r['Display Name'] = r.Character + ' [' + oe + ']';
      var st = bcU[r['Uma ID']] || [];
      r['First Global'] = min(st);
      r['Banner Count'] = st.length;
      r.Owned = own[r['Uma ID']] ? 'Yes' : null;
      r['On Global'] = (r['First Global'] != null && r['First Global'] <= today) || r.Owned === 'Yes' ? 'Yes' : 'No';
      return r;
    });
  }

  /* ---------- dmCup, dmPayout, dmReward, dmRank ---------- */
  function dmCup(api) {
    var Mn = function (x) { return +String(x).replace(/[^0-9]/g, ''); };
    var common = function (x) {
      return { Track: x.track, Surface: x.surface_type, Distance: x.distance, 'Length (m)': Mn(x.length), Direction: x.direction, Season: x.season,
        Weather: x.weather, Ground: x.track_condition, Start: D7(x.start_date), End: D7(x.end_date), 'JP Start': D9(x.jp_start_date), 'Date Source': Pred(x.is_predicted) };
    };
    var cm = (api.champions_meeting_data || []).map(function (x) {
      var n = String(x.cm_number) + ' ', nm = x.name.indexOf(n) >= 0 ? x.name.slice(x.name.indexOf(n) + n.length) : x.name;
      return Object.assign({ 'Cup Key': 'CM-' + x.cm_number, 'Cup Type': 'CM', 'Cup No': x.cm_number, Name: nm }, common(x));
    });
    var loh = (api.league_of_heroes_event_data || []).map(function (x) {
      return Object.assign({ 'Cup Key': 'LoH-' + x.loh_number, 'Cup Type': 'LoH', 'Cup No': x.loh_number, Name: 'League of Heroes ' + x.loh_number }, common(x));
    });
    var At = function (d, n, h) { return d == null ? null : d + n + h / 24; };
    var T = cm.concat(loh).map(function (r) {
      var c = r['Cup Type'] === 'CM';
      r['Registration Opens'] = c ? At(r.Start, -3, 5) : null;
      r['Round 1'] = c ? At(r.Start, 0, 5) : null;
      r['Round 2'] = c ? At(r.Start, 2, 5) : null;
      r['Finals Registration Closes'] = c ? At(r.Start, 4, 17) : null;
      r.Finals = c ? At(r.Start, 5, 5) : null;
      return r;
    });
    return sortBy(T, [['Start'], ['Cup Type']]);
  }
  function dmPayout(api) {
    var rows = [];
    (api.income_ledger || []).filter(function (x) { return x.kind !== 'event'; }).forEach(function (x) {
      var p = Ls(x, 'payouts'), ta = F(x, 'tickets_at'), pos = p.indexOf(ta), ti = pos < 0 ? p.length - 1 : pos;
      var ty = x.kind === 'champions_meeting' ? 'CM' : 'LoH';
      p.forEach(function (d, i) {
        rows.push({ 'Cup Key': ty + '-' + x.event_number, 'Cup Type': ty, 'Cup No': x.event_number, 'Pay Date': D7(d), 'Payout No': i + 1, 'Gets Tickets': i === ti ? 1 : 0 });
      });
    });
    return sortBy(rows, [['Pay Date'], ['Cup Type'], ['Cup No'], ['Payout No']]);
  }
  function dmReward(api) {
    var Z = function (v) { return v == null ? 0 : v; };
    var cup = function (lst, kind) {
      var out = [];
      (lst || []).filter(function (r) { return r.name !== 'None'; }).forEach(function (r) {
        var tu = Z(F(r, 'uma_ticket_amount')), ts = Z(F(r, 'support_ticket_amount')), rws = F(r, 'rewards') || [];
        var one = function (from, days) {
          (days || []).forEach(function (d, i) { out.push({ Kind: kind, Rank: r.name, 'From Cup No': from, 'Payout No': i + 1, Carats: Z(d), 'Uma Tickets': tu, 'Support Tickets': ts }); });
        };
        one(0, F(r, 'day_amounts') || []);
        rws.forEach(function (w) { one(w.from_event_number, w.day_amounts); });
      });
      return out;
    };
    var flat = function (lst, kind) {
      return (lst || []).map(function (r) { return { Kind: kind, Rank: r.name, 'From Cup No': 0, 'Payout No': null, Carats: Z(r.income_amount), 'Uma Tickets': 0, 'Support Tickets': 0 }; });
    };
    return cup(api.champions_meeting_rank_data, 'CM').concat(cup(api.league_of_heroes_rank_data, 'LoH'), flat(api.club_rank_data, 'Club'), flat(api.team_trials_rank_data, 'Team Trials'));
  }
  function dmRank(rew) {
    var seen = {}, out = [];
    rew.forEach(function (r) { var k = r.Kind + '|' + r.Rank; if (!seen[k]) { seen[k] = 1; out.push({ Kind: r.Kind, Rank: r.Rank, Order: out.length + 1 }); } });
    return out.concat([{ Kind: 'CM', Rank: 'Not entered', Order: 900 }, { Kind: 'LoH', Rank: 'Not entered', Order: 901 }]);
  }

  /* ---------- dmEvent, dmEventPay, dmCampaign, dmScenario, dmSelector ---------- */
  function Get(r, f, d) { var v = F(r, f); return v == null ? d : v; }
  function dmEvent(api) {
    var T = (api.income_ledger || []).filter(function (x) { return x.kind === 'event'; }).map(function (x) {
      var p = Get(x, 'payouts', []);
      return { Event: x.name, Start: D7(x.date), End: D7(p.length ? p[p.length - 1] : x.date), 'Carats Now': Get(x, 'carats', 0), 'Carats Throughout': Get(x, 'carats_throughout', 0),
        'Uma Tickets': Get(x, 'uma_tickets', 0), 'Support Tickets': Get(x, 'support_tickets', 0), 'Date Source': Pred(Get(x, 'is_predicted', false)) };
    });
    return sortBy(T, [['Start']]);
  }
  function dmEventPay(api) {
    var R = [];
    (api.income_ledger || []).filter(function (x) { return x.kind === 'event'; }).forEach(function (x) {
      var p = Get(x, 'payouts', []), c = Get(x, 'day_carats', []);
      if (p.length > 0 && p.length === c.length) p.forEach(function (d, i) { R.push({ Event: x.name, 'Pay Date': D7(d), Carats: c[i] }); });
      else R.push({ Event: x.name, 'Pay Date': D7(x.date), Carats: Get(x, 'carats', 0) });
    });
    return sortBy(R, [['Pay Date']]);
  }
  function dmCampaign(api) {
    return sortBy((api.anniversary_event_data || []).map(function (x) { return { Campaign: x.name, Start: D7(x.start_date), End: D7(x.end_date) }; }), [['Start']]);
  }
  function dmScenario(api) {
    return sortBy((api.scenario_data || []).map(function (x) { return { Scenario: x.name, Start: D7(x.start_date) }; }), [['Start']]);
  }
  function dmSelector(api) {
    var Ann = api.anniversary_event_data || [];
    var annName = function (id) { var x = Ann.filter(function (a) { return a.id === id; }); return x.length ? x[0].name : null; };
    var kindOf = function (p) {
      return p.product_type === 'uma_selector' ? 'Paid Uma Selector' : F(p, 'usd_cost') == null || F(p, 'usd_cost') === 0 ? 'Free SSR Selector' : 'Paid SSR Selector';
    };
    var A = [];
    Ann.forEach(function (a) {
      (F(a, 'products') || []).filter(function (p) { return p.product_type === 'support_selector' || p.product_type === 'uma_selector'; }).forEach(function (p) {
        A.push({ 'Selector ID': 'A' + a.id + '-' + p.id, Campaign: a.name, Kind: kindOf(p), Name: p.name, 'Card Type': p.product_type === 'uma_selector' ? 'Uma' : 'Support',
          Open: D7(F(a, 'start_date')), End: D7(F(a, 'end_date')), 'Price (USD)': F(p, 'usd_cost'), 'Paid Carats': F(p, 'paid_carat_amount'),
          Steps: null, 'JP Cutoff': DJ(F(p, 'jp_cutoff_date')), Predicted: F(a, 'is_predicted') === true ? 'Yes' : null });
      });
    });
    var S = (api.banner_step_up_data || []).map(function (s) {
      var b = F(s, 'banner_timeline');
      return { 'Selector ID': 'SU' + s.id, Campaign: annName(F(s, 'anniversary_event')), Kind: 'Select Step-Up', Name: s.name, 'Card Type': s.card_type === 'uma' ? 'Uma' : 'Support',
        Open: b == null ? null : D7(F(b, 'start_date')), End: b == null ? null : D7(F(b, 'end_date')), 'Price (USD)': null, 'Paid Carats': null,
        Steps: F(s, 'max_steps'), 'JP Cutoff': DJ(F(s, 'jp_cutoff_date')), Predicted: b != null && F(b, 'is_predicted') === true ? 'Yes' : null };
    });
    return sortBy(A.concat(S), [['Open'], ['Selector ID']]);
  }

  /* ---------- Kiểm tra #30: API carat calc thiếu trường Oishi cần ---------- */
  function apiCheck(api) {
    var has = function (r, f) { return r != null && Object.prototype.hasOwnProperty.call(r, f); };
    var Top = ['anniversary_event_data', 'banner_step_up_data', 'banner_timeline_data', 'champions_meeting_data', 'champions_meeting_rank_data', 'club_rank_data', 'income_ledger', 'league_of_heroes_event_data', 'league_of_heroes_rank_data', 'scenario_data', 'team_trials_rank_data'];
    var missTop = Top.filter(function (f) { return !has(api, f); });
    var Bt = Ls(api, 'banner_timeline_data');
    var missBt = !Bt.length ? ['banner_timeline_data (trống)'] : ['id', 'name', 'start_date', 'end_date', 'is_predicted', 'banner_category'].filter(function (f) { return !has(Bt[0], f); }).map(function (f) { return 'banner_timeline_data.' + f; });
    var EvL = Ls(api, 'income_ledger').filter(function (x) { return F(x, 'kind') === 'event'; });
    var missEv = !EvL.length ? ['income_ledger (không có event)'] : ['date', 'name', 'carats', 'uma_tickets', 'support_tickets', 'is_predicted', 'payouts', 'day_carats'].filter(function (f) { return !has(EvL[0], f); }).map(function (f) { return 'income_ledger.' + f; });
    var badPay = EvL.filter(function (x) { return Ls(x, 'payouts').length !== Ls(x, 'day_carats').length; }).length;
    var miss = missTop.concat(missBt, missEv, badPay > 0 ? [badPay + ' event có payouts khác day_carats'] : []);
    return { apiMissing: missTop.length + missBt.length + missEv.length + badPay,
      apiFix: !miss.length ? 'API carat calc đã đổi tên hoặc bỏ trường' : 'API carat calc đã đổi, thiếu: ' + miss.slice(0, 8).join(', ') + '. Cần sửa 15_catalog.js' };
  }

  /* ---------- tất cả ----------
     S = { api, gtc, gts, comp, nhUma, today, old } → các bảng dm* cho OE.run (old = danh mục lần trước, dùng khi GameTora lỗi) */
  function build(S) {
    var api = S.api || {}, old = S.old || {};
    var src = srcBanner(api);
    var bc = dmBannerCard(src);
    var owned = dmOwned(S.comp) || old.dmOwned || [];
    var rew = dmReward(api);
    var out = {
      dmBanner: dmBanner(src), dmBannerCard: bc, dmOwned: owned,
      dmSupport: dmSupport(src, S.gts, owned, bc, old.dmSupport),
      dmUma: dmUma(S.nhUma, S.gtc, owned, bc, S.today, old.dmUma),
      dmCup: dmCup(api), dmPayout: dmPayout(api), dmReward: rew, dmRank: dmRank(rew),
      dmEvent: dmEvent(api), dmEventPay: dmEventPay(api), dmCampaign: dmCampaign(api), dmScenario: dmScenario(api), dmSelector: dmSelector(api),
    };
    return Object.assign(out, apiCheck(api));
  }
  return { build: build, apiCheck: apiCheck, util: { D7: D7, D9: D9, DJ: DJ } };
})();
if (typeof module !== 'undefined') module.exports = OC;
