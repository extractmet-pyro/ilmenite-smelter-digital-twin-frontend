import { h } from '../utils/dom.js';
import { fmt } from '../utils/format.js';

export function alarmList(alarms, onAck) {
  if (!alarms || !alarms.length) return h('div', { class: 'muted' }, 'No active alarms.');
  return h('div', {}, alarms.map((a) => h('div', { class: 'row', style: 'justify-content:space-between;border-bottom:1px solid var(--line);padding:5px 0' },
    h('div', {}, h('span', { class: `sev-${a.severity}` }, `[${a.severity.toUpperCase()}] ${a.tag}`), ' ', a.message,
      h('div', { class: 'small muted' }, `Cause (inferred): ${a.cause_hypothesis} · t = ${fmt(a.t_sim_h, 2)} h · ${a.state}`)),
    onAck && a.state !== 'ACTIVE_ACK' ? h('button', { onclick: () => onAck(a.tag) }, 'Ack') : h('span', { class: 'small muted' }, a.ack_by ? `ack: ${a.ack_by}` : ''))));
}
