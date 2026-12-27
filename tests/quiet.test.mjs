// While Bluetooth connects, animations are paused (body.quiet). An animation that starts from opacity 0 must keep
// running, or what it reveals stays invisible for as long as the scooter is off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = ['style.css', 'looks.css'].map((f) => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8')).join('\n');

test('quiet mode leaves the animations that make something appear running', () => {
  const hidden = [...css.matchAll(/@keyframes (\w+) \{ from \{ opacity: 0;/g)].map((m) => m[1]);
  assert.ok(hidden.includes('fade'));
  const rule = css.match(/body\.quiet :is\(([^)]*)\), body\.quiet (#splash::before) \{ animation-play-state: running !important; \}/);
  assert.ok(rule, 'exception to the pause');
  const allowed = [...rule[1].split(', '), rule[2]];
  for (const [, sel, name] of css.matchAll(/([^{}]+)\{[^{}]*animation: (\w+) /g)) {
    if (!hidden.includes(name)) continue;
    const s = sel.trim().split('\n').pop();
    assert.ok(allowed.some((a) => s.startsWith(a)), `${s} (${name}) would stay invisible`);
  }
});
