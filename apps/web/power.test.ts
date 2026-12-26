import assert from "node:assert/strict";
import { powerInfo } from "./lib/power";
const gr = powerInfo("COUGAR GR 850W", 850);
assert.equal(gr.oem, "XWY");
assert.equal(powerInfo("COUGAR GR 1000W", 1000).oem, "RSY");
assert.equal(powerInfo("COUGAR GR 750W", 750).tier, "未確認");
assert.equal(powerInfo("酷碼 MWE GOLD V3 850W 直出線", 850).oem, "Gospower");
assert.equal(powerInfo("酷碼 MWE GOLD V3 850W 全模組", 850).oem, "Lite-on");
assert.equal(powerInfo("酷碼 MWE GOLD V3 850W", 850).tier, "未確認");
assert.equal(powerInfo("XPG CORE REACTOR II VE 850W", 850).tier, "A");
assert.equal(powerInfo("XPG CORE REACTOR II 850W", 850).tier, "A+");
assert.equal(powerInfo("XPG CORE REACTOR III 850W", 850).tier, "未確認");
assert.equal(powerInfo("XPG KYBER II 750W 半模", 750).modular, "半模組");
assert.equal(powerInfo("白金牌 1000W 非模組", 1000).modular, "直出線");
assert.equal(powerInfo("振華 BRONZE KING II PLUS 650W", 650).modular, "直出線");

for (const [model, watts, tier] of [
  ["SAMA G750(750W) 金牌 全模組 ATX3.1", 750, "A-"],
  ["SAMA P1200(1200W) 白金 全模組 ATX3.1", 1200, "A"],
  ["SAMA XP1200(1200W) 白金 全模組 ATX3.1", 1200, "未確認"],
  ["曜越 Toughpower GF A3 1050W 繡球花藍", 1050, "B-"],
  ["曜越 Toughpower GF A3 1050W", 1050, "未確認"],
  ["酷碼 MWE GOLD V3 550W 直出線 ATX3.1", 550, "B"],
  ["酷碼 MWE GOLD V3 550W 全模組 ATX3.1", 550, "未確認"],
] as const)
  assert.equal(powerInfo(model, watts).tier, tier, model);
const gf = powerInfo("曜越 Toughpower GF A3 750W ATX3.0 全模組", 750);
assert.equal(gf.oem, "HKC / CE-Link");
assert.ok(gf.oemSource && gf.variantSource);
assert.equal(gf.tier, "未確認");
assert.equal(
  powerInfo("曜越 Toughpower GF A3 850W 雪白版 ATX3.0", 850).oem,
  "未確認",
);
assert.equal(powerInfo("微星 PRO A850PL PCIE5 850W", 850).oem, "Huntkey");
assert.equal(powerInfo("微星 PRO A850PL PCIE5 850W", 750).oem, "未確認");
assert.equal(powerInfo("COUGAR ATLAS 750W 銅牌/ATX3.1", 750).modular, "直出線");
