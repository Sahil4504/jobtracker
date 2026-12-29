'use strict';
const POLL_MS = 60000;
const REMOTE = 'Remote or anywhere in the US';
const GRID = 'ME:10,0 VT:9,1 NH:10,1 WA:0,2 ID:1,2 MT:2,2 ND:3,2 MN:4,2 IL:5,2 WI:6,2 MI:7,2 NY:8,2 RI:9,2 MA:10,2 OR:0,3 NV:1,3 WY:2,3 SD:3,3 IA:4,3 IN:5,3 OH:6,3 PA:7,3 NJ:8,3 CT:9,3 CA:0,4 UT:1,4 CO:2,4 NE:3,4 MO:4,4 KY:5,4 WV:6,4 VA:7,4 MD:8,4 DE:9,4 AZ:1,5 NM:2,5 KS:3,5 AR:4,5 TN:5,5 NC:6,5 SC:7,5 DC:8,5 OK:3,6 LA:4,6 MS:5,6 AL:6,6 GA:7,6 HI:0,7 AK:1,7 TX:3,7 FL:8,7'.split(' ').map((s) => { const [code, xy] = s.split(':'), [x, y] = xy.split(',').map(Number); return {code, x, y}; });
const STATES = {AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'};
const SHORT = {'Data scientist': 'Data|scientist', 'AI engineer': 'AI', 'Forward deployed and solutions': 'Forward|deployed', 'Machine learning engineer': 'Machine|learning', 'Software engineer': 'Software', 'Data engineer': 'Data eng.', 'Data analyst': 'Analyst'};

let data = null, stamp = '', seen = null, lastOk = 0;
const filter = {family: '', domain: '', place: '', q: ''};
const sort = {by: 'date', dir: -1};
const $ = (s) => document.querySelector(s);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const day = (s, f = '%-d %b') => d3.utcFormat(f)(new Date(`${s}T00:00:00Z`));
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const id = (j) => `${j.company}|${j.role}|${j.date}`;

const frame = (el, height, width = Math.max(240, el.clientWidth)) => { el.replaceChildren(); return {width, svg: d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')}; };
const tipper = (el, width) => {
  const tip = make('div', 'tip'); tip.hidden = true; el.append(tip);
  return {
    show: (x, y, words) => { tip.textContent = words; tip.hidden = false; const w = tip.offsetWidth; tip.style.left = `${Math.max(0, Math.min(width - w, x - w / 2))}px`; tip.style.top = `${Math.max(0, y - tip.offsetHeight - 8)}px`; },
    hide: () => { tip.hidden = true; },
  };
};
const count = (key) => Array.from(d3.rollup(data.jobs, (v) => v.length, (j) => j[key]), ([name, n]) => ({name, n})).sort((a, b) => b.n - a.n || d3.ascending(a.name, b.name));

function numbers() {
  const t = data.totals, jobs = data.jobs, age = (j) => (j.date ? (today() - Date.parse(j.date)) / 864e5 : Infinity);
  const latest = d3.max(jobs, (j) => j.date) || '', week = jobs.filter((j) => age(j) < 7).length;
  const n = {
    submitted: jobs.length, companies: new Set(jobs.map((j) => j.company)).size, domains: new Set(jobs.map((j) => j.domain)).size,
    states: new Set(jobs.map((j) => j.place).filter((p) => p !== REMOTE)).size - (jobs.some((j) => j.place === 'Washington DC') ? 1 : 0),
    latest: jobs.filter((j) => j.date === latest).length, latestDay: latest ? day(latest) : '–', week, perDay: d3.format('.0f')(week / 7),
    interviews: t.interviews, offers: t.offers, waiting: t.waiting, rejected: t.rejected, good: t.interviews + t.offers,
  };
  document.querySelectorAll('[data-n]').forEach((e) => { e.textContent = n[e.dataset.n]; });
  const parts = [['k-a', n.waiting], ['k-hi', n.good], ['k-bad', n.rejected]].filter((p) => p[1]);
  $('#split').replaceChildren(...parts.map(([c, v]) => { const i = make('i', c); i.style.flex = `${v} 1 0`; return i; }));
  $('#split').setAttribute('aria-label', `${n.waiting} waiting, ${n.good} interviews or offers, ${n.rejected} rejected`);
  const undated = jobs.filter((j) => !j.date).length;
  $('#undated').textContent = undated ? `Last 21 days, counting ${undated} older ones with no date` : 'Last 21 days';
}

function radar() {
  const el = $('#radar'), jobs = data.jobs, latest = d3.max(jobs, (j) => j.date);
  const groups = Array.from(d3.group(jobs, (j) => j.family), ([name, v]) => ({name, v: v.slice().sort((a, b) => d3.descending(a.date, b.date))})).sort((a, b) => b.v.length - a.v.length);
  const wide = el.clientWidth >= 420, R = Math.min(185, el.clientWidth / 2 - (wide ? 112 : 68)), h = Math.round(2 * R + 100), {svg, width} = frame(el, h);
  const r0 = Math.min(32, R * 0.36), cx = width / 2, cy = h / 2, each = 2 * Math.PI / jobs.length;
  svg.attr('aria-label', `${jobs.length} applications by role: ${groups.map((q) => `${q.name} ${q.v.length}`).join(', ')}`);
  let a0 = Math.PI + d3.sum(groups.slice(-2), (q) => q.v.length) * each / 2;
  groups.forEach((q) => { q.a0 = a0; q.a1 = a0 += q.v.length * each; });
  const seats = (q, s) => {
    const out = [];
    for (let r = R - s / 2; r > r0 + s / 2 && out.length < q.v.length; r -= s) {
      const arc = (q.a1 - q.a0) * r - s * 0.35, n = Math.min(q.v.length - out.length, Math.max(arc > s * 0.4 ? 1 : 0, Math.floor(arc / s)));
      const gap = Math.min(s * 1.5, arc / Math.max(1, n)) / r, mid = (q.a0 + q.a1) / 2;
      for (let i = 0; i < n; i++) out.push([mid + (i - (n - 1) / 2) * gap, r]);
    }
    return out;
  };
  let s = 26; while (s > 3 && groups.some((q) => seats(q, s).length < q.v.length)) s -= 0.25;
  const at = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const beam = make('i', 'sweep'); Object.assign(beam.style, {left: `${cx - R}px`, top: `${cy - R}px`, width: `${2 * R}px`, height: `${2 * R}px`}); el.prepend(beam);
  svg.selectAll('circle.ring').data([R, r0 + (R - r0) * 0.66, r0 + (R - r0) * 0.33, r0]).join('circle').attr('cx', cx).attr('cy', cy).attr('r', (d) => d).attr('fill', 'none').style('stroke', (d) => (d === R ? 'var(--axis)' : 'var(--grid)'));
  groups.forEach((q) => { const [x1, y1] = at(q.a0, r0), [x2, y2] = at(q.a0, R); svg.append('line').attr('x1', x1).attr('y1', y1).attr('x2', x2).attr('y2', y2).style('stroke', 'var(--axis)'); });
  svg.append('text').attr('class', 'core').attr('x', cx).attr('y', cy).attr('dy', '0.35em').attr('text-anchor', 'middle').text(jobs.length);
  const tip = tipper(el, width);
  groups.forEach((q) => { const p = seats(q, s); q.v.forEach((j, i) => { if (!p[i]) return; const [x, y] = at(...p[i]); const g = svg.append('g').attr('transform', `translate(${x},${y})`); g.append('circle').attr('r', Math.min(6, s * 0.31)).style('fill', j.date && j.date === latest ? 'var(--hi)' : 'var(--a)'); g.append('circle').attr('r', s / 2).attr('fill', 'transparent').on('pointerenter pointerdown', () => tip.show(x, y - 4, `${j.company}: ${j.role}${j.date ? `, ${day(j.date)}` : ''}`)).on('pointerleave', tip.hide); }); });
  const names = groups.map((q) => { const m = (q.a0 + q.a1) / 2, [x, y] = at(m, R + 12); const words = wide ? q.name.replace('deployed and', 'deployed|and').replace('learning engineer', 'learning|engineer').replace(/^(Software|Data) /, '$1|') : SHORT[q.name] || q.name; return {x, y, side: Math.cos(m) < 0 ? 'end' : 'start', lines: [...words.split('|'), q.v.length]}; });
  names.forEach((d) => { d.y += ((d.y - cy) / R) * 7 * (d.lines.length - 0.4); });
  ['start', 'end'].forEach((side) => { const c = names.filter((d) => d.side === side).sort((a, b) => a.y - b.y), need = (d) => 15 * d.lines.length + 2; for (let i = 1; i < c.length; i++) c[i].y = Math.max(c[i].y, c[i - 1].y + (need(c[i - 1]) + need(c[i])) / 2); for (let i = c.length - 1, lim = h; i >= 0; i--) { c[i].y = Math.min(c[i].y, lim - need(c[i]) / 2); lim = c[i].y - need(c[i]) / 2; } });
  names.forEach((d) => { const t = svg.append('text').attr('text-anchor', d.side); d.lines.forEach((w, i) => t.append('tspan').attr('x', d.x).attr('y', d.y + (i - (d.lines.length - 1) / 2) * 15).attr('dy', '0.32em').attr('class', i === d.lines.length - 1 ? 'val' : '').text(w)); });
}

function days() {
  const first = new Date(today() - 20 * 864e5).toISOString().slice(0, 10);
  let total = data.jobs.filter((j) => !j.date || j.date < first).length;
  return d3.range(21).map((i) => { const d = new Date(today() - (20 - i) * 864e5).toISOString().slice(0, 10), n = data.jobs.filter((j) => j.date === d).length; return {day: d, n, total: total += n}; });
}
const ticks = (rows, width) => { const step = Math.ceil(rows.length / Math.max(3, Math.floor(width / 62))); return rows.filter((_, i) => (rows.length - 1 - i) % step === 0).map((r) => r.day); };
const dates = (svg, rows, width, h, x) => { const last = rows[rows.length - 1].day; svg.selectAll('text.t').data(ticks(rows, width)).join('text').attr('class', 't').attr('text-anchor', (d) => (d === last ? 'end' : x(d) < 20 ? 'start' : 'middle')).attr('x', (d) => (d === last ? width - 1 : x(d) < 20 ? 2 : x(d))).attr('y', h - 6).text((d) => day(d)); };

function daily() {
  const el = $('#daily'), rows = days(), h = 240, {svg, width} = frame(el, h), tip = tipper(el, width);
  svg.attr('aria-label', `Applications per day for the last 21 days, ${d3.sum(rows, (r) => r.n)} in all`);
  const x = d3.scaleBand(rows.map((r) => r.day), [4, width - 4]).padding(0.22), y = d3.scaleLinear([0, Math.max(1, d3.max(rows, (r) => r.n))], [h - 24, 22]);
  svg.append('line').attr('x1', 4).attr('x2', width - 4).attr('y1', h - 24).attr('y2', h - 24).style('stroke', 'var(--axis)');
  const g = svg.selectAll('g').data(rows).join('g');
  g.append('rect').attr('x', (r) => x(r.day)).attr('width', x.bandwidth()).attr('y', (r) => y(r.n)).attr('height', (r) => y(0) - y(r.n)).attr('rx', 1).style('fill', 'var(--a)');
  g.filter((r) => r.n).append('text').attr('class', 'val').attr('text-anchor', 'middle').attr('x', (r) => x(r.day) + x.bandwidth() / 2).attr('y', (r) => y(r.n) - 6).text((r) => r.n);
  g.append('rect').attr('x', (r) => x(r.day)).attr('width', x.step()).attr('height', h - 24).attr('fill', 'transparent').on('pointerenter pointerdown', (e, r) => tip.show(x(r.day) + x.bandwidth() / 2, y(r.n) - 8, `${day(r.day, '%a %-d %b')}: ${r.n}`)).on('pointerleave', tip.hide);
  dates(svg, rows, width, h, (d) => x(d) + x.bandwidth() / 2);
}

function running() {
  const el = $('#running'), rows = days(), h = 240, {svg, width} = frame(el, h), tip = tipper(el, width), last = rows[rows.length - 1];
  svg.attr('aria-label', `Total applications over the last 21 days, ending at ${last.total}`);
  const y = d3.scaleLinear([0, Math.max(10, last.total)], [h - 24, 24]).nice(4), left = 36, x = d3.scalePoint(rows.map((r) => r.day), [left, width - 14]);
  y.ticks(4).forEach((t) => { svg.append('line').attr('x1', left).attr('x2', width - 14).attr('y1', y(t)).attr('y2', y(t)).style('stroke', 'var(--grid)'); svg.append('text').attr('x', left - 8).attr('y', y(t)).attr('dy', '0.32em').attr('text-anchor', 'end').text(t); });
  svg.append('path').attr('d', d3.area((r) => x(r.day), y(0), (r) => y(r.total))(rows)).style('fill', 'var(--a)').style('opacity', 0.13);
  svg.append('path').attr('d', d3.line((r) => x(r.day), (r) => y(r.total))(rows)).style('fill', 'none').style('stroke', 'var(--a)').style('stroke-width', 2.5).style('filter', 'drop-shadow(0 0 5px var(--a))');
  const rest = () => dot.attr('cx', x(last.day)).attr('cy', y(last.total)), dot = svg.append('circle').attr('r', 4.5).style('fill', 'var(--a)'); rest();
  svg.append('text').attr('class', 'val').attr('text-anchor', 'end').attr('x', width - 2).attr('y', y(last.total) - 11).text(last.total);
  dates(svg, rows, width, h, x);
  svg.append('rect').attr('x', left).attr('width', width - left).attr('height', h - 24).attr('fill', 'transparent')
    .on('pointermove pointerdown', (e) => { const px = d3.pointer(e)[0], r = rows[d3.minIndex(rows, (q) => Math.abs(x(q.day) - px))]; dot.attr('cx', x(r.day)).attr('cy', y(r.total)); tip.show(x(r.day), y(r.total) - 6, `${day(r.day, '%a %-d %b')}: ${r.total} in total`); })
    .on('pointerleave', () => { tip.hide(); rest(); });
}

function bars(sel, key, top) {
  const el = $(sel), all = count(key), max = all.length ? all[0].n : 1, held = el.contains(document.activeElement) ? document.activeElement.dataset.name : null;
  el.replaceChildren(...all.slice(0, top).map((r) => {
    const b = make('button', 'bar'); b.type = 'button'; b.dataset.name = r.name; b.setAttribute('aria-pressed', String(filter[key] === r.name));
    const v = make('span', '', `${r.n} `); v.append(make('em', '', d3.format('.0%')(r.n / data.jobs.length)));
    const t = make('span', 'track'), f = make('i'); f.style.width = `${(r.n / max) * 100}%`; t.append(f); b.append(make('span', '', r.name), v, t);
    b.addEventListener('click', () => pick(key, r.name)); return b;
  }));
  if (held) [...el.children].find((b) => b.dataset.name === held)?.focus();
}

function states() {
  const el = $('#states'), n = d3.rollup(data.jobs, (v) => v.length, (j) => j.place), size = Math.min(52, Math.max(240, el.clientWidth) / 11), {svg, width} = frame(el, size * 8 + 2, size * 11);
  const max = d3.max(GRID, (s) => n.get(STATES[s.code]) || 0) || 1, mix = d3.scaleSqrt([0, max], [0.16, 1]);
  svg.attr('role', 'group').attr('aria-label', 'Map of applications by state');
  GRID.forEach((s) => {
    const name = STATES[s.code], c = n.get(name) || 0, g = svg.append('g').attr('transform', `translate(${s.x * size},${s.y * size})`), strong = c && mix(c) > 0.6;
    g.append('rect').attr('x', 1.5).attr('y', 1.5).attr('width', size - 3).attr('height', size - 3).attr('rx', 2).style('fill', c ? `color-mix(in srgb, var(--a) ${Math.round(mix(c) * 100)}%, var(--panel))` : '#e9edff0a');
    const label = (y, t, cls) => g.append('text').attr('class', cls).attr('x', size / 2).attr('y', y).attr('text-anchor', 'middle').attr('dy', '0.35em').style('fill', strong ? '#070919' : c ? 'var(--ink)' : '#7c87b5').text(t);
    if (c && size > 34) { label(size * 0.35, s.code); label(size * 0.67, c); } else label(size / 2, c ? c : s.code);
    if (c) g.attr('class', 'state').attr('tabindex', 0).attr('role', 'button').attr('aria-label', `${name}, ${c}`).on('click', () => pick('place', name)).on('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick('place', name); } });
    g.append('title').text(`${name}: ${c}`);
  });
}

function table() {
  const q = filter.q.trim().toLowerCase();
  const rows = data.jobs.filter((j) => ['family', 'domain', 'place'].every((k) => !filter[k] || j[k] === filter[k]) && (!q || `${j.company} ${j.role} ${j.place} ${j.domain}`.toLowerCase().includes(q)));
  const low = (v) => String(v).toLowerCase();
  rows.sort((a, b) => sort.dir * d3.ascending(low(a[sort.by]), low(b[sort.by])) || d3.ascending(low(a.company), low(b.company)));
  $('#rows').replaceChildren(...(rows.length ? rows.map((j) => { const tr = make('tr', seen && !seen.has(id(j)) ? 'fresh' : ''); tr.append(make('td', '', j.company), make('td', '', j.role), make('td', '', j.domain), make('td', '', j.place), make('td', '', j.date ? day(j.date, '%-d %b %Y') : 'No date')); return tr; }) : [(() => { const tr = make('tr'), td = make('td', 'note', 'No applications match. Clear the filters to see them all.'); td.colSpan = 5; tr.append(td); return tr; })()]));
  const on = ['family', 'domain', 'place'].map((k) => filter[k]).filter(Boolean);
  $('#count').textContent = `Showing ${rows.length} of ${data.jobs.length}${on.length ? `: ${on.join(', ')}` : ''}`;
  document.querySelectorAll('th button').forEach((b) => b.parentElement.setAttribute('aria-sort', b.dataset.sort === sort.by ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'));
}
function selects() {
  [['family', 'Any role'], ['domain', 'Any domain'], ['place', 'Any place']].forEach(([k, any]) => { const s = $(`#f-${k}`); s.replaceChildren(new Option(any, ''), ...count(k).map((r) => new Option(r.name))); s.value = filter[k]; });
}
function lists() { bars('#by-family', 'family'); bars('#by-domain', 'domain'); bars('#by-place', 'place', 8); selects(); table(); }
function charts() { radar(); daily(); running(); states(); }
function pick(key, name) { const off = filter[key] === name; Object.assign(filter, {family: '', domain: '', place: ''}, {[key]: off ? '' : name}); lists(); if (!off) $('#applications').scrollIntoView(); }

function ago() {
  if (!data) return;
  const m = Math.max(0, Math.round((Date.now() - Date.parse(data.updated)) / 60000)), off = Date.now() - lastOk > 3 * POLL_MS;
  $('#live').classList.toggle('off', off);
  $('#live span').textContent = off ? 'Can’t reach new data' : `Updated ${m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : day(data.updated.slice(0, 10))}`;
}
async function refresh() {
  try {
    const r = await fetch(`data.json?t=${Date.now()}`, {cache: 'no-store'});
    if (!r.ok) throw new Error(r.status);
    const next = await r.json(); lastOk = Date.now();
    if (next.updated !== stamp) { seen = data ? new Set(data.jobs.map(id)) : null; data = next; stamp = next.updated; numbers(); charts(); lists(); }
  } catch (e) { if (!data) { $('#live').classList.add('off'); $('#live span').textContent = 'The data didn’t load. Trying again soon.'; } }
  ago();
}

$('#q').addEventListener('input', (e) => { filter.q = e.target.value; if (data) table(); });
['family', 'domain', 'place'].forEach((k) => $(`#f-${k}`).addEventListener('change', (e) => { filter[k] = e.target.value; lists(); }));
$('#clear').addEventListener('click', () => { Object.assign(filter, {family: '', domain: '', place: '', q: ''}); $('#q').value = ''; if (data) lists(); });
document.querySelectorAll('th button').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.sort; sort.dir = sort.by === k ? -sort.dir : k === 'date' ? -1 : 1; sort.by = k; if (data) table(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
let w = innerWidth, wait; addEventListener('resize', () => { if (innerWidth === w || !data) return; w = innerWidth; clearTimeout(wait); wait = setTimeout(charts, 150); });
refresh(); setInterval(refresh, POLL_MS); setInterval(ago, 20000);
