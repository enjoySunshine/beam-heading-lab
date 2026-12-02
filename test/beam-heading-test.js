import assert from "node:assert";
import {it} from "vitest";
import {interpolateHue, interpolateNumber} from "d3-interpolate";
import {assertInDelta} from "./asserts.js";

// 追光的八档记录。t 不是均匀八等分：第三档在 0.3，第四档在 0.4，
// 正是故事里跨过 0 度前后的两个位置。
const TIMES = [0, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 1];

// 过 0 的那块牌：方位先从 350 顺到 360，再以 0..20 的牌面显示。
const CROSS_ZERO_BOARD = [350, 357.5, 359, 2, 5, 8, 12.5, 20];

// 另一块板把原始端点 350 和 20 直接线性对拉，不做圆周折回。
const DIRECT_PULL_BOARD = [350, 267.5, 251, 218, 185, 152, 102.5, 20];

// 把跨 0 后的读数加回 360，得到这段 30 度近路的连续方位。
const UNWRAPPED_CROSS_ZERO = [350, 357.5, 359, 362, 365, 368, 372.5, 380];

const CROSS_ZERO_DISPLAY = CROSS_ZERO_BOARD.map((value) => value.toFixed(4));
const DIRECT_PULL_DISPLAY = DIRECT_PULL_BOARD.map((value) => value.toFixed(4));
const ABSOLUTE_GAPS = [0, 90, 108, 216, 180, 144, 90, 0];
const SIGNED_BOARD_MINUS_DIRECT = [0, 90, 108, -216, -180, -144, -90, 0];

const beamHeading = interpolateHue(350, 20);
const directPull = interpolateNumber(350, 20);

it("过 0 的牌在八个记录点上逐个等于故事里的四位小数读数", () => {
  assert.deepStrictEqual(
    TIMES.map((t) => beamHeading(t).toFixed(4)),
    CROSS_ZERO_DISPLAY
  );

  TIMES.forEach((t, i) => {
    assert.strictEqual(beamHeading(t), CROSS_ZERO_BOARD[i], `cross-zero board at t=${t}`);
  });

  assert.strictEqual(beamHeading(0), 350);
  assert.strictEqual(beamHeading(1), 20);
});

it("直接对拉板在同样八个位置上走 330 度的原始直线", () => {
  assert.deepStrictEqual(
    TIMES.map((t) => directPull(t).toFixed(4)),
    DIRECT_PULL_DISPLAY
  );

  TIMES.forEach((t, i) => {
    assertInDelta(directPull(t), DIRECT_PULL_BOARD[i], 1e-10);
  });

  assertInDelta(directPull(0), 350, 1e-12);
  assertInDelta(directPull(1), 20, 1e-12);
});

it("interpolateHue(350, 20) 选择顺过 0 的 30 度近路，而不是 330 度对拉", () => {
  // 原始差为 20 - 350 = -330；圆周最短调整把它折成 +30。
  assert.strictEqual(20 - 350, -330);
  assert.strictEqual(-330 - 360 * Math.round(-330 / 360), 30);

  // 跨 0 前后的关键读数必须是 359 -> 2，而不是对拉板的 251 -> 218。
  assert.strictEqual(beamHeading(0.3), 359);
  assert.strictEqual(beamHeading(0.4), 2);
  assert.strictEqual(beamHeading(0.5), 5);
  assertInDelta(directPull(0.3), 251, 1e-10);
  assertInDelta(directPull(0.4), 218, 1e-10);
  assertInDelta(directPull(0.5), 185, 1e-10);

  // 牌面 359 到 2 看似只走 3，实际跨过了 360/0：359->0 为 1，0->2 为 2。
  assert.strictEqual(360 - beamHeading(0.3) + beamHeading(0.4), 3);

  // 同一区间对拉板从 251 降到 218，走了 33；两块板这段路程差 30。
  assertInDelta(directPull(0.3) - directPull(0.4), 33, 1e-10);
  assert.strictEqual(33 - 3, 30);
});

it("展开圆周后，八档之间的七段增量与故事中的涨幅完全一致", () => {
  const observedUnwrapped = TIMES.map((t, i) => {
    const displayed = beamHeading(t);
    return i >= 3 ? displayed + 360 : displayed;
  });

  assert.deepStrictEqual(observedUnwrapped, UNWRAPPED_CROSS_ZERO);

  const steps = UNWRAPPED_CROSS_ZERO.slice(1).map((value, i) => value - UNWRAPPED_CROSS_ZERO[i]);
  assert.deepStrictEqual(steps, [7.5, 1.5, 3, 3, 3, 4.5, 7.5]);
  assertInDelta(steps.reduce((sum, step) => sum + step, 0), 30, 1e-12);

  // 出发到四分之一涨 7.5；四分之一到三成再涨 1.5；出发到三成共涨 9。
  assert.strictEqual(beamHeading(0.25) - beamHeading(0), 7.5);
  assert.strictEqual(beamHeading(0.3) - beamHeading(0.25), 1.5);
  assert.strictEqual(beamHeading(0.3) - beamHeading(0), 9);
});

it("过 0 后四段涨幅为 3、3、4.5、7.5，合计 18", () => {
  const afterZero = [
    [0.4, 0.5, 3],
    [0.5, 0.6, 3],
    [0.6, 0.75, 4.5],
    [0.75, 1, 7.5]
  ];

  let total = 0;
  for (const [from, to, expected] of afterZero) {
    const rise = beamHeading(to) - beamHeading(from);
    assertInDelta(rise, expected, 1e-12);
    total += rise;
  }

  assertInDelta(total, 18, 1e-12);
  assert.strictEqual(beamHeading(1) - beamHeading(0.4), 18);
  assert.strictEqual(3 + 3 + 4.5 + 7.5, 18);
});

it("四成到六成，过零牌上涨 6，对拉板下降 66，二者路程比为 11", () => {
  assert.strictEqual(beamHeading(0.6) - beamHeading(0.4), 6);
  assert.strictEqual(directPull(0.4) - directPull(0.6), 66);
  assert.strictEqual(66 / 6, 11);
});

it("两块板只在出发和终点重合，中间六档的绝对差距依次为记录值", () => {
  TIMES.forEach((t, i) => {
    const gap = Math.abs(beamHeading(t) - directPull(t));
    assertInDelta(gap, ABSOLUTE_GAPS[i], 1e-12);

    if (i === 0 || i === TIMES.length - 1) {
      assert.strictEqual(beamHeading(t), directPull(t));
    } else {
      assert.notStrictEqual(beamHeading(t), directPull(t));
    }
  });

  const signedGaps = TIMES.map((t) => beamHeading(t) - directPull(t));
  assertInDelta(signedGaps, SIGNED_BOARD_MINUS_DIRECT, 1e-10);

  // 故事中点名的几组差距算术。
  assert.strictEqual(357.5 - 267.5, 90);
  assert.strictEqual(102.5 - 12.5, 90);
  assert.strictEqual(359 - 251, 108);
  assert.strictEqual(218 - 2, 216);
  assert.strictEqual(216 - 108, 108);
  assert.strictEqual(185 - 5, 180);
  assert.strictEqual(216 - 180, 36);
  assert.strictEqual(152 - 8, 144);
  assert.strictEqual(180 - 144, 36);
  assert.strictEqual(144 - 90, 54);
});

it("方位牌始终折回 [0, 360)，并在任意密集采样上沿 350 + 30t 的近路移动", () => {
  for (let i = 0; i <= 200; ++i) {
    const t = i / 200;
    const value = beamHeading(t);
    const unwrapped = 350 + 30 * t;
    const expected = ((unwrapped % 360) + 360) % 360;

    assert.ok(Number.isFinite(value));
    assert.ok(value >= 0 && value < 360, `heading ${value} at t=${t} is outside [0,360)`);
    assertInDelta(value, expected, 1e-10);
  }
});
