const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

const keepRules = [
  "-keep class androidx.work.impl.WorkDatabase { *; }",
  "-keep class androidx.work.impl.WorkDatabase_Impl { *; }",
  "-keep class * extends androidx.room.RoomDatabase { *; }",
  "-dontwarn androidx.work.**",
];

module.exports = function withWorkManagerKeepRules(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const proguardRulesPath = path.join(
        config.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      const existingRules = fs.existsSync(proguardRulesPath)
        ? fs.readFileSync(proguardRulesPath, "utf8")
        : "";
      const existingRuleLines = new Set(
        existingRules.split(/\r?\n/).map((rule) => rule.trim()),
      );
      const missingRules = keepRules.filter(
        (rule) => !existingRuleLines.has(rule),
      );

      if (missingRules.length > 0) {
        const separator =
          existingRules.length > 0 && !existingRules.endsWith("\n") ? "\n" : "";
        fs.mkdirSync(path.dirname(proguardRulesPath), { recursive: true });
        fs.writeFileSync(
          proguardRulesPath,
          `${existingRules}${separator}${missingRules.join("\n")}\n`,
          "utf8",
        );
      }

      return config;
    },
  ]);
};
